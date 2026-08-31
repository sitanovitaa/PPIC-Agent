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

export function addProductionSheet(
  workbook: Workbook,
  result: ResolvedWorkbookPlanningResult,
): void {
  const worksheet = workbook.addWorksheet('Rencana_Produksi')

  worksheet.columns = [
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Product Name', key: 'name', width: 28 },
    { header: 'Forecast Qty', key: 'forecastQty', width: 14 },
    { header: 'Buffer %', key: 'bufferPct', width: 12 },
    { header: 'Target Qty', key: 'targetQty', width: 14 },
    { header: 'Existing Stock Qty', key: 'existingStockQty', width: 18 },
    { header: 'Recommended Production Qty', key: 'recommendedProductionQty', width: 26 },
    { header: 'Reason', key: 'reason', width: 44 },
  ]

  worksheet.addRows(result.productionRows)

  formatSheet(worksheet, worksheet.columns.length)
}
