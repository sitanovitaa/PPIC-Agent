import { describe, expect, it } from 'vitest'

import { buildAlerts } from './buildAlerts'

describe('buildAlerts', () => {
  it('emits a material shortage alert from the material plan', () => {
    const alerts = buildAlerts({
      materials: [
        {
          material: 'Telur',
          unit: 'butir',
          requiredQty: 200,
          stockQty: 150,
          gapQty: -50,
          status: 'short',
        },
      ],
      productionPlan: [],
      forecast: [],
    })

    expect(alerts).toContainEqual({
      severity: 'medium',
      type: 'material_shortage',
      subject: 'Telur',
      message: 'Stock 150 butir is short by 50 butir versus required 200 butir.',
      action: 'Prepare raw material purchase or reduce production that consumes this material.',
    })
  })

  it('emits zero-production, forecast spike, and overproduction alerts with deterministic thresholds', () => {
    const alerts = buildAlerts({
      materials: [],
      productionPlan: [
        {
          sku: 'BK-FAST',
          name: 'Bolu Kukus Fast',
          forecastQty: 40,
          bufferPct: 0.05,
          targetQty: 42,
          existingStockQty: 150,
          recommendedProductionQty: 0,
          reason: 'baseline',
        },
      ],
      forecast: [
        {
          sku: 'BK-FAST',
          name: 'Bolu Kukus Fast',
          baselineQty: 20,
          adjustmentFactor: 2,
          forecastQty: 40,
          reason: 'promo uplift',
        },
      ],
      fastMovingSkus: ['BK-FAST'],
      forecastSpikeThresholdPct: 0.5,
      overproductionStockMultiplier: 2,
    })

    expect(alerts).toContainEqual({
      severity: 'medium',
      type: 'zero_production_fast_moving',
      subject: 'BK-FAST',
      message: 'Fast-moving SKU BK-FAST has zero recommended production while forecast is 40.',
      action: 'Review finished goods stock freshness and confirm the no-production decision.',
    })

    expect(alerts).toContainEqual({
      severity: 'medium',
      type: 'forecast_spike',
      subject: 'BK-FAST',
      message: 'Forecast 40 is 100% above baseline 20 for BK-FAST.',
      action: 'Validate the demand driver and confirm labor plus raw material readiness.',
    })

    expect(alerts).toContainEqual({
      severity: 'low',
      type: 'overproduction_risk',
      subject: 'BK-FAST',
      message: 'Finished goods stock 150 is more than 2x forecast 40 for BK-FAST.',
      action: 'Slow production, push sell-through, or rebalance inventory across outlets.',
    })
  })

  it('emits zero-production alert for a fast-moving SKU even when forecast is zero', () => {
    const alerts = buildAlerts({
      materials: [],
      productionPlan: [
        {
          sku: 'BK-ZERO',
          forecastQty: 0,
          existingStockQty: 10,
          recommendedProductionQty: 0,
        },
      ],
      forecast: [],
      fastMovingSkus: ['BK-ZERO'],
    })

    expect(alerts).toContainEqual({
      severity: 'medium',
      type: 'zero_production_fast_moving',
      subject: 'BK-ZERO',
      message: 'Fast-moving SKU BK-ZERO has zero recommended production while forecast is 0.',
      action: 'Review finished goods stock freshness and confirm the no-production decision.',
    })
  })

  it('alerts PPIC when a category batch leaves production surplus unallocated', () => {
    const alerts = buildAlerts({
      materials: [],
      productionPlan: [],
      forecast: [],
      categoryProductionPlan: [{
        sku: 'MINI-BF', productName: 'Mini Black Forest', category: 'MINI', planningMethod: 'batch',
        totalNetRequirementQty: 71, recommendedProductionQty: 140, expectedOutputQty: 140,
        surplusQty: 69, recommendedBowls: 4, reason: 'fixture',
      }],
    })

    expect(alerts).toContainEqual({
      severity: 'medium',
      type: 'batch_production_surplus',
      subject: 'MINI-BF',
      message: 'Batch plan produces 140 unit(s) for net requirement 71, leaving 69 unallocated surplus unit(s).',
      action: 'PPIC must approve a store allocation, holding-stock plan, or lower batch size before release.',
    })
  })
})
