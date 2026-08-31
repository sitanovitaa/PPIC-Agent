import { describe, expect, it } from 'vitest'

import { normalizeSales } from './normalizeSales'

describe('normalizeSales', () => {
  it('aggregates sales by date and sku', () => {
    const rows = [
      {
        channel: 'offline',
        date: '2026-05-16',
        outlet: 'Pasteur',
        product_name: 'Bolu Kukus Original',
        qty_sold: '10',
        sku: 'BK-ORI',
      },
      {
        channel: 'offline',
        date: '2026-05-16',
        outlet: 'Cihampelas',
        product_name: 'Bolu Kukus Original',
        qty_sold: '5',
        sku: 'BK-ORI',
      },
    ]

    expect(normalizeSales(rows)).toEqual([
      {
        date: '2026-05-16',
        qtySold: 15,
        sku: 'BK-ORI',
      },
    ])
  })

  it('fails fast when a required sales column is missing', () => {
    expect(() =>
      normalizeSales([
        {
          date: '2026-05-16',
          product_name: 'Bolu Kukus Original',
          qty_sold: '10',
          sku: 'BK-ORI',
        },
      ]),
    ).toThrow(/missing required columns/i)
  })

  it('rejects invalid sales dates', () => {
    expect(() =>
      normalizeSales([
        {
          channel: 'offline',
          date: '16-05-2026',
          outlet: 'Pasteur',
          product_name: 'Bolu Kukus Original',
          qty_sold: '10',
          sku: 'BK-ORI',
        },
      ]),
    ).toThrow(/invalid date/i)
  })
})
