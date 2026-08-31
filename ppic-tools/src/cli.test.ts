import { mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { runCli } from './cli'

async function writeFixture(directory: string, fileName: string, content: string): Promise<string> {
  const filePath = join(directory, fileName)
  await writeFile(filePath, content)
  return filePath
}

describe('runCli', () => {
  it('writes json and xlsx outputs for a valid run', async () => {
    const rootDirectory = await mkdtemp(join(tmpdir(), 'ppic-cli-'))
    const fixtureDirectory = join(rootDirectory, 'fixtures')
    await mkdir(fixtureDirectory, { recursive: true })

    const salesPath = await writeFixture(
      fixtureDirectory,
      'sales.csv',
      [
        'date,sku,product_name,channel,outlet,qty_sold',
        '2026-05-16,BK-ORI,Bolu Kukus Original,offline,store-a,100',
        '2026-05-17,BK-ORI,Bolu Kukus Original,offline,store-a,80',
      ].join('\n'),
    )
    const finishedGoodsStockPath = await writeFixture(
      fixtureDirectory,
      'stock-fg.csv',
      [
        'sku,product_name,stock_qty,unit',
        'BK-ORI,Bolu Kukus Original,10,pcs',
      ].join('\n'),
    )
    const rawMaterialStockPath = await writeFixture(
      fixtureDirectory,
      'stock-rm.csv',
      [
        'material_name,stock_qty,unit,last_updated',
        'Telur,50,butir,2026-05-17',
      ].join('\n'),
    )
    const bomPath = await writeFixture(
      fixtureDirectory,
      'bom.csv',
      [
        'sku,product_name,material_name,qty_per_unit,unit,yield_factor',
        'BK-ORI,Bolu Kukus Original,Telur,1,butir,1',
      ].join('\n'),
    )

    const stdout: string[] = []
    const stderr: string[] = []
    const now = new Date('2026-05-18T06:30:00.000Z')

    const exitCode = await runCli(
      [
        '--sales', salesPath,
        '--fg-stock', finishedGoodsStockPath,
        '--rm-stock', rawMaterialStockPath,
        '--bom', bomPath,
        '--date', '2026-05-18',
      ],
      {
        cwd: rootDirectory,
        now: () => now,
        stdout: (line) => stdout.push(line),
        stderr: (line) => stderr.push(line),
      },
    )

    const jsonPath = join(
      rootDirectory,
      'ppic-workspace',
      'runs',
      '2026-05-18T06-30-00-000Z',
      'planning-result.json',
    )
    const workbookPath = join(
      rootDirectory,
      'ppic-workspace',
      'outputs',
      'ppic-plan-2026-05-18.xlsx',
    )

    const jsonContent = await readFile(jsonPath, 'utf8')
    const workbookStat = await stat(workbookPath)

    expect(exitCode).toBe(0)
    expect(jsonContent).toContain('"runDate": "2026-05-18"')
    expect(jsonContent).toContain('"status": "short"')
    expect(workbookStat.isFile()).toBe(true)
    expect(stdout).toEqual([
      `JSON output: ${jsonPath}`,
      `Excel output: ${workbookPath}`,
    ])
    expect(stderr).toEqual([])
  })

  it('rejects unsupported horizons', async () => {
    const stderr: string[] = []

    const exitCode = await runCli(
      [
        '--sales', 'sales.csv',
        '--fg-stock', 'stock-fg.csv',
        '--rm-stock', 'stock-rm.csv',
        '--bom', 'bom.csv',
        '--date', '2026-05-18',
        '--horizon', 'weekly',
      ],
      {
        stderr: (line) => stderr.push(line),
      },
    )

    expect(exitCode).toBe(1)
    expect(stderr).toEqual([
      'CLI error: Unsupported horizon: weekly. Supported values: daily',
    ])
  })

  it('redacts read-excel rows by default', async () => {
    const rootDirectory = await mkdtemp(join(tmpdir(), 'ppic-cli-read-excel-'))
    const inputPath = await writeFixture(
      rootDirectory,
      'sales.csv',
      [
        'date,sku,product_name,channel,outlet,qty_sold',
        '2026-05-16,BK-ORI,Bolu Kukus Original,offline,store-a,100',
      ].join('\n'),
    )
    const stdout: string[] = []

    const exitCode = await runCli(
      ['read-excel', '--input', inputPath],
      {
        stdout: (line) => stdout.push(line),
      },
    )

    const result = JSON.parse(stdout.join('\n'))
    expect(exitCode).toBe(0)
    expect(result.redacted).toBe(true)
    expect(result.rowCount).toBe(1)
    expect(result.columns).toContain('sku')
    expect(result.rows).toBeUndefined()
  })
})
