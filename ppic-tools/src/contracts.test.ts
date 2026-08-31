import { describe, expect, it } from 'vitest'
import {
  hasRequiredBomRowColumns,
  hasRequiredProductionRuleRowColumns,
  hasRequiredSalesRowColumns,
  hasRequiredStoreStockRowColumns,
  planningResultSchema,
} from './contracts'

describe('planning result contract', () => {
  it('exposes a schema object', () => {
    expect(planningResultSchema).toBeDefined()
  })

  it('defines required planning sections', () => {
    expect(planningResultSchema.required).toEqual([
      'runDate',
      'horizon',
      'products',
      'materials',
      'alerts',
      'assumptions',
    ])
  })

  it('accepts a sample sales row with the required raw columns', () => {
    expect(
      hasRequiredSalesRowColumns({
        date: '2026-05-17',
        sku: 'SKU-001',
        product_name: 'Bolu Kukus Original',
        channel: 'store',
        outlet: 'Pasteur',
        qty_sold: 12,
      }),
    ).toBe(true)
  })

  it('rejects a bom row when a required raw column is missing', () => {
    expect(
      hasRequiredBomRowColumns({
        sku: 'SKU-001',
        product_name: 'Bolu Kukus Original',
        material_name: 'Telur',
        qty_per_unit: 2,
        unit: 'butir',
      }),
    ).toBe(false)
  })

  it('accepts store stock with separately tracked available and near-expiry quantities', () => {
    expect(
      hasRequiredStoreStockRowColumns({
        outlet: 'store-jakarta-01',
        sku: 'MINI-BF',
        product_name: 'Mini Black Forest',
        sellable_stock_qty: 12,
        near_expiry_stock_qty: 3,
        unit: 'pcs',
        last_updated: '2026-06-09T06:00:00+07:00',
      }),
    ).toBe(true)
  })

  it('requires the core production rule columns while allowing batch settings to be optional', () => {
    expect(
      hasRequiredProductionRuleRowColumns({
        sku: 'MINI-BF',
        product_name: 'Mini Black Forest',
        category: 'Klasik MINI',
        planning_method: 'batch',
      }),
    ).toBe(true)
    expect(
      hasRequiredProductionRuleRowColumns({
        sku: 'MINI-BF',
        product_name: 'Mini Black Forest',
        category: 'Klasik MINI',
        planning_method: 'batch',
      }),
    ).toBe(true)
    expect(
      hasRequiredProductionRuleRowColumns({
        sku: 'MINI-BF',
        category: 'Klasik MINI',
        planning_method: 'batch',
      }),
    ).toBe(false)
  })
})
