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

export function addMaterialsSheet(
  workbook: Workbook,
  result: ResolvedWorkbookPlanningResult,
): void {
  const worksheet = workbook.addWorksheet('Kebutuhan_Bahan')

  worksheet.columns = [
    { header: 'Material', key: 'material', width: 24 },
    { header: 'Unit', key: 'unit', width: 12 },
    { header: 'Required Qty', key: 'requiredQty', width: 16 },
    { header: 'Stock Qty', key: 'stockQty', width: 14 },
    { header: 'Gap Qty', key: 'gapQty', width: 14 },
    { header: 'Status', key: 'status', width: 12 },
  ]

  worksheet.addRows(result.materials)

  formatSheet(worksheet, worksheet.columns.length)
}
