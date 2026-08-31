import type { ProductionRule, StoreDemandPlanLine } from '../contracts'
import { buildMiniPlan } from './buildMiniPlan'

export type CategoryProductionPlanLine = {
  sku: string
  productName: string
  category: string
  planningMethod: ProductionRule['planningMethod']
  totalNetRequirementQty: number
  recommendedProductionQty: number
  expectedOutputQty: number
  surplusQty: number
  recommendedBowls?: number
  reason: string
}

export type CategoryProductionPlanInput = {
  storeDemandPlans: StoreDemandPlanLine[]
  productionRules: ProductionRule[]
}

function requirePositiveNumber(value: number | undefined, fieldName: string, sku: string): number {
  if (!Number.isFinite(value) || value === undefined || value <= 0) {
    throw new Error(`Batch rule for ${sku} requires a positive ${fieldName}`)
  }

  return value
}

/**
 * Validates rules at the engine boundary and makes lookup deterministic.
 */
function rulesBySku(rules: ProductionRule[]): Map<string, ProductionRule> {
  const result = new Map<string, ProductionRule>()

  for (const rule of rules) {
    if (!rule.sku || !rule.category) {
      throw new Error('Production rules require sku and category')
    }
    if (result.has(rule.sku)) {
      throw new Error(`Duplicate production rule for ${rule.sku}`)
    }
    if (rule.planningMethod !== 'standard' && rule.planningMethod !== 'batch') {
      throw new Error(`Invalid planning method for ${rule.sku}`)
    }
    result.set(rule.sku, rule)
  }

  return result
}

function defaultStandardRule(sku: string): ProductionRule {
  return {
    sku,
    category: 'Uncategorized',
    planningMethod: 'standard',
    // Store demand is already buffered, so this value is descriptive only.
    bufferPct: 0,
  }
}

function demandBySku(lines: StoreDemandPlanLine[]): Map<string, StoreDemandPlanLine[]> {
  const result = new Map<string, StoreDemandPlanLine[]>()

  for (const line of lines) {
    if (!Number.isFinite(line.netRequirementQty) || line.netRequirementQty < 0) {
      throw new Error(`Invalid net requirement for ${line.outlet}/${line.sku}`)
    }
    const existing = result.get(line.sku) ?? []
    existing.push(line)
    result.set(line.sku, existing)
  }

  return result
}

/**
 * Converts already-buffered store net requirements into a production draft.
 * Buffer is deliberately not applied again: it has already been included in
 * StoreDemandPlanLine.targetQty. Batch surplus is reported for PPIC review,
 * not automatically allocated to a store.
 */
export function buildCategoryProductionPlan({
  storeDemandPlans,
  productionRules,
}: CategoryProductionPlanInput): CategoryProductionPlanLine[] {
  const ruleBySku = rulesBySku(productionRules)

  return [...demandBySku(storeDemandPlans).entries()]
    .map(([sku, lines]) => {
      const rule = ruleBySku.get(sku) ?? defaultStandardRule(sku)

      const productName = lines[0]!.productName
      if (lines.some((line) => line.productName !== productName)) {
        throw new Error(`Conflicting product names for ${sku}`)
      }
      const totalNetRequirementQty = lines.reduce(
        (total, line) => total + line.netRequirementQty,
        0,
      )

      if (rule.planningMethod === 'standard') {
        return {
          sku,
          productName,
          category: rule.category,
          planningMethod: rule.planningMethod,
          totalNetRequirementQty,
          recommendedProductionQty: totalNetRequirementQty,
          expectedOutputQty: totalNetRequirementQty,
          surplusQty: 0,
          reason: `Aggregated ${totalNetRequirementQty} net required unit(s) across ${lines.length} store(s); no additional buffer applied.`,
        }
      }

      const yieldPerBowl = requirePositiveNumber(rule.yieldPerBowl, 'yieldPerBowl', sku)
      const minimumBowls = rule.minimumBowls ?? 0
      if (!Number.isFinite(minimumBowls) || minimumBowls < 0) {
        throw new Error(`Batch rule for ${sku} requires a non-negative minimumBowls`)
      }
      const bowlIncrement = requirePositiveNumber(rule.bowlIncrement, 'bowlIncrement', sku)
      const miniPlan = buildMiniPlan([{
        sku,
        productName,
        demandQty: totalNetRequirementQty,
        availableStockQty: 0,
        yieldPerBowl,
        minimumBowls,
        bowlIncrement,
      }])[0]!
      const surplusQty = miniPlan.expectedOutputQty - totalNetRequirementQty

      return {
        sku,
        productName,
        category: rule.category,
        planningMethod: rule.planningMethod,
        totalNetRequirementQty,
        recommendedProductionQty: miniPlan.expectedOutputQty,
        expectedOutputQty: miniPlan.expectedOutputQty,
        surplusQty,
        recommendedBowls: miniPlan.recommendedBowls,
        reason: `Aggregated ${totalNetRequirementQty} net required unit(s) across ${lines.length} store(s); ${miniPlan.reason}. Surplus ${surplusQty} unit(s) requires PPIC allocation review.`,
      }
    })
    .sort((left, right) => left.sku.localeCompare(right.sku))
}
