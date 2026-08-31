import { access, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import type { PlanningResult } from '../contracts'
import { runCli } from '../cli'

type FixtureRunResult = {
  exitCode: number
  stderr: string[]
  stdout: string[]
  jsonExists: boolean
  workbookExists: boolean
  jsonPath: string
  workbookPath: string
  planningResult: PlanningResult
  workbook: ExcelJS.Workbook
  summary: {
    totalProducts: number
    totalMaterials: number
  }
}

const fixtureDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures')
const fixturePaths = {
  sales: join(fixtureDirectory, 'sales.csv'),
  finishedGoodsStock: join(fixtureDirectory, 'stock-fg.csv'),
  rawMaterialStock: join(fixtureDirectory, 'stock-rm.csv'),
  bom: join(fixtureDirectory, 'bom.csv'),
  calendar: join(fixtureDirectory, 'calendar.csv'),
  storeStock: join(fixtureDirectory, 'store-stock.csv'),
  productionRules: join(fixtureDirectory, 'production-rules.csv'),
} as const

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function runPlanningFixture(): Promise<FixtureRunResult> {
  const { mkdtemp } = await import('node:fs/promises')
  const rootDirectory = await mkdtemp(join(tmpdir(), 'ppic-integration-'))
  const now = new Date('2026-05-18T06:30:00.000Z')
  const stdout: string[] = []
  const stderr: string[] = []

  const exitCode = await runCli(
    [
      '--sales', fixturePaths.sales,
      '--fg-stock', fixturePaths.finishedGoodsStock,
      '--rm-stock', fixturePaths.rawMaterialStock,
      '--bom', fixturePaths.bom,
      '--calendar', fixturePaths.calendar,
      '--date', '2026-05-18',
    ],
    {
      cwd: rootDirectory,
      now: () => now,
      stdout: (line) => stdout.push(line),
      stderr: (line) => stderr.push(line),
    },
  )

  const jsonPath = join(
    rootDirectory,
    'ppic-workspace',
    'runs',
    '2026-05-18T06-30-00-000Z',
    'planning-result.json',
  )
  const workbookPath = join(
    rootDirectory,
    'ppic-workspace',
    'outputs',
    'ppic-plan-2026-05-18.xlsx',
  )
  const jsonExists = await pathExists(jsonPath)
  const workbookExists = await pathExists(workbookPath)
  const planningResult = JSON.parse(await readFile(jsonPath, 'utf8')) as PlanningResult
  const workbookBuffer = await readFile(workbookPath)
  const workbook = new ExcelJS.Workbook()

  await workbook.xlsx.load(workbookBuffer as any)

  return {
    exitCode,
    stderr,
    stdout,
    jsonExists,
    workbookExists,
    jsonPath,
    workbookPath,
    planningResult,
    workbook,
    summary: {
      totalProducts: planningResult.products.length,
      totalMaterials: planningResult.materials.length,
    },
  }
}

describe('PPIC sample fixture run', () => {
  it('produces a complete workbook for the sample PPIC dataset', async () => {
    const result = await runPlanningFixture()

    expect(result.exitCode).toBe(0)
    expect(result.stderr).toEqual([])
    expect(result.summary.totalProducts).toBeGreaterThan(0)
    expect(result.summary.totalMaterials).toBeGreaterThan(0)
    expect(result.planningResult.alerts.length).toBeGreaterThanOrEqual(1)
    expect(result.jsonExists).toBe(true)
    expect(result.workbookExists).toBe(true)
    expect(result.stdout).toEqual([
      `JSON output: ${result.jsonPath}`,
      `Excel output: ${result.workbookPath}`,
    ])
    expect(result.workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      'Summary',
      'Forecast_Harian',
      'Rencana_Produksi',
      'Kebutuhan_Bahan',
      'Alert',
      'Asumsi',
    ])
    expect(result.workbook.getWorksheet('Summary')?.getRow(5).values).toEqual([
      ,
      'Product Count',
      2,
    ])
    expect(result.workbook.getWorksheet('Alert')?.actualRowCount).toBeGreaterThan(1)
  })

  it('adds store planning sheets and JSON fields only when both enhanced inputs are supplied', async () => {
    const { mkdtemp, writeFile } = await import('node:fs/promises')
    const rootDirectory = await mkdtemp(join(tmpdir(), 'ppic-enhanced-integration-'))
    const salesPath = join(rootDirectory, 'same-weekday-sales.csv')
    await writeFile(salesPath, [
      'date,sku,product_name,channel,outlet,qty_sold',
      '2026-04-20,BK-ORI,Bolu Kukus Original,offline,store-a,90',
      '2026-04-27,BK-ORI,Bolu Kukus Original,offline,store-a,100',
      '2026-05-04,BK-ORI,Bolu Kukus Original,offline,store-a,110',
      '2026-05-11,BK-ORI,Bolu Kukus Original,offline,store-a,120',
      '2026-04-20,BK-ORI,Bolu Kukus Original,offline,store-b,50',
      '2026-04-27,BK-ORI,Bolu Kukus Original,offline,store-b,60',
      '2026-05-04,BK-ORI,Bolu Kukus Original,offline,store-b,70',
      '2026-05-11,BK-ORI,Bolu Kukus Original,offline,store-b,80',
    ].join('\n'))
    const stdout: string[] = []
    const stderr: string[] = []
    const exitCode = await runCli([
      '--sales', salesPath,
      '--fg-stock', fixturePaths.finishedGoodsStock,
      '--rm-stock', fixturePaths.rawMaterialStock,
      '--bom', fixturePaths.bom,
      '--store-stock', fixturePaths.storeStock,
      '--production-rules', fixturePaths.productionRules,
      '--date', '2026-05-18',
    ], { cwd: rootDirectory, now: () => new Date('2026-05-18T06:30:00.000Z'), stdout: (line) => stdout.push(line), stderr: (line) => stderr.push(line) })
    const jsonPath = join(rootDirectory, 'ppic-workspace', 'runs', '2026-05-18T06-30-00-000Z', 'planning-result.json')
    const workbookPath = join(rootDirectory, 'ppic-workspace', 'outputs', 'ppic-plan-2026-05-18.xlsx')
    const planningResult = JSON.parse(await readFile(jsonPath, 'utf8')) as PlanningResult
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load((await readFile(workbookPath)) as any)

    expect(exitCode).toBe(0)
    expect(stderr).toEqual([])
    expect(stdout).toHaveLength(2)
    expect(planningResult.storeDemandPlans).toHaveLength(2)
    expect(planningResult.storeAllocations).toHaveLength(2)
    expect(planningResult.productionRules).toHaveLength(1)
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      'Summary', 'Forecast_Harian', 'Rencana_Produksi', 'Kebutuhan_Bahan', 'Alert', 'Asumsi',
      'Rencana_Store', 'Aturan_Produksi',
    ])
    expect(workbook.getWorksheet('Rencana_Store')?.getRow(1).values).not.toContain('Material')
    expect(workbook.getWorksheet('Summary')?.getRow(12).values).toEqual([, 'Store Count', 2])
  })
})
