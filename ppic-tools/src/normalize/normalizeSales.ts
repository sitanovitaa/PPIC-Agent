import { requiredSalesRowKeys } from '../contracts'

type RawSalesRow = Record<string, string>

export type NormalizedSalesRow = {
  date: string
  sku: string
  qtySold: number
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

function validateIsoDate(value: string): string {
  const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

  if (!isoDatePattern.test(value)) {
    throw new Error(`Invalid date: ${value}`)
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`)

  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value) {
    throw new Error(`Invalid date: ${value}`)
  }

  return value
}

export function normalizeSales(rows: RawSalesRow[]): NormalizedSalesRow[] {
  const aggregatedRows = new Map<string, NormalizedSalesRow>()

  rows.forEach((row) => {
    const missingKeys = getMissingKeys(row, requiredSalesRowKeys)

    if (missingKeys.length > 0) {
      throw new Error(`Missing required columns: ${missingKeys.join(', ')}`)
    }

    const date = validateIsoDate(row.date!)
    const sku = row.sku!
    const qtySold = parseNumber(row.qty_sold!, 'qty_sold')
    const aggregateKey = `${date}::${sku}`
    const existingRow = aggregatedRows.get(aggregateKey)

    if (existingRow) {
      existingRow.qtySold += qtySold
      return
    }

    aggregatedRows.set(aggregateKey, { date, sku, qtySold })
  })

  return Array.from(aggregatedRows.values()).sort((left, right) => {
    return left.date.localeCompare(right.date) || left.sku.localeCompare(right.sku)
  })
}
