import ExcelJS from 'exceljs'

import type { PlanningAlert, PlanningMaterial, PlanningResult } from '../contracts'
import { addAlertsSheet } from './sheetAlerts'
import { addAssumptionsSheet } from './sheetAssumptions'
import { addForecastSheet } from './sheetForecast'
import { addMaterialsSheet } from './sheetMaterials'
import { addProductionSheet } from './sheetProduction'
import { addSummarySheet } from './sheetSummary'
import { addStoreAllocationSheet } from './sheetStoreAllocation'
import { addProductionRulesSheet } from './sheetProductionRules'

export type WorkbookForecastRow = {
  sku: string
  name: string
  baselineQty?: number
  adjustmentFactor?: number
  forecastQty: number
  reason: string
}

export type WorkbookProductionRow = {
  sku: string
  name: string
  forecastQty: number
  bufferPct: number
  targetQty?: number
  existingStockQty: number
  recommendedProductionQty: number
  reason: string
}

export type WorkbookPlanningResult = PlanningResult & {
  generatedAt?: string
  forecastRows?: WorkbookForecastRow[]
  productionRows?: WorkbookProductionRow[]
}

export type ResolvedWorkbookPlanningResult = Omit<WorkbookPlanningResult, 'forecastRows' | 'productionRows'> & {
  forecastRows: WorkbookForecastRow[]
  productionRows: WorkbookProductionRow[]
  materials: PlanningMaterial[]
  alerts: PlanningAlert[]
}

function resolveForecastRows(result: WorkbookPlanningResult): WorkbookForecastRow[] {
  if (result.forecastRows) {
    return result.forecastRows
  }

  return result.products.map((product) => ({
    sku: product.sku,
    name: product.name,
    forecastQty: product.forecastQty,
    reason: product.reason,
  }))
}

function resolveProductionRows(result: WorkbookPlanningResult): WorkbookProductionRow[] {
  if (result.productionRows) {
    return result.productionRows
  }

  return result.products.map((product) => ({
    sku: product.sku,
    name: product.name,
    forecastQty: product.forecastQty,
    bufferPct: product.bufferPct,
    targetQty: Math.ceil(product.forecastQty * (1 + product.bufferPct)),
    existingStockQty: product.existingStockQty,
    recommendedProductionQty: product.recommendedProductionQty,
    reason: product.reason,
  }))
}

function resolveWorkbookResult(result: WorkbookPlanningResult): ResolvedWorkbookPlanningResult {
  return {
    ...result,
    forecastRows: resolveForecastRows(result),
    productionRows: resolveProductionRows(result),
  }
}

export async function buildWorkbook(
  result: WorkbookPlanningResult,
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  const resolvedResult = resolveWorkbookResult(result)

  workbook.created = new Date(`${result.runDate}T00:00:00.000Z`)
  workbook.modified = workbook.created

  addSummarySheet(workbook, resolvedResult)
  addForecastSheet(workbook, resolvedResult)
  addProductionSheet(workbook, resolvedResult)
  addMaterialsSheet(workbook, resolvedResult)
  addAlertsSheet(workbook, resolvedResult)
  addAssumptionsSheet(workbook, resolvedResult)

  if (resolvedResult.storeDemandPlans && resolvedResult.productionRules) {
    addStoreAllocationSheet(workbook, resolvedResult)
    addProductionRulesSheet(workbook, resolvedResult)
  }

  return workbook
}
