import { describe, expect, it } from 'vitest'

import { buildStoreAllocationPlan } from './buildStoreAllocationPlan'

const demand = {
  outlet: 'store-a', sku: 'MINI-BF', productName: 'Mini Black Forest', weekday: 5,
  sampleDates: ['2026-06-05'], sampleCount: 4, averageQty: 10, planQty: 10,
  reason: 'average of 4 previous matching weekday sales',
}

describe('buildStoreAllocationPlan', () => {
  it('calculates non-negative store requirement from buffered forecast and sellable stock', () => {
    const result = buildStoreAllocationPlan({
      sameWeekdayDemand: [demand],
      storeStock: [{
        outlet: 'store-a', sku: 'MINI-BF', productName: 'Mini Black Forest', sellableStockQty: 3,
        nearExpiryStockQty: 2, unit: 'pcs', lastUpdated: '2026-06-09T06:00:00+07:00',
      }],
      bufferPct: 0.1,
    })

    expect(result.demandPlans).toEqual([expect.objectContaining({
      forecastQty: 10, targetQty: 11, availableStockQty: 3, netRequirementQty: 8,
    })])
    expect(result.demandPlans[0]?.reason).toContain('Near-expiry stock 2 is excluded')
    expect(result.alerts).toEqual([expect.objectContaining({ type: 'near_expiry_store_stock' })])
  })

  it('does not create a negative requirement when sellable stock exceeds the target', () => {
    const result = buildStoreAllocationPlan({
      sameWeekdayDemand: [demand],
      storeStock: [{
        outlet: 'store-a', sku: 'MINI-BF', productName: 'Mini Black Forest', sellableStockQty: 20,
        nearExpiryStockQty: 0, unit: 'pcs', lastUpdated: '2026-06-09T06:00:00+07:00',
      }],
      bufferPct: 0,
    })

    expect(result.demandPlans[0]).toMatchObject({ targetQty: 10, netRequirementQty: 0 })
  })

  it('alerts for insufficient history and missing stock without blocking the draft', () => {
    const result = buildStoreAllocationPlan({
      sameWeekdayDemand: [{ ...demand, sampleCount: 2, planQty: 9 }],
      storeStock: [],
      bufferPct: 0.05,
    })

    expect(result.demandPlans[0]).toMatchObject({ targetQty: 10, availableStockQty: 0, netRequirementQty: 10 })
    expect(result.alerts.map((alert) => alert.type)).toEqual([
      'low_forecast_sample',
      'missing_store_stock',
    ])
  })

  it('requires normalized unique stock and valid planning parameters', () => {
    expect(() => buildStoreAllocationPlan({
      sameWeekdayDemand: [demand],
      storeStock: [
        { outlet: 'store-a', sku: 'MINI-BF', productName: 'Mini Black Forest', sellableStockQty: 1, nearExpiryStockQty: 0, unit: 'pcs', lastUpdated: '2026-06-09' },
        { outlet: 'store-a', sku: 'MINI-BF', productName: 'Mini Black Forest', sellableStockQty: 1, nearExpiryStockQty: 0, unit: 'pcs', lastUpdated: '2026-06-09' },
      ],
      bufferPct: 0,
    })).toThrow(/duplicate/i)
    expect(() => buildStoreAllocationPlan({ sameWeekdayDemand: [demand], storeStock: [], bufferPct: -0.1 })).toThrow(/bufferPct/i)
  })
})
