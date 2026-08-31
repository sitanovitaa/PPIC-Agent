import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { buildSpk } from './buildSpk'

let tempDir: string

beforeEach(async () => {
  tempDir = join(tmpdir(), `hermes-spk-${Date.now()}-${Math.random().toString(36).slice(2)}`)
  await mkdir(tempDir, { recursive: true })
})

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true })
})

describe('buildSpk', () => {
  it('produces a workbook with default SPK fields', async () => {
    const outputPath = join(tempDir, 'spk.xlsx')
    await buildSpk(
      {
        spkNumber: 'SPK-001',
        sku: 'A1',
        quantity: 100,
        productName: 'Test Product',
        productionLine: 'Line 1',
        operator: 'Andi',
      },
      outputPath,
    )
    const ExcelJS = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(outputPath)
    const sheet = workbook.worksheets[0]
    expect(sheet).toBeDefined()
    const rows: string[][] = []
    sheet?.eachRow((row) => {
      const values: string[] = []
      row.eachCell((cell) => values.push(String(cell.value ?? '')))
      rows.push(values)
    })
    const flat = rows.flat()
    expect(flat).toContain('SPK-001')
    expect(flat).toContain('A1')
    expect(flat).toContain('100')
    expect(flat).toContain('Test Product')
    expect(flat).toContain('Line 1')
    expect(flat).toContain('Andi')
  })

  it('includes materials section when provided', async () => {
    const outputPath = join(tempDir, 'spk-mat.xlsx')
    await buildSpk(
      {
        sku: 'B1',
        quantity: 50,
        materials: [
          { name: 'Steel A1', quantity: 10, unit: 'kg' },
          { name: 'Bolt M6', quantity: 100, unit: 'pcs' },
        ],
      },
      outputPath,
    )
    const ExcelJS = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(outputPath)
    const sheet = workbook.worksheets[0]
    const labels: string[] = []
    sheet?.eachRow((row) => {
      const value = row.getCell(1).value
      if (value) labels.push(String(value))
    })
    expect(labels).toContain('Steel A1')
    expect(labels).toContain('Bolt M6')
  })

  it('falls back to default template when no template path is given', async () => {
    const outputPath = join(tempDir, 'spk-default.xlsx')
    await buildSpk({ sku: 'X', quantity: 1 }, outputPath)
    const exists = await import('node:fs/promises').then(({ stat }) => stat(outputPath))
    expect(exists.isFile()).toBe(true)
  })
})
