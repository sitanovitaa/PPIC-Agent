import type { Workbook, Worksheet } from 'exceljs'

import type { ResolvedWorkbookPlanningResult } from './buildWorkbook'

function formatSheet(worksheet: Worksheet, columnCount: number): void {
  worksheet.getRow(1).font = { bold: true }
  worksheet.views = [{ state: 'frozen', ySplit: 1 }]
  worksheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnCount } }
}

export function addProductionRulesSheet(workbook: Workbook, result: ResolvedWorkbookPlanningResult): void {
  const worksheet = workbook.addWorksheet('Aturan_Produksi')
  worksheet.columns = [
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Planning Method', key: 'planningMethod', width: 18 },
    { header: 'Buffer %', key: 'bufferPct', width: 12 },
    { header: 'Yield Per Bowl', key: 'yieldPerBowl', width: 16 },
    { header: 'Minimum Bowls', key: 'minimumBowls', width: 16 },
    { header: 'Bowl Increment', key: 'bowlIncrement', width: 16 },
    { header: 'Priority', key: 'priority', width: 12 },
  ]
  worksheet.addRows(result.productionRules ?? [])
  formatSheet(worksheet, worksheet.columns.length)
}
