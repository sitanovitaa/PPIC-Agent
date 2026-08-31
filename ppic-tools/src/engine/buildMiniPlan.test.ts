import { describe, expect, it } from 'vitest'

import { buildMiniPlan } from './buildMiniPlan'

describe('buildMiniPlan', () => {
  it('calculates dynamic bowls from net MINI requirement', () => {
    const result = buildMiniPlan([
      {
        sku: 'MINI-BF',
        productName: 'Mini Black Forest',
        demandQty: 150,
        availableStockQty: 20,
        targetEndingStockQty: 10,
      },
    ])

    expect(result[0]).toMatchObject({
      netRequirementQty: 140,
      rawBowls: 2,
      recommendedBowls: 2,
      expectedOutputQty: 140,
    })
  })

  it('supports a configurable minimum and bowl increment', () => {
    const result = buildMiniPlan([
      {
        sku: 'MINI-TALAS',
        productName: 'Mini Talas',
        demandQty: 71,
        availableStockQty: 0,
        minimumBowls: 2,
        bowlIncrement: 2,
      },
    ])

    expect(result[0]?.recommendedBowls).toBe(2)
  })
})
