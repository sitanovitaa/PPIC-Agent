import type { Workbook, Worksheet } from 'exceljs'

import type { ResolvedWorkbookPlanningResult } from './buildWorkbook'

function formatSheet(worksheet: Worksheet, columnCount: number): void {
  worksheet.getRow(1).font = { bold: true }
  worksheet.views = [{ state: 'frozen', ySplit: 1 }]
  worksheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnCount } }
}

/** Store-facing planning view. Deliberately excludes BOM and material details. */
export function addStoreAllocationSheet(workbook: Workbook, result: ResolvedWorkbookPlanningResult): void {
  const worksheet = workbook.addWorksheet('Rencana_Store')
  worksheet.columns = [
    { header: 'Outlet', key: 'outlet', width: 22 },
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Product Name', key: 'productName', width: 28 },
    { header: 'Forecast Qty', key: 'forecastQty', width: 14 },
    { header: 'Target Qty', key: 'targetQty', width: 14 },
    { header: 'Sellable Stock Qty', key: 'availableStockQty', width: 18 },
    { header: 'Net Requirement Qty', key: 'netRequirementQty', width: 20 },
    { header: 'Sample Count', key: 'sampleCount', width: 14 },
    { header: 'Reason', key: 'reason', width: 72 },
  ]
  worksheet.addRows(result.storeDemandPlans ?? [])
  formatSheet(worksheet, worksheet.columns.length)
}
