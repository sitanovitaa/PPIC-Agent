import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { readCsv } from './readCsv'

describe('readCsv', () => {
  it('parses a utf-8 csv file into string-keyed rows', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'ppic-read-csv-'))
    const filePath = join(directory, 'sales.csv')

    await writeFile(filePath, 'date,sku,qty_sold\n2026-05-16,BK-ORI,10\n', 'utf8')

    await expect(readCsv(filePath)).resolves.toEqual([
      {
        date: '2026-05-16',
        qty_sold: '10',
        sku: 'BK-ORI',
      },
    ])
  })
})
