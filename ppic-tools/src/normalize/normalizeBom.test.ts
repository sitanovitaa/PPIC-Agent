import { describe, expect, it } from 'vitest'

import { normalizeBom } from './normalizeBom'

describe('normalizeBom', () => {
  it('parses bom rows into numeric rows', () => {
    expect(
      normalizeBom([
        {
          material_name: 'Telur',
          product_name: 'Bolu Kukus Original',
          qty_per_unit: '2',
          sku: 'BK-ORI',
          unit: 'butir',
          yield_factor: '1',
        },
      ]),
    ).toEqual([
      {
        materialName: 'Telur',
        productName: 'Bolu Kukus Original',
        qtyPerUnit: 2,
        sku: 'BK-ORI',
        unit: 'butir',
        yieldFactor: 1,
      },
    ])
  })

  it('rejects non-positive usage quantities', () => {
    expect(() =>
      normalizeBom([
        {
          material_name: 'Telur',
          product_name: 'Bolu Kukus Original',
          qty_per_unit: '0',
          sku: 'BK-ORI',
          unit: 'butir',
          yield_factor: '1',
        },
      ]),
    ).toThrow(/qty_per_unit/i)
  })

  it('rejects non-positive yield factors', () => {
    expect(() =>
      normalizeBom([
        {
          material_name: 'Telur',
          product_name: 'Bolu Kukus Original',
          qty_per_unit: '2',
          sku: 'BK-ORI',
          unit: 'butir',
          yield_factor: '0',
        },
      ]),
    ).toThrow(/yield_factor/i)
  })

  it('fails fast when a required bom column is missing', () => {
    expect(() =>
      normalizeBom([
        {
          material_name: 'Telur',
          product_name: 'Bolu Kukus Original',
          qty_per_unit: '2',
          sku: 'BK-ORI',
          unit: 'butir',
        },
      ]),
    ).toThrow(/missing required columns/i)
  })
})
