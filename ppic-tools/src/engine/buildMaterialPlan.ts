import type { PlanningMaterial } from '../contracts'
import type { NormalizedBomRow } from '../normalize/normalizeBom'

/**
 * The only production data that material explosion needs.  Keeping this
 * structural lets the material plan consume both the legacy SKU plan and the
 * final category/batch plan without relying on `Partial<T>`.
 */
export type MaterialProductionPlanLine = {
  sku: string
  recommendedProductionQty: number
  /** Legacy display fields are accepted but never used for BOM explosion. */
  name?: string
  productName?: string
  [key: string]: unknown
}

export type RawMaterialStockLine = {
  materialName: string
  stockQty: number
  unit: string
}

export type BuildMaterialPlanInput = {
  productionPlan: MaterialProductionPlanLine[]
  bomRows: Array<Pick<NormalizedBomRow, 'sku' | 'materialName' | 'qtyPerUnit' | 'unit' | 'yieldFactor'>>
  rawMaterialStock: RawMaterialStockLine[]
}

type MaterialAccumulator = {
  material: string
  unit: string
  requiredQty: number
}

function getRequiredQty(
  recommendedProductionQty: number,
  qtyPerUnit: number,
  yieldFactor: number,
): number {
  return recommendedProductionQty * (qtyPerUnit / yieldFactor)
}

function getStatus(requiredQty: number, stockQty: number): PlanningMaterial['status'] {
  if (stockQty >= requiredQty) {
    return 'enough'
  }

  if (requiredQty === 0) {
    return 'enough'
  }

  const coverageRatio = stockQty / requiredQty
  return coverageRatio >= 0.5 ? 'short' : 'critical'
}

export function buildMaterialPlan({
  productionPlan,
  bomRows,
  rawMaterialStock,
}: BuildMaterialPlanInput): PlanningMaterial[] {
  for (const line of productionPlan) {
    if (!line.sku || !Number.isFinite(line.recommendedProductionQty) || line.recommendedProductionQty < 0) {
      throw new Error(`Invalid recommended production quantity for ${line.sku || 'unknown SKU'}`)
    }
  }

  const productionQtyBySku = new Map(
    productionPlan.map((line) => [line.sku, line.recommendedProductionQty] as const),
  )
  const stockByMaterial = new Map(
    rawMaterialStock.map((line) => [line.materialName, { stockQty: line.stockQty, unit: line.unit }] as const),
  )
  const materials = new Map<string, MaterialAccumulator>()

  for (const row of bomRows) {
    const recommendedProductionQty = productionQtyBySku.get(row.sku) ?? 0

    if (recommendedProductionQty <= 0) {
      continue
    }

    const existing = materials.get(row.materialName) ?? {
      material: row.materialName,
      unit: row.unit,
      requiredQty: 0,
    }

    if (existing.unit !== row.unit) {
      throw new Error(
        `Mixed BOM units for material ${row.materialName}: ${existing.unit} and ${row.unit}`,
      )
    }

    existing.requiredQty += getRequiredQty(
      recommendedProductionQty,
      row.qtyPerUnit,
      row.yieldFactor,
    )

    materials.set(row.materialName, existing)
  }

  return Array.from(materials.values())
    .sort((left, right) => left.material.localeCompare(right.material))
    .map((material) => {
      const stock = stockByMaterial.get(material.material)

      if (stock && stock.unit !== material.unit) {
        throw new Error(
          `Stock unit mismatch for material ${material.material}: BOM uses ${material.unit} but stock uses ${stock.unit}`,
        )
      }

      const stockQty = stock?.stockQty ?? 0
      const gapQty = stockQty - material.requiredQty

      return {
        material: material.material,
        unit: material.unit,
        requiredQty: material.requiredQty,
        stockQty,
        gapQty,
        status: getStatus(material.requiredQty, stockQty),
      }
    })
}
