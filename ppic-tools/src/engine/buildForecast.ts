import type { NormalizedSalesRow } from '../normalize/normalizeSales'

const DEFAULT_ADJUSTMENT_FACTOR = 1
const DEFAULT_LOOKBACK_DAYS = 14

export type ForecastCalendarEvent = {
  date: string
  demandFactor: number
  eventType: string
}

export type ForecastInput = {
  runDate: string
  salesHistory: Array<NormalizedSalesRow & { name?: string }>
  calendarEvents?: ForecastCalendarEvent[]
  productNamesBySku?: Record<string, string>
  lookbackDays?: number
  defaultAdjustmentFactor?: number
  defaultAdjustmentReason?: string
}

export type ForecastLine = {
  sku: string
  name: string
  baselineQty: number
  adjustmentFactor: number
  forecastQty: number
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
  if (values.length === 0) {
    return 0
  }

  const total = values.reduce((sum, value) => sum + value, 0)
  return total / values.length
}

function buildReason(
  sampleCount: number,
  adjustmentFactor: number,
  adjustmentEvents: ForecastCalendarEvent[],
  defaultAdjustmentReason?: string,
): string {
  const baselineReason =
    sampleCount >= DEFAULT_LOOKBACK_DAYS
      ? `baseline from last ${DEFAULT_LOOKBACK_DAYS} selling days`
      : `baseline from ${sampleCount} available selling day${sampleCount === 1 ? '' : 's'}`

  if (adjustmentEvents.length > 0) {
    return `${baselineReason}; adjusted by ${adjustmentEvents.map((event) => event.eventType).join(', ')}`
  }

  if (adjustmentFactor !== DEFAULT_ADJUSTMENT_FACTOR && defaultAdjustmentReason) {
    return `${baselineReason}; adjusted by ${defaultAdjustmentReason}`
  }

  if (adjustmentFactor === DEFAULT_ADJUSTMENT_FACTOR) {
    return baselineReason
  }

  return `${baselineReason}; adjusted by manual default factor`
}

export function buildForecast({
  runDate,
  salesHistory,
  calendarEvents = [],
  productNamesBySku = {},
  lookbackDays = DEFAULT_LOOKBACK_DAYS,
  defaultAdjustmentFactor = DEFAULT_ADJUSTMENT_FACTOR,
  defaultAdjustmentReason,
}: ForecastInput): ForecastLine[] {
  parseIsoDate(runDate)

  const skuGroups = new Map<string, Array<NormalizedSalesRow & { name?: string }>>()

  for (const row of salesHistory) {
    if (row.date >= runDate) {
      continue
    }

    const existingRows = skuGroups.get(row.sku) ?? []
    existingRows.push(row)
    skuGroups.set(row.sku, existingRows)
  }

  const adjustmentEvents = calendarEvents.filter((event) => event.date === runDate)
  const adjustmentFactor = adjustmentEvents.length > 0
    ? adjustmentEvents.reduce((factor, event) => {
        return factor * event.demandFactor
      }, DEFAULT_ADJUSTMENT_FACTOR)
    : defaultAdjustmentFactor

  return Array.from(skuGroups.entries())
    .sort(([leftSku], [rightSku]) => leftSku.localeCompare(rightSku))
    .map(([sku, rows]) => {
      const sortedRows = [...rows].sort((left, right) => right.date.localeCompare(left.date))
      const comparableRows = sortedRows.slice(0, lookbackDays)
      const baselineRows = comparableRows.length > 0 ? comparableRows : sortedRows
      const baselineQty = average(baselineRows.map((row) => row.qtySold))
      const forecastQty = Math.round(baselineQty * adjustmentFactor)
      const fallbackName = rows.find((row) => row.name)?.name ?? productNamesBySku[sku] ?? sku

      return {
        sku,
        name: fallbackName,
        baselineQty,
        adjustmentFactor,
        forecastQty,
        reason: buildReason(
          baselineRows.length,
          adjustmentFactor,
          adjustmentEvents,
          defaultAdjustmentReason,
        ),
      }
    })
}
