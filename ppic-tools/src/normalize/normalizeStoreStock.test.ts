import { describe, expect, it } from 'vitest'

import { normalizeStoreStock } from './normalizeStoreStock'

describe('normalizeStoreStock', () => {
  it('parses numeric stock fields and retains stock classification', () => {
    expect(normalizeStoreStock([
      {
        outlet: 'store-a',
        sku: 'MINI-BF',
        product_name: 'Mini Black Forest',
        sellable_stock_qty: '12',
        near_expiry_stock_qty: '3',
        unit: 'pcs',
        last_updated: '2026-06-09T06:00:00+07:00',
      },
    ])).toEqual([
      {
        outlet: 'store-a',
        sku: 'MINI-BF',
        productName: 'Mini Black Forest',
        sellableStockQty: 12,
        nearExpiryStockQty: 3,
        unit: 'pcs',
        lastUpdated: '2026-06-09T06:00:00+07:00',
      },
    ])
  })

  it('consolidates stock rows for the same outlet and SKU', () => {
    const result = normalizeStoreStock([
      {
        outlet: 'store-a', sku: 'MINI-BF', product_name: 'Mini Black Forest',
        sellable_stock_qty: '12', near_expiry_stock_qty: '3', unit: 'pcs',
        last_updated: '2026-06-09T06:00:00+07:00',
      },
      {
        outlet: 'store-a', sku: 'MINI-BF', product_name: 'Mini Black Forest',
        sellable_stock_qty: '8', near_expiry_stock_qty: '1', unit: 'pcs',
        last_updated: '2026-06-09T07:00:00+07:00',
      },
    ])

    expect(result[0]).toMatchObject({ sellableStockQty: 20, nearExpiryStockQty: 4, lastUpdated: '2026-06-09T07:00:00+07:00' })
  })

  it('rejects missing, negative, and invalid stock data', () => {
    expect(() => normalizeStoreStock([{ outlet: 'store-a' }])).toThrow(/columns/i)
    expect(() => normalizeStoreStock([{
      outlet: 'store-a', sku: 'MINI-BF', product_name: 'Mini Black Forest',
      sellable_stock_qty: '-1', near_expiry_stock_qty: '0', unit: 'pcs', last_updated: '2026-06-09',
    }])).toThrow(/non-negative/i)
    expect(() => normalizeStoreStock([{
      outlet: 'store-a', sku: 'MINI-BF', product_name: 'Mini Black Forest',
      sellable_stock_qty: '1', near_expiry_stock_qty: '0', unit: 'pcs', last_updated: 'not-a-date',
    }])).toThrow(/last_updated/i)
  })
})
