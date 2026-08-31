import { describe, expect, it } from 'vitest'

import { buildProductionPlan } from './buildProductionPlan'

describe('buildProductionPlan', () => {
  it('subtracts existing stock before recommending production', () => {
    const result = buildProductionPlan({
      forecast: [
        {
          sku: 'BK-ORI',
          name: 'Bolu Kukus Original',
          forecastQty: 420,
          reason: 'baseline',
        },
      ],
      finishedGoodsStock: [{ sku: 'BK-ORI', stockQty: 35 }],
      bufferPct: 0.07,
    })

    expect(result).toEqual([
      {
        sku: 'BK-ORI',
        name: 'Bolu Kukus Original',
        forecastQty: 420,
        bufferPct: 0.07,
        targetQty: 450,
        existingStockQty: 35,
        recommendedProductionQty: 415,
        reason: 'Forecast 420 with 7% buffer gives target 450; existing stock 35 leaves recommended production 415.',
      },
    ])
  })

  it('rounds target quantity up before subtracting stock', () => {
    const result = buildProductionPlan({
      forecast: [{ sku: 'BK-CKL', name: 'Bolu Kukus Coklat', forecastQty: 101, reason: 'baseline' }],
      finishedGoodsStock: [{ sku: 'BK-CKL', stockQty: 0 }],
      bufferPct: 0.05,
    })

    expect(result[0]).toMatchObject({
      targetQty: 107,
      recommendedProductionQty: 107,
    })
  })

  it('never recommends negative production', () => {
    const result = buildProductionPlan({
      forecast: [{ sku: 'BKP-KEJU', name: 'Bakpia Kukus Keju', forecastQty: 80, reason: 'baseline' }],
      finishedGoodsStock: [{ sku: 'BKP-KEJU', stockQty: 100 }],
      bufferPct: 0.1,
    })

    expect(result[0]).toMatchObject({
      targetQty: 88,
      existingStockQty: 100,
      recommendedProductionQty: 0,
    })
  })
})
