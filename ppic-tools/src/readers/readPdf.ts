import { readFile } from 'node:fs/promises'

import { PDFParse } from 'pdf-parse'

type PdfPage = {
  pageNumber: number
  text: string
  tables: string[][]
}

export type PdfReadResult = {
  fileName: string
  totalPages: number
  pages: PdfPage[]
  fullText: string
  metadata: Record<string, string>
}

export async function readPdf(filePath: string): Promise<PdfReadResult> {
  const buffer = await readFile(filePath)
  const parser = new PDFParse({ data: buffer })
  const textResult = await parser.getText()
  const fullText = textResult.text ?? ''
  const pages = extractPages(fullText, textResult.pages?.length ?? 0)
  return {
    fileName: filePath,
    totalPages: textResult.pages?.length ?? 0,
    pages,
    fullText,
    metadata: textResult.info ? Object.fromEntries(
      Object.entries(textResult.info).map(([k, v]) => [k, String(v ?? '')]),
    ) : {},
  }
}

function extractPages(text: string, totalPages: number): PdfPage[] {
  const formFeedSplit = text.split('\f')
  if (formFeedSplit.length === totalPages && totalPages > 0) {
    return formFeedSplit.map((pageText, index) => ({
      pageNumber: index + 1,
      text: pageText.trim(),
      tables: extractSimpleTables(pageText),
    }))
  }
  return [{
    pageNumber: 1,
    text: text.trim(),
    tables: extractSimpleTables(text),
  }]
}

function extractSimpleTables(text: string): string[][] {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  return lines
    .filter((line) => line.includes('|') || /\s{2,}/.test(line))
    .map((line) => {
      if (line.includes('|')) {
        return line.split('|').map((cell) => cell.trim()).filter(Boolean)
      }
      return line.split(/\s{2,}/).map((cell) => cell.trim()).filter(Boolean)
    })
    .filter((row) => row.length >= 2)
    .slice(0, 50)
}
