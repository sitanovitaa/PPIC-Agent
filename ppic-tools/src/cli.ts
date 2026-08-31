import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { readWorkbook } from './readers/readWorkbook'
import { readPdf } from './readers/readPdf'
import { buildProductionReport, type ProductionReportData } from './workbook/buildProductionReport'
import { buildSpk, type SpkOrder } from './workbook/buildSpk'
import type { PlanningResult, ProductionRule, StoreDemandPlanLine } from './contracts'
import { buildAlerts } from './engine/buildAlerts'
import type { ForecastCalendarEvent } from './engine/buildForecast'
import { buildForecast } from './engine/buildForecast'
import { buildMaterialPlan } from './engine/buildMaterialPlan'
import { buildMiniPlan, type MiniDemandLine } from './engine/buildMiniPlan'
import { buildProductionPlan } from './engine/buildProductionPlan'
import { buildCategoryProductionPlan } from './engine/buildCategoryProductionPlan'
import { buildStoreAllocationPlan } from './engine/buildStoreAllocationPlan'
import {
  buildSameWeekdayPlan,
  normalizeStoreSales,
} from './engine/buildSameWeekdayPlan'
import { writeJsonResult } from './io/writeJsonResult'
import { writeWorkbookFile } from './io/writeWorkbookFile'
import { normalizeBom } from './normalize/normalizeBom'
import { normalizeInventory } from './normalize/normalizeInventory'
import { normalizeSales } from './normalize/normalizeSales'
import { normalizeStoreStock } from './normalize/normalizeStoreStock'
import { normalizeProductionRules } from './normalize/normalizeProductionRules'
import { PosApiClient } from './pos/posApiClient'
import type { WorkbookPlanningResult } from './workbook/buildWorkbook'

type CliArguments = {
  sales: string
  fgStock: string
  rmStock: string
  bom: string
  calendar?: string
  storeStock?: string
  productionRules?: string
  date: string
  horizon: string
}

type CliRuntimeOptions = {
  cwd?: string
  now?: () => Date
  stdout?: (line: string) => void
  stderr?: (line: string) => void
}

type InventoryRow = ReturnType<typeof normalizeInventory>[number]

const DEFAULT_BUFFER_PCT = 0.07
const DEFAULT_HORIZON = 'daily'
const SUPPORTED_HORIZONS = new Set([DEFAULT_HORIZON])

function formatTimestamp(date: Date): string {
  return date.toISOString().replaceAll(':', '-').replaceAll('.', '-')
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isFinishedGoodsInventoryRow(
  row: InventoryRow,
): row is Extract<InventoryRow, { sku: string }> {
  return 'sku' in row
}

function isRawMaterialInventoryRow(
  row: InventoryRow,
): row is Extract<InventoryRow, { materialName: string }> {
  return 'materialName' in row
}

function getProductNamesBySku(
  salesRows: Record<string, string>[],
  finishedGoodsStockRows: Extract<InventoryRow, { sku: string }>[],
  bomRows: ReturnType<typeof normalizeBom>,
): Record<string, string> {
  const productNamesBySku: Record<string, string> = {}

  for (const row of salesRows) {
    if (row.sku && row.product_name) {
      productNamesBySku[row.sku] = row.product_name
    }
  }

  for (const row of finishedGoodsStockRows) {
    productNamesBySku[row.sku] = row.productName
  }

  for (const row of bomRows) {
    productNamesBySku[row.sku] = row.productName
  }

  return productNamesBySku
}

function normalizeCalendarRows(rows: Record<string, string>[]): ForecastCalendarEvent[] {
  return rows.map((row) => {
    if (!row.date || !row.event_type || !row.demand_factor) {
      throw new Error('Calendar rows must include date, event_type, and demand_factor columns')
    }

    const demandFactor = Number(row.demand_factor)

    if (!Number.isFinite(demandFactor)) {
      throw new Error(`Invalid number for demand_factor: ${row.demand_factor}`)
    }

    return {
      date: row.date,
      demandFactor,
      eventType: row.event_type,
    }
  })
}

function buildAssumptions(args: CliArguments): string[] {
  return [
    'Forecast baseline uses up to the last 14 selling days per SKU.',
    `Production buffer uses the MVP global default of ${DEFAULT_BUFFER_PCT * 100}%.`,
    args.calendar
      ? 'Demand calendar override was applied when the run date had a matching event.'
      : 'No demand calendar file was provided; default demand factor 1.00 was used.',
  ]
}

function parseArgs(argv: string[]): CliArguments {
  const options = new Map<string, string>()
  const allowedFlags = new Set([
    '--sales',
    '--fg-stock',
    '--rm-stock',
    '--bom',
    '--calendar',
    '--store-stock',
    '--production-rules',
    '--date',
    '--horizon',
  ])

  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index]
    const value = argv[index + 1]

    if (!flag) {
      continue
    }

    if (!allowedFlags.has(flag)) {
      throw new Error(`Unknown argument: ${flag}`)
    }

    if (!value || value.startsWith('--')) {
      throw new Error(`Missing value for ${flag}`)
    }

    options.set(flag, value)
  }

  const sales = options.get('--sales')
  const fgStock = options.get('--fg-stock')
  const rmStock = options.get('--rm-stock')
  const bom = options.get('--bom')
  const date = options.get('--date')

  if (!sales || !fgStock || !rmStock || !bom || !date) {
    throw new Error(
      'Required arguments: --sales, --fg-stock, --rm-stock, --bom, --date',
    )
  }

  return {
    sales,
    fgStock,
    rmStock,
    bom,
    calendar: options.get('--calendar'),
    storeStock: options.get('--store-stock'),
    productionRules: options.get('--production-rules'),
    date,
    horizon: options.get('--horizon') ?? DEFAULT_HORIZON,
  }
}

function isEnhancedRun(args: CliArguments): boolean {
  if (Boolean(args.storeStock) !== Boolean(args.productionRules)) {
    throw new Error('--store-stock and --production-rules must be supplied together')
  }
  return Boolean(args.storeStock && args.productionRules)
}

function buildStorePlan(
  salesRows: Record<string, string>[],
  storeStockPath: string,
  productionRulesPath: string,
  runDate: string,
): Promise<{ demandPlans: StoreDemandPlanLine[]; alerts: PlanningResult['alerts']; rules: ProductionRule[] }> {
  return Promise.all([readWorkbook(storeStockPath), readWorkbook(productionRulesPath)]).then(([stockRows, ruleRows]) => {
    const rules = normalizeProductionRules(ruleRows)
    const rulesBySku = new Map(rules.map((rule) => [rule.sku, rule] as const))
    const sameWeekdayDemand = buildSameWeekdayPlan({
      runDate,
      salesHistory: normalizeStoreSales(salesRows),
    })
    const stock = normalizeStoreStock(stockRows)
    const grouped = new Map<string, typeof sameWeekdayDemand>()
    for (const line of sameWeekdayDemand) {
      const group = grouped.get(line.sku) ?? []
      group.push(line)
      grouped.set(line.sku, group)
    }
    const demandPlans: StoreDemandPlanLine[] = []
    const alerts: PlanningResult['alerts'] = []
    for (const [sku, skuDemand] of grouped) {
      const allocation = buildStoreAllocationPlan({
        sameWeekdayDemand: skuDemand,
        storeStock: stock.filter((line) => line.sku === sku),
        bufferPct: rulesBySku.get(sku)?.bufferPct ?? DEFAULT_BUFFER_PCT,
      })
      demandPlans.push(...allocation.demandPlans)
      alerts.push(...allocation.alerts)
    }
    return { demandPlans, alerts, rules }
  })
}

async function createPlanningResult(
  args: CliArguments,
  generatedAt: string,
): Promise<WorkbookPlanningResult> {
  const salesRows = await readWorkbook(args.sales)
  const finishedGoodsRows = normalizeInventory(await readWorkbook(args.fgStock)).filter(
    isFinishedGoodsInventoryRow,
  )
  const rawMaterialRows = normalizeInventory(await readWorkbook(args.rmStock)).filter(
    isRawMaterialInventoryRow,
  )
  const bomRows = normalizeBom(await readWorkbook(args.bom))
  const calendarEvents = args.calendar
    ? normalizeCalendarRows(await readWorkbook(args.calendar))
    : []
  const normalizedSales = normalizeSales(salesRows)
  const productNamesBySku = getProductNamesBySku(salesRows, finishedGoodsRows, bomRows)
  const forecast = buildForecast({
    runDate: args.date,
    salesHistory: normalizedSales,
    calendarEvents,
    productNamesBySku,
  })
  const productionPlan = buildProductionPlan({
    forecast,
    finishedGoodsStock: finishedGoodsRows.map((row) => ({
      sku: row.sku,
      stockQty: row.stockQty,
    })),
    bufferPct: DEFAULT_BUFFER_PCT,
  })
  const materials = buildMaterialPlan({
    productionPlan,
    bomRows,
    rawMaterialStock: rawMaterialRows.map((row) => ({
      materialName: row.materialName,
      stockQty: row.stockQty,
      unit: row.unit,
    })),
  })
  const alerts = buildAlerts({
    materials,
    productionPlan,
    forecast,
  })
  if (!isEnhancedRun(args)) {
    const result: PlanningResult = {
    runDate: args.date,
    horizon: args.horizon,
    products: productionPlan.map((line) => ({
      sku: line.sku,
      name: line.name,
      forecastQty: line.forecastQty,
      bufferPct: line.bufferPct,
      existingStockQty: line.existingStockQty,
      recommendedProductionQty: line.recommendedProductionQty,
      reason: line.reason,
    })),
    materials,
    alerts,
    assumptions: buildAssumptions(args),
    }

    return {
    ...result,
    generatedAt,
    forecastRows: forecast,
    productionRows: productionPlan,
    }
  }

  const enhanced = await buildStorePlan(
    salesRows,
    args.storeStock!,
    args.productionRules!,
    args.date,
  )
  const categoryProduction = buildCategoryProductionPlan({
    storeDemandPlans: enhanced.demandPlans,
    productionRules: enhanced.rules,
  })
  const finalMaterials = buildMaterialPlan({
    productionPlan: categoryProduction,
    bomRows,
    rawMaterialStock: rawMaterialRows.map((row) => ({
      materialName: row.materialName,
      stockQty: row.stockQty,
      unit: row.unit,
    })),
  })
  const demandBySku = new Map<string, StoreDemandPlanLine[]>()
  for (const demand of enhanced.demandPlans) {
    const lines = demandBySku.get(demand.sku) ?? []
    lines.push(demand)
    demandBySku.set(demand.sku, lines)
  }
  const finalProducts = categoryProduction.map((line) => {
    const demand = demandBySku.get(line.sku) ?? []
    const forecastQty = demand.reduce((sum, item) => sum + item.forecastQty, 0)
    const existingStockQty = demand.reduce((sum, item) => sum + item.availableStockQty, 0)
    const rule = enhanced.rules.find((item) => item.sku === line.sku)
    return {
      sku: line.sku,
      name: line.productName,
      forecastQty,
      bufferPct: rule?.bufferPct ?? DEFAULT_BUFFER_PCT,
      existingStockQty,
      recommendedProductionQty: line.recommendedProductionQty,
      reason: line.reason,
    }
  })
  const finalAlerts = [
    ...enhanced.alerts,
    ...buildAlerts({
      materials: finalMaterials,
      productionPlan: finalProducts,
      forecast: finalProducts.map((line) => ({ sku: line.sku, baselineQty: line.forecastQty, forecastQty: line.forecastQty })),
      categoryProductionPlan: categoryProduction,
    }),
  ]
  const enhancedResult: PlanningResult = {
    runDate: args.date,
    horizon: args.horizon,
    products: finalProducts,
    materials: finalMaterials,
    alerts: finalAlerts,
    assumptions: [
      'Enhanced store planning uses up to the last four matching weekdays per store and SKU.',
      'Sellable store stock offsets replenishment need; near-expiry stock is excluded and alerted.',
      'Production rules are applied per SKU; batch surplus requires PPIC review before release.',
      ...buildAssumptions(args),
    ],
    storeDemandPlans: enhanced.demandPlans,
    storeAllocations: enhanced.demandPlans.map((line) => ({
      outlet: line.outlet, sku: line.sku, productName: line.productName,
      requestedQty: line.netRequirementQty, allocatedQty: line.netRequirementQty,
      unallocatedQty: 0, status: 'draft' as const,
      reason: 'Draft allocation equals net store requirement; PPIC approval is required before release.',
    })),
    productionRules: enhanced.rules,
  }
  return {
    ...enhancedResult,
    generatedAt,
    forecastRows: finalProducts.map((line) => ({
      sku: line.sku, name: line.name, forecastQty: line.forecastQty, reason: line.reason,
    })),
    productionRows: categoryProduction.map((line) => {
      const product = finalProducts.find((item) => item.sku === line.sku)!
      return {
        sku: line.sku, name: line.productName, forecastQty: product.forecastQty,
        bufferPct: product.bufferPct, targetQty: line.totalNetRequirementQty,
        existingStockQty: product.existingStockQty,
        recommendedProductionQty: line.recommendedProductionQty, reason: line.reason,
      }
    }),
  }
}

function toPlanningResult(result: WorkbookPlanningResult): PlanningResult {
  return {
    runDate: result.runDate,
    horizon: result.horizon,
    products: result.products,
    materials: result.materials,
    alerts: result.alerts,
    assumptions: result.assumptions,
    storeDemandPlans: result.storeDemandPlans,
    storeAllocations: result.storeAllocations,
    productionRules: result.productionRules,
  }
}

export async function runCli(
  argv: string[],
  {
    cwd = process.cwd(),
    now = () => new Date(),
    stdout = (line) => console.log(line),
    stderr = (line) => console.error(line),
  }: CliRuntimeOptions = {},
): Promise<number> {
  try {
    const subcommand = argv[0]

    if (subcommand === 'read-excel') {
      return await runReadExcel(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'read-pdf') {
      return await runReadPdf(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'generate-report') {
      return await runGenerateReport(argv.slice(1), { stdout, stderr, cwd })
    }

    if (subcommand === 'generate-spk') {
      return await runGenerateSpk(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'forecast') {
      return await runForecast(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'material-check') {
      return await runMaterialCheck(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'risk-scan') {
      return await runRiskScan(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'same-weekday-plan') {
      return await runSameWeekdayPlan(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'mini-plan') {
      return await runMiniPlan(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'pos-check') {
      return await runPosCheck(argv.slice(1), { stdout, stderr })
    }

    if (subcommand === 'pos-snapshot') {
      return await runPosSnapshot(argv.slice(1), { stdout, stderr, cwd })
    }

    const args = parseArgs(argv)

    if (!SUPPORTED_HORIZONS.has(args.horizon)) {
      throw new Error(`Unsupported horizon: ${args.horizon}. Supported values: daily`)
    }

    const currentTime = now()
    const timestamp = formatTimestamp(currentTime)
    const planningResult = await createPlanningResult(args, currentTime.toISOString())
    const jsonPath = join(cwd, 'ppic-workspace', 'runs', timestamp, 'planning-result.json')
    const workbookPath = join(cwd, 'ppic-workspace', 'outputs', `ppic-plan-${args.date}.xlsx`)

    await writeJsonResult(jsonPath, toPlanningResult(planningResult))
    await writeWorkbookFile(workbookPath, planningResult)

    stdout(`JSON output: ${jsonPath}`)
    stdout(`Excel output: ${workbookPath}`)

    return 0
  } catch (error) {
    stderr(`CLI error: ${getErrorMessage(error)}`)
    return 1
  }
}

type SubcommandIO = {
  stdout: (line: string) => void
  stderr: (line: string) => void
  cwd?: string
}

function parseFlags(argv: string[]): Map<string, string> {
  const flags = new Map<string, string>()
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index]
    const value = argv[index + 1]
    if (!flag || !flag.startsWith('--') || !value || value.startsWith('--')) {
      throw new Error(`Bad flag pair: ${flag} ${value ?? ''}`)
    }
    flags.set(flag, value)
  }
  return flags
}

async function runReadExcel(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const input = flags.get('--input')
  const sheet = flags.get('--sheet')
  const includeRows = flags.get('--include-rows') === 'true'
  const limitValue = flags.get('--limit')
  if (!input) {
    throw new Error('read-excel requires --input <file>')
  }
  const rows = await readWorkbook(input, sheet ? { sheetName: sheet } : {})
  const limit = limitValue ? Number(limitValue) : rows.length

  if (!Number.isInteger(limit) || limit < 0) {
    throw new Error(`Invalid --limit value: ${limitValue}`)
  }

  const result = {
    fileName: input,
    sheetName: sheet ?? null,
    rowCount: rows.length,
    columns: Array.from(new Set(rows.flatMap((row) => Object.keys(row)))),
    rows: includeRows ? rows.slice(0, limit) : undefined,
    redacted: !includeRows,
  }
  io.stdout(JSON.stringify(result, null, 2))
  return 0
}

async function runReadPdf(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const input = flags.get('--input')
  if (!input) {
    throw new Error('read-pdf requires --input <file>')
  }
  const result = await readPdf(input)
  io.stdout(JSON.stringify(result, null, 2))
  return 0
}

async function runGenerateReport(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const data = flags.get('--data')
  const output = flags.get('--output')
  if (!data || !output) {
    throw new Error('generate-report requires --data <json> and --output <xlsx>')
  }
  const parsed: ProductionReportData = JSON.parse(data)
  if (parsed.sheets && typeof parsed.sheets === 'object') {
    for (const [name, rows] of Object.entries(parsed.sheets)) {
      if (!Array.isArray(rows)) {
        throw new Error(`sheets.${name} must be an array`)
      }
    }
  }
  await buildProductionReport(parsed, output)
  io.stdout(`Output file: ${output}`)
  return 0
}

async function runGenerateSpk(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const orderJson = flags.get('--order')
  const output = flags.get('--output')
  const template = flags.get('--template')
  if (!orderJson || !output) {
    throw new Error('generate-spk requires --order <json> and --output <xlsx>')
  }
  const order: SpkOrder = JSON.parse(orderJson)
  await buildSpk(order, output, template)
  io.stdout(`Output file: ${output}`)
  return 0
}

async function runForecast(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const sales = flags.get('--sales')
  const calendar = flags.get('--calendar')
  const date = flags.get('--date')
  if (!sales || !date) {
    throw new Error('forecast requires --sales <file> and --date <yyyy-mm-dd>')
  }
  const salesRows = await readWorkbook(sales)
  const normalizedSales = normalizeSales(salesRows)
  const productNamesBySku = getProductNamesBySku(salesRows, [], [])
  const calendarEvents = calendar
    ? normalizeCalendarRows(await readWorkbook(calendar))
    : []
  const forecast = buildForecast({
    runDate: date,
    salesHistory: normalizedSales,
    calendarEvents,
    productNamesBySku,
  })
  io.stdout(JSON.stringify({ forecast, runDate: date }, null, 2))
  return 0
}

async function runMaterialCheck(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const bom = flags.get('--bom')
  const rmStock = flags.get('--rm-stock')
  const planJson = flags.get('--plan')
  if (!bom || !rmStock || !planJson) {
    throw new Error('material-check requires --bom <file>, --rm-stock <file>, and --plan <json>')
  }
  const bomRows = normalizeBom(await readWorkbook(bom))
  const rawMaterialRows = normalizeInventory(await readWorkbook(rmStock)).filter(
    isRawMaterialInventoryRow,
  )
  const plan: Array<{ sku: string; recommendedProductionQty: number }> = JSON.parse(planJson)
  const materials = buildMaterialPlan({
    productionPlan: plan,
    bomRows,
    rawMaterialStock: rawMaterialRows.map((row) => ({
      materialName: row.materialName,
      stockQty: row.stockQty,
      unit: row.unit,
    })),
  })
  io.stdout(JSON.stringify({ materials }, null, 2))
  return 0
}

async function runRiskScan(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const planJson = flags.get('--plan')
  const forecastJson = flags.get('--forecast')
  const materialsJson = flags.get('--materials')
  if (!planJson || !forecastJson || !materialsJson) {
    throw new Error('risk-scan requires --plan <json>, --forecast <json>, and --materials <json>')
  }
  const plan = JSON.parse(planJson)
  const forecast = JSON.parse(forecastJson)
  const materials = JSON.parse(materialsJson)
  const alerts = buildAlerts({ materials, productionPlan: plan, forecast })
  io.stdout(JSON.stringify({ alerts }, null, 2))
  return 0
}

async function runSameWeekdayPlan(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const sales = flags.get('--sales')
  const date = flags.get('--date')
  const occurrencesValue = flags.get('--occurrences')
  const factorValue = flags.get('--factor')

  if (!sales || !date) {
    throw new Error('same-weekday-plan requires --sales <file> and --date <yyyy-mm-dd>')
  }

  const occurrences = occurrencesValue ? Number(occurrencesValue) : 4
  const adjustmentFactor = factorValue ? Number(factorValue) : 1
  const plan = buildSameWeekdayPlan({
    runDate: date,
    salesHistory: normalizeStoreSales(await readWorkbook(sales)),
    occurrences,
    adjustmentFactor,
  })

  io.stdout(JSON.stringify({ runDate: date, occurrences, adjustmentFactor, plan }, null, 2))
  return 0
}

async function runMiniPlan(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const input = flags.get('--input')

  if (!input) {
    throw new Error('mini-plan requires --input <json>')
  }

  const lines: MiniDemandLine[] = JSON.parse(input)
  io.stdout(JSON.stringify({ plan: buildMiniPlan(lines) }, null, 2))
  return 0
}

async function runPosCheck(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const outlets = flags.get('--outlets')?.split(',').filter(Boolean) ?? []
  const categories = flags.get('--categories')?.split(',').filter(Boolean) ?? []
  const token = await getLocalSecret('SBK_POS_API_TOKEN')

  if (!token) {
    throw new Error('Set SBK_POS_API_TOKEN in the local environment before using pos-check')
  }

  const rows = await new PosApiClient(token).getDashboardStock({ outlets, categories })
  io.stdout(JSON.stringify({
    connected: true,
    rowCount: rows.length,
    outletCount: new Set(rows.map((row) => row.storeName)).size,
    categoryCount: new Set(rows.map((row) => row.category)).size,
    columns: [
      'storeName',
      'category',
      'product',
      'sales',
      'expireDate',
      'stock',
      'realStock',
      'baseStock',
      'salesPlan',
      'requestPlan',
    ],
    redacted: true,
  }, null, 2))
  return 0
}

function getWorkspaceRoot(cwd = process.cwd()): string {
  return basename(cwd) === 'ppic-tools' ? join(cwd, '..') : cwd
}

async function getLocalSecret(key: string): Promise<string | undefined> {
  const environmentValue = process.env[key]

  if (environmentValue) {
    return environmentValue
  }

  try {
    const contents = await readFile(join(getWorkspaceRoot(), '.env'), 'utf8')
    const line = contents
      .split(/\r?\n/)
      .find((candidate) => candidate.startsWith(`${key}=`))
    return line
      ?.slice(key.length + 1)
      .trim()
      .replace(/^['"]|['"]$/g, '')
  } catch {
    return undefined
  }
}

async function runPosSnapshot(argv: string[], io: SubcommandIO): Promise<number> {
  const flags = parseFlags(argv)
  const output = flags.get('--output')
  const token = await getLocalSecret('SBK_POS_API_TOKEN')

  if (!output) {
    throw new Error('pos-snapshot requires --output <local-json>')
  }

  if (!output.endsWith('.local.json') && !output.endsWith('.private.json')) {
    throw new Error('pos-snapshot output must end with .local.json or .private.json')
  }

  if (!token) {
    throw new Error('Set SBK_POS_API_TOKEN in .env or the local environment')
  }

  const configuredCategories = (await getLocalSecret('SBK_POS_PRODUCTION_CATEGORIES'))
    ?.split(',')
    .map((category) => category.trim())
    .filter(Boolean) ?? []

  if (configuredCategories.length === 0) {
    throw new Error('Set SBK_POS_PRODUCTION_CATEGORIES as a comma-separated local configuration value')
  }

  const client = new PosApiClient(token, { timeoutMs: 120_000 })
  const [outlets, categories] = await Promise.all([
    client.getOutlets(),
    client.getCategories(),
  ])
  const activeOutlets = outlets.filter((outlet) => outlet.enabled)
  const productionCategories = categories.filter((category) => {
    return category.productCount > 0 && configuredCategories.includes(category.name)
  })

  if (activeOutlets.length === 0 || productionCategories.length === 0) {
    throw new Error('No active outlets or production categories were available')
  }

  const rows = await client.getDashboardStock({
    outlets: activeOutlets.map((outlet) => String(outlet.id)),
    categories: productionCategories.map((category) => String(category.id)),
  })
  const outputPath = join(getWorkspaceRoot(io.cwd), output)
  const payload = {
    capturedAt: new Date().toISOString(),
    source: 'Configured POS dashboard read-only API',
    outletCount: activeOutlets.length,
    categoryCount: productionCategories.length,
    rowCount: rows.length,
    rows,
  }

  await mkdir(join(outputPath, '..'), { recursive: true })
  await writeFile(outputPath, `${JSON.stringify(payload, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  })
  await chmod(outputPath, 0o600)
  io.stdout(JSON.stringify({
    connected: true,
    output: outputPath,
    outletCount: activeOutlets.length,
    categoryCount: productionCategories.length,
    rowCount: rows.length,
    redacted: true,
  }, null, 2))
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli(process.argv.slice(2)).then((exitCode) => {
    process.exitCode = exitCode
  })
}
