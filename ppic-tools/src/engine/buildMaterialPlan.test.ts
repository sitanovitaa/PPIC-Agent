import { describe, expect, it } from 'vitest'

import { buildMaterialPlan } from './buildMaterialPlan'

describe('buildMaterialPlan', () => {
  it('flags shortage when material stock is below requirement', () => {
    const materials = buildMaterialPlan({
      productionPlan: [
        {
          sku: 'BK-ORI',
          name: 'Bolu Kukus Original',
          forecastQty: 100,
          bufferPct: 0.05,
          targetQty: 105,
          existingStockQty: 0,
          recommendedProductionQty: 100,
          reason: 'baseline',
        },
      ],
      bomRows: [{ sku: 'BK-ORI', materialName: 'Telur', qtyPerUnit: 2, unit: 'butir', yieldFactor: 1 }],
      rawMaterialStock: [{ materialName: 'Telur', stockQty: 150, unit: 'butir' }],
    })

    expect(materials[0]).toEqual({
      material: 'Telur',
      unit: 'butir',
      requiredQty: 200,
      stockQty: 150,
      gapQty: -50,
      status: 'short',
    })
  })

  it('aggregates material demand across SKUs and marks critical shortages below half coverage', () => {
    const materials = buildMaterialPlan({
      productionPlan: [
        {
          sku: 'BK-ORI',
          name: 'Bolu Kukus Original',
          forecastQty: 100,
          bufferPct: 0.05,
          targetQty: 105,
          existingStockQty: 0,
          recommendedProductionQty: 100,
          reason: 'baseline',
        },
        {
          sku: 'BK-CKL',
          name: 'Bolu Kukus Coklat',
          forecastQty: 40,
          bufferPct: 0.05,
          targetQty: 42,
          existingStockQty: 0,
          recommendedProductionQty: 40,
          reason: 'baseline',
        },
      ],
      bomRows: [
        { sku: 'BK-ORI', materialName: 'Tepung', qtyPerUnit: 1, unit: 'kg', yieldFactor: 1 },
        { sku: 'BK-CKL', materialName: 'Tepung', qtyPerUnit: 1.5, unit: 'kg', yieldFactor: 1 },
      ],
      rawMaterialStock: [{ materialName: 'Tepung', stockQty: 40, unit: 'kg' }],
    })

    expect(materials).toEqual([
      {
        material: 'Tepung',
        unit: 'kg',
        requiredQty: 160,
        stockQty: 40,
        gapQty: -120,
        status: 'critical',
      },
    ])
  })

  it('applies yield factor in the required quantity formula', () => {
    const materials = buildMaterialPlan({
      productionPlan: [
        {
          sku: 'BK-ORI',
          name: 'Bolu Kukus Original',
          forecastQty: 60,
          bufferPct: 0.05,
          targetQty: 63,
          existingStockQty: 0,
          recommendedProductionQty: 60,
          reason: 'baseline',
        },
      ],
      bomRows: [{ sku: 'BK-ORI', materialName: 'Coklat', qtyPerUnit: 2, unit: 'kg', yieldFactor: 0.8 }],
      rawMaterialStock: [{ materialName: 'Coklat', stockQty: 140, unit: 'kg' }],
    })

    expect(materials[0]).toEqual({
      material: 'Coklat',
      unit: 'kg',
      requiredQty: 150,
      stockQty: 140,
      gapQty: -10,
      status: 'short',
    })
  })

  it('uses final category batch output when exploding material requirements', () => {
    const materials = buildMaterialPlan({
      productionPlan: [{
        sku: 'MINI-BF',
        productName: 'Mini Black Forest',
        category: 'MINI',
        planningMethod: 'batch',
        totalNetRequirementQty: 71,
        recommendedProductionQty: 140,
        expectedOutputQty: 140,
        surplusQty: 69,
        recommendedBowls: 4,
        reason: 'fixture',
      }],
      bomRows: [{ sku: 'MINI-BF', materialName: 'Tepung', qtyPerUnit: 0.1, unit: 'kg', yieldFactor: 1 }],
      rawMaterialStock: [{ materialName: 'Tepung', stockQty: 20, unit: 'kg' }],
    })

    expect(materials).toEqual([expect.objectContaining({ material: 'Tepung', requiredQty: 14 })])
  })

  it('rejects invalid final production quantities before material calculation', () => {
    expect(() => buildMaterialPlan({
      productionPlan: [{ sku: 'MINI-BF', recommendedProductionQty: -1 }],
      bomRows: [],
      rawMaterialStock: [],
    })).toThrow('Invalid recommended production quantity')
  })

  it('rejects unit mismatches between BOM and stock', () => {
    expect(() =>
      buildMaterialPlan({
        productionPlan: [
          {
            sku: 'BK-ORI',
            name: 'Bolu Kukus Original',
            forecastQty: 10,
            bufferPct: 0.05,
            targetQty: 11,
            existingStockQty: 0,
            recommendedProductionQty: 10,
            reason: 'baseline',
          },
        ],
        bomRows: [{ sku: 'BK-ORI', materialName: 'Gula', qtyPerUnit: 1, unit: 'kg', yieldFactor: 1 }],
        rawMaterialStock: [{ materialName: 'Gula', stockQty: 20, unit: 'gram' }],
      }),
    ).toThrow('Stock unit mismatch for material Gula: BOM uses kg but stock uses gram')
  })

  it('rejects mixed BOM units for the same material', () => {
    expect(() =>
      buildMaterialPlan({
        productionPlan: [
          {
            sku: 'BK-ORI',
            name: 'Bolu Kukus Original',
            forecastQty: 20,
            bufferPct: 0.05,
            targetQty: 21,
            existingStockQty: 0,
            recommendedProductionQty: 20,
            reason: 'baseline',
          },
          {
            sku: 'BK-CKL',
            name: 'Bolu Kukus Coklat',
            forecastQty: 10,
            bufferPct: 0.05,
            targetQty: 11,
            existingStockQty: 0,
            recommendedProductionQty: 10,
            reason: 'baseline',
          },
        ],
        bomRows: [
          { sku: 'BK-ORI', materialName: 'Mentega', qtyPerUnit: 1, unit: 'kg', yieldFactor: 1 },
          { sku: 'BK-CKL', materialName: 'Mentega', qtyPerUnit: 500, unit: 'gram', yieldFactor: 1 },
        ],
        rawMaterialStock: [{ materialName: 'Mentega', stockQty: 100, unit: 'kg' }],
      }),
    ).toThrow('Mixed BOM units for material Mentega: kg and gram')
  })
})
