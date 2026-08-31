import {
  hasRequiredProductionRuleRowColumns,
  type ProductionRule,
} from '../contracts'

type RawProductionRuleRow = Record<string, string>

function required(row: RawProductionRuleRow, key: string): string {
  const value = row[key]?.trim()
  if (!value) throw new Error(`Missing required production rule value: ${key}`)
  return value
}

function optionalNonNegativeNumber(row: RawProductionRuleRow, key: string): number | undefined {
  const value = row[key]?.trim()
  if (!value) return undefined
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Invalid non-negative number for ${key}: ${value}`)
  }
  return parsed
}

function optionalPositiveNumber(row: RawProductionRuleRow, key: string): number | undefined {
  const value = row[key]?.trim()
  if (!value) return undefined
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid positive number for ${key}: ${value}`)
  }
  return parsed
}

/** Validates production master data. Product names are intentionally ignored: the
 * BOM and sales data remain the sources of product naming, while this file only
 * controls planning behaviour. */
export function normalizeProductionRules(rows: RawProductionRuleRow[]): ProductionRule[] {
  const rules = new Map<string, ProductionRule>()

  for (const row of rows) {
    if (!hasRequiredProductionRuleRowColumns(row)) {
      throw new Error('Missing required production rule columns')
    }
    const sku = required(row, 'sku')
    if (rules.has(sku)) throw new Error(`Duplicate production rule for ${sku}`)
    const planningMethod = required(row, 'planning_method')
    if (planningMethod !== 'standard' && planningMethod !== 'batch') {
      throw new Error(`Invalid planning_method for ${sku}: ${planningMethod}`)
    }
    const bufferPct = optionalNonNegativeNumber(row, 'buffer_pct') ?? 0.07
    const rule: ProductionRule = {
      sku,
      category: required(row, 'category'),
      planningMethod,
      bufferPct,
      priority: optionalNonNegativeNumber(row, 'priority'),
    }
    if (planningMethod === 'batch') {
      rule.yieldPerBowl = optionalPositiveNumber(row, 'yield_per_bowl')
      rule.minimumBowls = optionalNonNegativeNumber(row, 'minimum_bowls')
      rule.bowlIncrement = optionalPositiveNumber(row, 'bowl_increment')
    }
    rules.set(sku, rule)
  }

  return [...rules.values()].sort((left, right) => left.sku.localeCompare(right.sku))
}
