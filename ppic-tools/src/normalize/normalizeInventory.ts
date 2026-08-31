import {
  requiredFinishedGoodsInventoryRowKeys,
  requiredRawMaterialInventoryRowKeys,
} from '../contracts'

type RawInventoryRow = Record<string, string>

export type NormalizedInventoryRow =
  | {
      productName: string
      sku: string
      stockQty: number
      unit: string
    }
  | {
      lastUpdated: string
      materialName: string
      stockQty: number
      unit: string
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

export function normalizeInventory(rows: RawInventoryRow[]): NormalizedInventoryRow[] {
  return rows.map((row) => {
    const missingFinishedGoodsKeys = getMissingKeys(row, requiredFinishedGoodsInventoryRowKeys)
    const missingRawMaterialKeys = getMissingKeys(row, requiredRawMaterialInventoryRowKeys)

    if (missingFinishedGoodsKeys.length === 0) {
      return {
        productName: row.product_name!,
        sku: row.sku!,
        stockQty: parseNumber(row.stock_qty!, 'stock_qty'),
        unit: row.unit!,
      }
    }

    if (missingRawMaterialKeys.length === 0) {
      return {
        lastUpdated: row.last_updated!,
        materialName: row.material_name!,
        stockQty: parseNumber(row.stock_qty!, 'stock_qty'),
        unit: row.unit!,
      }
    }

    throw new Error(
      `Missing required columns: ${[...new Set([...missingFinishedGoodsKeys, ...missingRawMaterialKeys])].join(', ')}`,
    )
  })
}
