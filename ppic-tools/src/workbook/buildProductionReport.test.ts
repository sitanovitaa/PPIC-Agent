import { mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { buildProductionReport } from './buildProductionReport'

let tempDir: string

beforeEach(async () => {
  tempDir = join(tmpdir(), `hermes-report-${Date.now()}-${Math.random().toString(36).slice(2)}`)
  await mkdir(tempDir, { recursive: true })
})

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true })
})

describe('buildProductionReport', () => {
  it('produces a workbook with summary, source data, and notes sheets', async () => {
    const outputPath = join(tempDir, 'report.xlsx')
    await buildProductionReport(
      {
        title: 'Laporan Produksi Harian',
        generatedAt: '2026-06-07T00:00:00Z',
        sourceFile: 'data.xlsx',
        notes: 'Test',
        sheets: {
          Forecast: [
            { sku: 'A1', qty: 100 },
            { sku: 'A2', qty: 200 },
          ],
        },
      },
      outputPath,
    )
    const ExcelJS = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(outputPath)
    const sheetNames = workbook.worksheets.map((s) => s.name)
    expect(sheetNames).toContain('Ringkasan')
    expect(sheetNames).toContain('Forecast')
    expect(sheetNames).toContain('Catatan')
    const summary = workbook.getWorksheet('Ringkasan')
    expect(summary).toBeDefined()
    const summaryData: string[] = []
    summary?.eachRow((row) => {
      summaryData.push(String(row.getCell(2).value ?? ''))
    })
    expect(summaryData).toContain('Laporan Produksi Harian')
    expect(summaryData).toContain('data.xlsx')
  })

  it('skips empty sheets without errors', async () => {
    const outputPath = join(tempDir, 'empty-report.xlsx')
    await buildProductionReport(
      { title: 'Test', generatedAt: '2026-06-07T00:00:00Z' },
      outputPath,
    )
    const ExcelJS = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(outputPath)
    expect(workbook.worksheets.length).toBeGreaterThanOrEqual(2)
  })
})
