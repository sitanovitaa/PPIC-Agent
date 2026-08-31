import { readFile } from 'node:fs/promises'

export type CsvRow = Record<string, string>

export function parseDelimitedText(content: string, delimiter = ','): CsvRow[] {
  const rows: string[][] = []
  let currentCell = ''
  let currentRow: string[] = []
  let inQuotes = false

  const normalizedContent = content.replace(/^\uFEFF/, '')

  for (let index = 0; index < normalizedContent.length; index += 1) {
    const character = normalizedContent[index]

    if (character === '"') {
      const nextCharacter = normalizedContent[index + 1]

      if (inQuotes && nextCharacter === '"') {
        currentCell += '"'
        index += 1
        continue
      }

      inQuotes = !inQuotes
      continue
    }

    if (!inQuotes && character === delimiter) {
      currentRow.push(currentCell)
      currentCell = ''
      continue
    }

    if (!inQuotes && (character === '\n' || character === '\r')) {
      if (character === '\r' && normalizedContent[index + 1] === '\n') {
        index += 1
      }

      currentRow.push(currentCell)
      rows.push(currentRow)
      currentCell = ''
      currentRow = []
      continue
    }

    currentCell += character
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell)
    rows.push(currentRow)
  }

  const [headerRow, ...dataRows] = rows.filter(
    (row) => row.length > 1 || row.some((cell) => cell.trim() !== ''),
  )

  if (!headerRow) {
    return []
  }

  return dataRows.map((row) => {
    const mappedRow: CsvRow = {}

    headerRow.forEach((header, index) => {
      mappedRow[header] = row[index] ?? ''
    })

    return mappedRow
  })
}

export async function readCsv(filePath: string): Promise<CsvRow[]> {
  const content = await readFile(filePath, 'utf8')
  return parseDelimitedText(content, ',')
}
