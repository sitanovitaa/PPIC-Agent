import type { Workbook, Worksheet } from 'exceljs'

import type { ResolvedWorkbookPlanningResult } from './buildWorkbook'

function formatSheet(worksheet: Worksheet, columnCount: number): void {
  worksheet.getRow(1).font = { bold: true }
  worksheet.views = [{ state: 'frozen', ySplit: 1 }]
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columnCount },
  }
}

export function addSummarySheet(
  workbook: Workbook,
  result: ResolvedWorkbookPlanningResult,
): void {
  const worksheet = workbook.addWorksheet('Summary')
  const totalForecastQty = result.forecastRows.reduce((sum, row) => sum + row.forecastQty, 0)
  const totalProductionQty = result.productionRows.reduce(
    (sum, row) => sum + row.recommendedProductionQty,
    0,
  )
  const totalMaterialGapQty = result.materials.reduce((sum, row) => sum + row.gapQty, 0)

  worksheet.columns = [
    { header: 'Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 22 },
  ]

  const summaryRows = [
    { metric: 'Run Date', value: result.runDate },
    { metric: 'Generated At', value: result.generatedAt ?? result.runDate },
    { metric: 'Horizon', value: result.horizon },
    { metric: 'Product Count', value: result.products.length },
    { metric: 'Total Forecast Qty', value: totalForecastQty },
    { metric: 'Total Recommended Production Qty', value: totalProductionQty },
    { metric: 'Material Count', value: result.materials.length },
    { metric: 'Total Material Gap Qty', value: totalMaterialGapQty },
    { metric: 'Alert Count', value: result.alerts.length },
    { metric: 'Assumption Count', value: result.assumptions.length },
  ]

  if (result.storeDemandPlans && result.productionRules) {
    summaryRows.push(
      { metric: 'Store Count', value: new Set(result.storeDemandPlans.map((line) => line.outlet)).size },
      { metric: 'Store Demand Line Count', value: result.storeDemandPlans.length },
      { metric: 'Total Store Net Requirement Qty', value: result.storeDemandPlans.reduce((sum, line) => sum + line.netRequirementQty, 0) },
    )
  }

  worksheet.addRows(summaryRows)

  formatSheet(worksheet, worksheet.columns.length)
}
