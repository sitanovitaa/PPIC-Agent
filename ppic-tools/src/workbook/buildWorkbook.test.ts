import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import type { PlanningResult } from '../contracts'
import { writeWorkbookFile } from '../io/writeWorkbookFile'
import { buildWorkbook } from './buildWorkbook'

const samplePlanningResult: PlanningResult = {
  runDate: '2026-05-18',
  horizon: 'daily',
  products: [
    {
      sku: 'BK-ORI',
      name: 'Bolu Kukus Original',
      forecastQty: 420,
      bufferPct: 0.07,
      existingStockQty: 35,
      recommendedProductionQty: 415,
      reason: 'Weekend uplift 12%, stock cukup rendah',
    },
  ],
  materials: [
    {
      material: 'Telur',
      unit: 'butir',
      requiredQty: 920,
      stockQty: 600,
      gapQty: -320,
      status: 'short',
    },
  ],
  alerts: [
    {
      severity: 'high',
      type: 'material_shortage',
      subject: 'Telur',
      message: 'Stok telur tidak cukup untuk rencana produksi besok',
      action: 'Siapkan pembelian atau kurangi produksi SKU telur-intensif',
    },
  ],
  assumptions: ['Menggunakan histori 8 minggu terakhir'],
}

describe('buildWorkbook', () => {
  it('creates workbook with required sheet names', async () => {
    const workbook = await buildWorkbook(samplePlanningResult)

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      'Summary',
      'Forecast_Harian',
      'Rencana_Produksi',
      'Kebutuhan_Bahan',
      'Alert',
      'Asumsi',
    ])
  })

  it('maps representative headers and row values into workbook sheets', async () => {
    const workbook = await buildWorkbook(samplePlanningResult)

    const forecastSheet = workbook.getWorksheet('Forecast_Harian')
    const productionSheet = workbook.getWorksheet('Rencana_Produksi')
    const materialsSheet = workbook.getWorksheet('Kebutuhan_Bahan')
    const alertsSheet = workbook.getWorksheet('Alert')

    expect(forecastSheet?.getRow(1).values).toEqual([
      ,
      'SKU',
      'Product Name',
      'Baseline Qty',
      'Adjustment Factor',
      'Forecast Qty',
      'Reason',
    ])
    expect(forecastSheet?.getRow(2).values).toEqual([
      ,
      'BK-ORI',
      'Bolu Kukus Original',
      '',
      '',
      420,
      'Weekend uplift 12%, stock cukup rendah',
    ])

    expect(productionSheet?.getRow(2).values).toEqual([
      ,
      'BK-ORI',
      'Bolu Kukus Original',
      420,
      0.07,
      450,
      35,
      415,
      'Weekend uplift 12%, stock cukup rendah',
    ])

    expect(materialsSheet?.getRow(2).values).toEqual([
      ,
      'Telur',
      'butir',
      920,
      600,
      -320,
      'short',
    ])

    expect(alertsSheet?.getRow(2).values).toEqual([
      ,
      'high',
      'material_shortage',
      'Telur',
      'Stok telur tidak cukup untuk rencana produksi besok',
      'Siapkan pembelian atau kurangi produksi SKU telur-intensif',
    ])
  })

  it('writes an xlsx file to the provided path', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'ppic-workbook-'))
    const outputPath = join(directory, 'ppic-plan.xlsx')

    await writeWorkbookFile(outputPath, samplePlanningResult)

    const fileBuffer = await readFile(outputPath)
    expect(fileBuffer.length).toBeGreaterThan(0)

    const workbook = new ExcelJS.Workbook()
    const workbookInput = fileBuffer as any
    await workbook.xlsx.load(workbookInput)

    const summarySheet = workbook.getWorksheet('Summary')
    const assumptionsSheet = workbook.getWorksheet('Asumsi')

    expect(summarySheet?.getRow(2).values).toEqual([, 'Run Date', '2026-05-18'])
    expect(assumptionsSheet?.getRow(2).values).toEqual([, 'Menggunakan histori 8 minggu terakhir'])
  })
})
