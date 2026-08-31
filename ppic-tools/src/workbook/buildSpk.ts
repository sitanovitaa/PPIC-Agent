import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'

import ExcelJS from 'exceljs'

export type SpkOrder = {
  spkNumber?: string
  date?: string
  productName?: string
  sku?: string
  quantity?: number
  unit?: string
  productionLine?: string
  machine?: string
  operator?: string
  startDate?: string
  endDate?: string
  notes?: string
  sourceFile?: string
  materials?: Array<{
    name: string
    quantity: number
    unit?: string
  }>
  [key: string]: unknown
}

export async function buildSpk(
  order: SpkOrder,
  outputPath: string,
  templatePath?: string,
): Promise<void> {
  const workbook = templatePath && existsSync(templatePath)
    ? await loadTemplate(templatePath)
    : await createDefaultSpkTemplate()
  const sheet = workbook.worksheets[0] ?? workbook.addWorksheet('SPK')
  fillSpkValues(sheet, order)
  await workbook.xlsx.writeFile(outputPath)
}

async function loadTemplate(templatePath: string): Promise<ExcelJS.Workbook> {
  const buffer = await readFile(templatePath)
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)
  return workbook
}

async function createDefaultSpkTemplate(): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Hermes PPIC Agent'
  workbook.created = new Date()
  const sheet = workbook.addWorksheet('SPK', {
    properties: { defaultRowHeight: 22 },
  })
  sheet.columns = [
    { header: 'Field', key: 'field', width: 28 },
    { header: 'Value', key: 'value', width: 60 },
  ]
  sheet.getRow(1).font = { bold: true, size: 14 }
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFE699' },
  }
  sheet.mergeCells('A1:B1')
  sheet.getCell('A1').value = 'SURAT PERINTAH KERJA (SPK)'
  sheet.getCell('A1').alignment = { horizontal: 'center' }
  return workbook
}

function fillSpkValues(sheet: ExcelJS.Worksheet, order: SpkOrder): void {
  const now = new Date()
  const defaults: Array<[string, string]> = [
    ['Nomor SPK', order.spkNumber ?? `SPK-${now.getTime()}`],
    ['Tanggal', order.date ?? now.toISOString().slice(0, 10)],
    ['Produk', order.productName ?? order.sku ?? '-'],
    ['SKU', order.sku ?? '-'],
    ['Jumlah', order.quantity !== undefined ? String(order.quantity) : '-'],
    ['Satuan', order.unit ?? 'pcs'],
    ['Line Produksi', order.productionLine ?? '-'],
    ['Mesin', order.machine ?? '-'],
    ['Operator', order.operator ?? '-'],
    ['Mulai', order.startDate ?? '-'],
    ['Selesai', order.endDate ?? '-'],
  ]
  for (const [field, value] of defaults) {
    sheet.addRow({ field, value })
  }
  if (order.notes) {
    sheet.addRow({ field: 'Catatan', value: order.notes })
  }
  if (order.sourceFile) {
    sheet.addRow({ field: 'Sumber', value: order.sourceFile })
  }
  if (Array.isArray(order.materials) && order.materials.length > 0) {
    sheet.addRow({})
    sheet.addRow({ field: 'Bahan Baku', value: 'Qty / Satuan' }).font = { bold: true }
    for (const material of order.materials) {
      const qty = material.quantity ?? 0
      const unit = material.unit ?? ''
      sheet.addRow({ field: material.name, value: `${qty} ${unit}`.trim() })
    }
  }
  const lastRow = sheet.lastRow?.number ?? 1
  sheet.getRow(2).getCell(1).font = { bold: true }
  for (let row = 2; row <= lastRow; row += 1) {
    sheet.getRow(row).getCell(1).font = { bold: true }
  }
}
