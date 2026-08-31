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

export function addForecastSheet(
  workbook: Workbook,
  result: ResolvedWorkbookPlanningResult,
): void {
  const worksheet = workbook.addWorksheet('Forecast_Harian')

  worksheet.columns = [
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Product Name', key: 'name', width: 28 },
    { header: 'Baseline Qty', key: 'baselineQty', width: 14 },
    { header: 'Adjustment Factor', key: 'adjustmentFactor', width: 16 },
    { header: 'Forecast Qty', key: 'forecastQty', width: 14 },
    { header: 'Reason', key: 'reason', width: 44 },
  ]

  worksheet.addRows(
    result.forecastRows.map((row) => ({
      sku: row.sku,
      name: row.name,
      baselineQty: row.baselineQty ?? '',
      adjustmentFactor: row.adjustmentFactor ?? '',
      forecastQty: row.forecastQty,
      reason: row.reason,
    })),
  )

  formatSheet(worksheet, worksheet.columns.length)
}
