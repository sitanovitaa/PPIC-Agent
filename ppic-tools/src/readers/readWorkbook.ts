import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import ExcelJS from 'exceljs'

import { parseDelimitedText, readCsv } from './readCsv'

type WorkbookRow = Record<string, string>

type ReadWorkbookOptions = {
  sheetName?: string
}

function isTitleRow(row: string[]): boolean {
  const nonEmpty = row.filter((cell) => cell !== '' && cell !== 'undefined' && cell !== 'null')
  // Empty rows are skipped
  if (nonEmpty.length === 0) return true
  // Rows where all non-empty cells have the same value are likely merged title rows
  const first = nonEmpty[0]
  if (nonEmpty.every((cell) => cell === first)) return true
  // Rows containing only '[object Object]' are formula/formatted cells
  if (nonEmpty.every((cell) => cell === '[object Object]')) return true
  return false
}

function normalizeWorkbookRows(rows: unknown[][]): WorkbookRow[] {
  const stringRows = rows as string[][]

  // Find the first non-empty, non-title row to use as header
  let headerIndex = -1
  for (let i = 0; i < stringRows.length; i++) {
    if (!isTitleRow(stringRows[i])) {
      headerIndex = i
      break
    }
  }

  if (headerIndex === -1) {
    return []
  }

  const headerRow = stringRows[headerIndex]
  const dataRows = stringRows.slice(headerIndex + 1)

  return dataRows.map((row) => {
    const mappedRow: WorkbookRow = {}

    headerRow.forEach((header, index) => {
      mappedRow[header!] = row[index] ?? ''
    })

    return mappedRow
  })
}

function decodeXmlText(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function parseSpreadsheetMl(content: string, sheetName?: string): WorkbookRow[] {
  const worksheetPattern = /<Worksheet[^>]*?(?:ss:Name|Name)="([^"]+)"[^>]*>([\s\S]*?)<\/Worksheet>/g
  const worksheets = Array.from(content.matchAll(worksheetPattern))

  if (worksheets.length === 0) {
    throw new Error('Workbook does not contain any worksheets')
  }

  const selectedWorksheet = sheetName
    ? worksheets.find((worksheet) => worksheet[1] === sheetName)
    : worksheets[0]

  if (!selectedWorksheet) {
    throw new Error(`Worksheet not found: ${sheetName}`)
  }

  const rowPattern = /<Row[^>]*>([\s\S]*?)<\/Row>/g
  const cellPattern = /<Cell\b([^>]*)>([\s\S]*?)<\/Cell>/g
  const dataPattern = /<Data[^>]*>([\s\S]*?)<\/Data>/
  const worksheetContent = selectedWorksheet[2] ?? ''
  const rows = Array.from(worksheetContent.matchAll(rowPattern)).map((rowMatch) => {
    const row: string[] = []
    let currentColumnIndex = 0
    const rowContent = rowMatch[1] ?? ''

    for (const cellMatch of rowContent.matchAll(cellPattern)) {
      const cellAttributes = cellMatch[1] ?? ''
      const cellContent = cellMatch[2] ?? ''
      const indexMatch = cellAttributes.match(/(?:ss:Index|Index)="(\d+)"/)

      if (indexMatch) {
        currentColumnIndex = Number(indexMatch[1] ?? '1') - 1
      }

      const dataMatch = cellContent.match(dataPattern)
      row[currentColumnIndex] = decodeXmlText(dataMatch?.[1] ?? '')
      currentColumnIndex += 1
    }

    return row
  })

  const [headerRow, ...dataRows] = rows

  if (!headerRow) {
    return []
  }

  return dataRows.map((row) => {
    const mappedRow: WorkbookRow = {}

    headerRow.forEach((header, index) => {
      mappedRow[header!] = row[index] ?? ''
    })

    return mappedRow
  })
}

export async function readWorkbook(
  filePath: string,
  options: ReadWorkbookOptions = {},
): Promise<WorkbookRow[]> {
  const extension = extname(filePath).toLowerCase()

  if (extension === '.csv') {
    return readCsv(filePath)
  }

  const buffer = await readFile(filePath)

  if (extension === '.xlsx') {
    const workbook = new ExcelJS.Workbook()
    const workbookInput = buffer as any
    await workbook.xlsx.load(workbookInput)
    const selectedSheetName = options.sheetName ?? workbook.worksheets[0]?.name

    if (!selectedSheetName) {
      throw new Error('Workbook does not contain any worksheets')
    }

    const worksheet = workbook.getWorksheet(selectedSheetName)

    if (!worksheet) {
      throw new Error(`Worksheet not found: ${options.sheetName}`)
    }

    const rows = worksheet.getSheetValues().slice(1).map((row) => {
      const values = Array.isArray(row) ? row.slice(1) : []
      return values.map((value) => String(value ?? ''))
    })

    return normalizeWorkbookRows(rows)
  }

  const content = buffer.toString('utf8')

  if (extension === '.tsv' || extension === '.txt') {
    return parseDelimitedText(content, '\t')
  }

  if (content.includes('<Workbook') && content.includes('<Worksheet')) {
    return parseSpreadsheetMl(content, options.sheetName)
  }

  throw new Error(`Unsupported workbook format: ${extension || 'unknown'}`)
}
