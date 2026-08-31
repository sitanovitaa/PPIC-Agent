import {
  hasRequiredStoreStockRowColumns,
  type StoreStockLine,
} from '../contracts'

type RawStoreStockRow = Record<string, string>

function parseNonNegativeNumber(value: string, fieldName: string): number {
  const parsedValue = Number(value)

  if (!Number.isFinite(parsedValue) || parsedValue < 0) {
    throw new Error(`Invalid non-negative number for ${fieldName}: ${value}`)
  }

  return parsedValue
}

function parseTimestamp(value: string): string {
  const timestamp = new Date(value)

  if (Number.isNaN(timestamp.getTime())) {
    throw new Error(`Invalid date for last_updated: ${value}`)
  }

  return value
}

function requireValue(row: RawStoreStockRow, fieldName: string): string {
  const value = row[fieldName]?.trim()

  if (!value) {
    throw new Error(`Missing required store stock value: ${fieldName}`)
  }

  return value
}

/**
 * Validates and consolidates store stock by outlet and SKU. Multiple physical
 * stock rows for the same product are summed while retaining the latest source
 * update timestamp, so the planner sees one auditable position per store/SKU.
 */
export function normalizeStoreStock(rows: RawStoreStockRow[]): StoreStockLine[] {
  const stockByStoreSku = new Map<string, StoreStockLine>()

  for (const row of rows) {
    if (!hasRequiredStoreStockRowColumns(row)) {
      throw new Error('Missing required store stock columns')
    }

    const outlet = requireValue(row, 'outlet')
    const sku = requireValue(row, 'sku')
    const productName = requireValue(row, 'product_name')
    const unit = requireValue(row, 'unit')
    const lastUpdated = parseTimestamp(requireValue(row, 'last_updated'))
    const sellableStockQty = parseNonNegativeNumber(
      requireValue(row, 'sellable_stock_qty'),
      'sellable_stock_qty',
    )
    const nearExpiryStockQty = parseNonNegativeNumber(
      requireValue(row, 'near_expiry_stock_qty'),
      'near_expiry_stock_qty',
    )
    const key = `${outlet}::${sku}`
    const existing = stockByStoreSku.get(key)

    if (!existing) {
      stockByStoreSku.set(key, {
        outlet,
        sku,
        productName,
        sellableStockQty,
        nearExpiryStockQty,
        unit,
        lastUpdated,
      })
      continue
    }

    if (existing.unit !== unit) {
      throw new Error(`Conflicting units for store stock ${outlet}/${sku}`)
    }

    if (existing.productName !== productName) {
      throw new Error(`Conflicting product names for store stock ${outlet}/${sku}`)
    }

    existing.sellableStockQty += sellableStockQty
    existing.nearExpiryStockQty += nearExpiryStockQty
    if (new Date(lastUpdated).getTime() > new Date(existing.lastUpdated).getTime()) {
      existing.lastUpdated = lastUpdated
    }
  }

  return [...stockByStoreSku.values()].sort((left, right) => (
    left.outlet.localeCompare(right.outlet) || left.sku.localeCompare(right.sku)
  ))
}
