import { describe, expect, it } from 'vitest'

import { buildSameWeekdayPlan, normalizeStoreSales } from './buildSameWeekdayPlan'

describe('buildSameWeekdayPlan', () => {
  it('uses the last four matching weekdays per outlet and SKU', () => {
    const result = buildSameWeekdayPlan({
      runDate: '2026-06-12',
      salesHistory: normalizeStoreSales([
        { date: '2026-06-05', sku: 'MINI-BF', product_name: 'Mini Black Forest', channel: 'store', outlet: 'A', qty_sold: '70' },
        { date: '2026-05-29', sku: 'MINI-BF', product_name: 'Mini Black Forest', channel: 'store', outlet: 'A', qty_sold: '80' },
        { date: '2026-05-22', sku: 'MINI-BF', product_name: 'Mini Black Forest', channel: 'store', outlet: 'A', qty_sold: '90' },
        { date: '2026-05-15', sku: 'MINI-BF', product_name: 'Mini Black Forest', channel: 'store', outlet: 'A', qty_sold: '100' },
        { date: '2026-05-08', sku: 'MINI-BF', product_name: 'Mini Black Forest', channel: 'store', outlet: 'A', qty_sold: '1000' },
        { date: '2026-06-04', sku: 'MINI-BF', product_name: 'Mini Black Forest', channel: 'store', outlet: 'A', qty_sold: '500' },
      ]),
    })

    expect(result).toEqual([
      expect.objectContaining({
        outlet: 'A',
        sku: 'MINI-BF',
        sampleDates: ['2026-06-05', '2026-05-29', '2026-05-22', '2026-05-15'],
        sampleCount: 4,
        averageQty: 85,
        planQty: 85,
      }),
    ])
  })

  it('aggregates channels before calculating the daily average', () => {
    const result = buildSameWeekdayPlan({
      runDate: '2026-06-12',
      salesHistory: normalizeStoreSales([
        { date: '2026-06-05', sku: 'MAXI-BF', product_name: 'Maxi Black Forest', channel: 'store', outlet: 'A', qty_sold: '30' },
        { date: '2026-06-05', sku: 'MAXI-BF', product_name: 'Maxi Black Forest', channel: 'online', outlet: 'A', qty_sold: '20' },
      ]),
    })

    expect(result[0]).toMatchObject({ averageQty: 50, planQty: 50 })
  })
})
