import { requiredBomRowKeys } from '../contracts'

type RawBomRow = Record<string, string>

export type NormalizedBomRow = {
  materialName: string
  productName: string
  qtyPerUnit: number
  sku: string
  unit: string
  yieldFactor: number
}

function getMissingKeys(row: Record<string, unknown>, requiredKeys: readonly string[]): string[] {
  return requiredKeys.filter((key) => !Object.prototype.hasOwnProperty.call(row, key))
}

function parseNumber(value: string, fieldName: string): number {
  const parsedValue = Number(value)

  if (!Number.isFinite(parsedValue)) {
    throw new Error(`Invalid number for ${fieldName}: ${value}`)
  }

  return parsedValue
}

export function normalizeBom(rows: RawBomRow[]): NormalizedBomRow[] {
  return rows.map((row) => {
    const missingKeys = getMissingKeys(row, requiredBomRowKeys)

    if (missingKeys.length > 0) {
      throw new Error(`Missing required columns: ${missingKeys.join(', ')}`)
    }

    const qtyPerUnit = parseNumber(row.qty_per_unit!, 'qty_per_unit')

    if (qtyPerUnit <= 0) {
      throw new Error(`qty_per_unit must be positive: ${row.qty_per_unit}`)
    }

    const yieldFactor = parseNumber(row.yield_factor!, 'yield_factor')

    if (yieldFactor <= 0) {
      throw new Error(`yield_factor must be positive: ${row.yield_factor}`)
    }

    return {
        materialName: row.material_name!,
        productName: row.product_name!,
        qtyPerUnit,
        sku: row.sku!,
        unit: row.unit!,
        yieldFactor,
      }
  })
}
