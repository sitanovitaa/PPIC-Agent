const DEFAULT_OCCURRENCES = 4

export type StoreSalesRow = {
  date: string
  sku: string
  productName: string
  outlet: string
  channel: string
  qtySold: number
}

export type SameWeekdayPlanLine = {
  outlet: string
  sku: string
  productName: string
  weekday: number
  sampleDates: string[]
  sampleCount: number
  averageQty: number
  planQty: number
  reason: string
}

function parseIsoDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`)

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Invalid date: ${value}`)
  }

  return date
}

function average(values: number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length
}

export function normalizeStoreSales(rows: Record<string, string>[]): StoreSalesRow[] {
  const aggregated = new Map<string, StoreSalesRow>()

  for (const row of rows) {
    const required = ['date', 'sku', 'product_name', 'channel', 'outlet', 'qty_sold']
    const missing = required.filter((key) => !row[key])

    if (missing.length > 0) {
      throw new Error(`Missing required sales values: ${missing.join(', ')}`)
    }

    parseIsoDate(row.date!)
    const qtySold = Number(row.qty_sold)

    if (!Number.isFinite(qtySold)) {
      throw new Error(`Invalid number for qty_sold: ${row.qty_sold}`)
    }

    const key = `${row.date}::${row.outlet}::${row.sku}`
    const current = aggregated.get(key)

    if (current) {
      current.qtySold += qtySold
      continue
    }

    aggregated.set(key, {
      date: row.date!,
      sku: row.sku!,
      productName: row.product_name!,
      outlet: row.outlet!,
      channel: row.channel!,
      qtySold,
    })
  }

  return [...aggregated.values()]
}

export function buildSameWeekdayPlan({
  runDate,
  salesHistory,
  occurrences = DEFAULT_OCCURRENCES,
  adjustmentFactor = 1,
}: {
  runDate: string
  salesHistory: StoreSalesRow[]
  occurrences?: number
  adjustmentFactor?: number
}): SameWeekdayPlanLine[] {
  const targetDate = parseIsoDate(runDate)

  if (!Number.isInteger(occurrences) || occurrences < 1) {
    throw new Error('occurrences must be a positive integer')
  }

  if (!Number.isFinite(adjustmentFactor) || adjustmentFactor <= 0) {
    throw new Error('adjustmentFactor must be greater than zero')
  }

  const weekday = targetDate.getUTCDay()
  const groups = new Map<string, StoreSalesRow[]>()

  for (const row of salesHistory) {
    const date = parseIsoDate(row.date)

    if (row.date >= runDate || date.getUTCDay() !== weekday) {
      continue
    }

    const key = `${row.outlet}::${row.sku}`
    const group = groups.get(key) ?? []
    group.push(row)
    groups.set(key, group)
  }

  return [...groups.values()]
    .map((rows) => {
      const samples = [...rows]
        .sort((left, right) => right.date.localeCompare(left.date))
        .slice(0, occurrences)
      const averageQty = average(samples.map((row) => row.qtySold))
      const first = samples[0]!

      return {
        outlet: first.outlet,
        sku: first.sku,
        productName: first.productName,
        weekday,
        sampleDates: samples.map((row) => row.date),
        sampleCount: samples.length,
        averageQty,
        planQty: Math.round(averageQty * adjustmentFactor),
        reason: `average of ${samples.length} previous matching weekday sale${samples.length === 1 ? '' : 's'}`,
      }
    })
    .sort((left, right) => {
      return left.outlet.localeCompare(right.outlet) || left.sku.localeCompare(right.sku)
    })
}
