import ExcelJS from 'exceljs'

export type ProductionReportData = {
  title: string
  generatedAt: string
  sourceFile?: string
  notes?: string
  sheets?: Record<string, unknown>
}

export async function buildProductionReport(
  data: ProductionReportData,
  outputPath: string,
): Promise<void> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Hermes PPIC Agent'
  workbook.created = new Date(data.generatedAt)
  workbook.modified = new Date(data.generatedAt)

  addSummarySheet(workbook, data)
  addSourceDataSheet(workbook, data)
  addNotesSheet(workbook, data)

  await workbook.xlsx.writeFile(outputPath)
}

function addSummarySheet(workbook: ExcelJS.Workbook, data: ProductionReportData): void {
  const sheet = workbook.addWorksheet('Ringkasan', {
    properties: { defaultRowHeight: 18 },
  })
  sheet.columns = [
    { header: 'Field', key: 'field', width: 28 },
    { header: 'Value', key: 'value', width: 80 },
  ]
  sheet.getRow(1).font = { bold: true, size: 12 }
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFD9E1F2' },
  }
  sheet.addRow({ field: 'Judul Laporan', value: data.title })
  sheet.addRow({ field: 'Tanggal Generate', value: data.generatedAt })
  if (data.sourceFile) {
    sheet.addRow({ field: 'Sumber File', value: data.sourceFile })
  }
  sheet.addRow({ field: 'Jumlah Sheet Sumber', value: Object.keys(data.sheets ?? {}).length })
  if (data.notes) {
    sheet.addRow({ field: 'Catatan', value: data.notes })
  }
}

function addSourceDataSheet(
  workbook: ExcelJS.Workbook,
  data: ProductionReportData,
): void {
  const sheets = data.sheets ?? {}
  for (const [sheetName, rawRows] of Object.entries(sheets)) {
    if (!Array.isArray(rawRows) || rawRows.length === 0) {
      continue
    }
    const rows = rawRows.filter((row): row is Record<string, unknown> =>
      row !== null && typeof row === 'object' && !Array.isArray(row))
    if (rows.length === 0) {
      continue
    }
    const safeName = sheetName.replace(/[\\/*?:[\]]/g, '_').slice(0, 31)
    const worksheet = workbook.addWorksheet(safeName)
    const firstRow = rows[0] as Record<string, unknown>
    const columns = Object.keys(firstRow).map((key) => ({
      header: key,
      key,
      width: Math.max(12, Math.min(40, key.length + 4)),
    }))
    worksheet.columns = columns
    worksheet.getRow(1).font = { bold: true }
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2EFDA' },
    }
    for (const row of rows) {
      const rowData: Record<string, string> = {}
      for (const key of Object.keys(firstRow)) {
        const value = (row as Record<string, unknown>)[key]
        rowData[key] = value === null || value === undefined ? '' : String(value)
      }
      worksheet.addRow(rowData)
    }
  }
}

function addNotesSheet(workbook: ExcelJS.Workbook, data: ProductionReportData): void {
  const sheet = workbook.addWorksheet('Catatan', {
    properties: { defaultRowHeight: 18 },
  })
  sheet.columns = [
    { header: 'Catatan / Disclaimer', key: 'note', width: 100 },
  ]
  sheet.getRow(1).font = { bold: true }
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFF2CC' },
  }
  const lines = [
    `Laporan ini dihasilkan otomatis oleh Hermes PPIC Agent pada ${data.generatedAt}.`,
    'Data mentah berasal dari file yang diupload user ke bot Telegram.',
    'Mohon verifikasi ulang sebelum menggunakan untuk keputusan produksi.',
  ]
  for (const line of lines) {
    sheet.addRow({ note: line })
  }
  if (data.notes) {
    sheet.addRow({ note: `Catatan tambahan: ${data.notes}` })
  }
}
