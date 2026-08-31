import { describe, expect, it } from 'vitest'

import type { ProductionRule, StoreDemandPlanLine } from '../contracts'
import { buildCategoryProductionPlan } from './buildCategoryProductionPlan'

const demand = (overrides: Partial<StoreDemandPlanLine> = {}): StoreDemandPlanLine => ({
  outlet: 'store-a',
  sku: 'MAXI-ORI',
  productName: 'Maxi Original',
  forecastQty: 10,
  targetQty: 11,
  availableStockQty: 3,
  netRequirementQty: 8,
  sampleCount: 4,
  reason: 'fixture',
  ...overrides,
})

const standardRule: ProductionRule = {
  sku: 'MAXI-ORI', category: 'MAXI', planningMethod: 'standard', bufferPct: 0.1,
}

describe('buildCategoryProductionPlan', () => {
  it('aggregates already-buffered store net requirements for standard production without buffering again', () => {
    const result = buildCategoryProductionPlan({
      storeDemandPlans: [demand(), demand({ outlet: 'store-b', netRequirementQty: 7 })],
      productionRules: [standardRule],
    })

    expect(result).toEqual([expect.objectContaining({
      sku: 'MAXI-ORI', totalNetRequirementQty: 15, recommendedProductionQty: 15,
      expectedOutputQty: 15, surplusQty: 0,
    })])
    expect(result[0]?.reason).toContain('no additional buffer applied')
  })

  it('uses batch yield, minimum bowls, and increment; surplus remains explicit and unallocated', () => {
    const result = buildCategoryProductionPlan({
      storeDemandPlans: [demand({ sku: 'MINI-BF', productName: 'Mini Black Forest', netRequirementQty: 71 })],
      productionRules: [{
        sku: 'MINI-BF', category: 'MINI', planningMethod: 'batch', bufferPct: 0,
        yieldPerBowl: 35, minimumBowls: 2, bowlIncrement: 2,
      }],
    })

    expect(result).toEqual([expect.objectContaining({
      totalNetRequirementQty: 71, recommendedBowls: 4, recommendedProductionQty: 140,
      expectedOutputQty: 140, surplusQty: 69,
    })])
    expect(result[0]?.reason).toContain('requires PPIC allocation review')
  })

  it('defaults an SKU without a rule to unbuffered standard production', () => {
    const result = buildCategoryProductionPlan({
      storeDemandPlans: [demand()], productionRules: [],
    })

    expect(result).toEqual([expect.objectContaining({
      sku: 'MAXI-ORI', category: 'Uncategorized', planningMethod: 'standard',
      recommendedProductionQty: 8, expectedOutputQty: 8, surplusQty: 0,
    })])
  })

  it('rejects ambiguous rules and incomplete batch parameters', () => {

    expect(() => buildCategoryProductionPlan({
      storeDemandPlans: [demand()], productionRules: [standardRule, standardRule],
    })).toThrow('Duplicate production rule')

    expect(() => buildCategoryProductionPlan({
      storeDemandPlans: [demand({ sku: 'MINI-BF' })],
      productionRules: [{ sku: 'MINI-BF', category: 'MINI', planningMethod: 'batch', bufferPct: 0 }],
    })).toThrow('yieldPerBowl')
  })
})
