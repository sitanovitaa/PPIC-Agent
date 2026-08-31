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

export function addAssumptionsSheet(
  workbook: Workbook,
  result: ResolvedWorkbookPlanningResult,
): void {
  const worksheet = workbook.addWorksheet('Asumsi')

  worksheet.columns = [
    { header: 'Assumption', key: 'assumption', width: 64 },
  ]

  worksheet.addRows(result.assumptions.map((assumption) => ({ assumption })))

  formatSheet(worksheet, worksheet.columns.length)
}
