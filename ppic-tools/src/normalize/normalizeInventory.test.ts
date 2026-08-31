import { describe, expect, it } from 'vitest'

import { normalizeInventory } from './normalizeInventory'

describe('normalizeInventory', () => {
  it('parses finished goods stock rows into numeric rows', () => {
    expect(
      normalizeInventory([
        {
          product_name: 'Bolu Kukus Original',
          sku: 'BK-ORI',
          stock_qty: '24',
          unit: 'pcs',
        },
      ]),
    ).toEqual([
      {
        productName: 'Bolu Kukus Original',
        sku: 'BK-ORI',
        stockQty: 24,
        unit: 'pcs',
      },
    ])
  })

  it('parses raw material stock rows into numeric rows', () => {
    expect(
      normalizeInventory([
        {
          last_updated: '2026-05-16',
          material_name: 'Telur',
          stock_qty: '120',
          unit: 'butir',
        },
      ]),
    ).toEqual([
      {
        lastUpdated: '2026-05-16',
        materialName: 'Telur',
        stockQty: 120,
        unit: 'butir',
      },
    ])
  })

  it('fails fast when inventory columns are incomplete', () => {
    expect(() =>
      normalizeInventory([
        {
          sku: 'BK-ORI',
          stock_qty: '24',
          unit: 'pcs',
        },
      ]),
    ).toThrow(/missing required columns/i)
  })
})
