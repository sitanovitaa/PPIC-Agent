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

export function addAlertsSheet(
  workbook: Workbook,
  result: ResolvedWorkbookPlanningResult,
): void {
  const worksheet = workbook.addWorksheet('Alert')

  worksheet.columns = [
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Type', key: 'type', width: 24 },
    { header: 'Subject', key: 'subject', width: 20 },
    { header: 'Message', key: 'message', width: 48 },
    { header: 'Action', key: 'action', width: 48 },
  ]

  worksheet.addRows(result.alerts)

  formatSheet(worksheet, worksheet.columns.length)
}
