import type { PlanningAlert, StoreDemandPlanLine, StoreStockLine } from '../contracts'
import type { SameWeekdayPlanLine } from './buildSameWeekdayPlan'

export type StoreAllocationPlanResult = {
  demandPlans: StoreDemandPlanLine[]
  alerts: PlanningAlert[]
}

export type StoreAllocationPlanInput = {
  sameWeekdayDemand: SameWeekdayPlanLine[]
  storeStock: StoreStockLine[]
  bufferPct: number
  minimumSampleCount?: number
}

function formatPercent(value: number): string {
  return `${Number((value * 100).toFixed(2))}%`
}

function stockKey(outlet: string, sku: string): string {
  return `${outlet}::${sku}`
}

function validateBufferPct(bufferPct: number): void {
  if (!Number.isFinite(bufferPct) || bufferPct < 0) {
    throw new Error('bufferPct must be a non-negative number')
  }
}

/**
 * Turns store/SKU same-weekday demand into a reviewable replenishment request.
 * Near-expiry stock remains visible and alerted, but deliberately does not
 * reduce the requirement because it is not assumed sellable for planning.
 */
export function buildStoreAllocationPlan({
  sameWeekdayDemand,
  storeStock,
  bufferPct,
  minimumSampleCount = 4,
}: StoreAllocationPlanInput): StoreAllocationPlanResult {
  validateBufferPct(bufferPct)
  if (!Number.isInteger(minimumSampleCount) || minimumSampleCount < 1) {
    throw new Error('minimumSampleCount must be a positive integer')
  }

  const stockByStoreSku = new Map<string, StoreStockLine>()
  for (const stock of storeStock) {
    const key = stockKey(stock.outlet, stock.sku)
    if (stockByStoreSku.has(key)) {
      throw new Error(`Duplicate store stock entry for ${stock.outlet}/${stock.sku}; normalize first`)
    }
    stockByStoreSku.set(key, stock)
  }

  const alerts: PlanningAlert[] = []
  const demandPlans = sameWeekdayDemand.map((demand) => {
    const stock = stockByStoreSku.get(stockKey(demand.outlet, demand.sku))
    const availableStockQty = stock?.sellableStockQty ?? 0
    const nearExpiryStockQty = stock?.nearExpiryStockQty ?? 0
    const targetQty = Math.ceil(demand.planQty * (1 + bufferPct))
    const netRequirementQty = Math.max(targetQty - availableStockQty, 0)
    const stockSource = stock
      ? `sellable stock ${availableStockQty}`
      : 'no store stock record (treated as 0)'
    const nearExpiryNote = nearExpiryStockQty > 0
      ? ` Near-expiry stock ${nearExpiryStockQty} is excluded from available stock.`
      : ''

    if (demand.sampleCount < minimumSampleCount) {
      alerts.push({
        severity: 'warning',
        type: 'low_forecast_sample',
        subject: `${demand.outlet}/${demand.sku}`,
        message: `Only ${demand.sampleCount} matching-weekday sale sample(s) are available; minimum review threshold is ${minimumSampleCount}.`,
        action: 'Review the store demand forecast before approving the allocation draft.',
      })
    }

    if (!stock) {
      alerts.push({
        severity: 'warning',
        type: 'missing_store_stock',
        subject: `${demand.outlet}/${demand.sku}`,
        message: 'No sellable store stock record was supplied; planning used zero available stock.',
        action: 'Refresh or confirm the store stock position before approving the allocation draft.',
      })
    }

    if (nearExpiryStockQty > 0) {
      alerts.push({
        severity: 'warning',
        type: 'near_expiry_store_stock',
        subject: `${demand.outlet}/${demand.sku}`,
        message: `${nearExpiryStockQty} ${stock!.unit} of near-expiry store stock is excluded from replenishment availability.`,
        action: 'Review FEFO action, markdown, transfer, or write-off separately from this replenishment draft.',
      })
    }

    return {
      outlet: demand.outlet,
      sku: demand.sku,
      productName: demand.productName,
      forecastQty: demand.planQty,
      targetQty,
      availableStockQty,
      netRequirementQty,
      sampleCount: demand.sampleCount,
      reason: `Same-weekday forecast ${demand.planQty} with ${formatPercent(bufferPct)} buffer gives target ${targetQty}; ${stockSource} leaves net requirement ${netRequirementQty}.${nearExpiryNote}`,
    }
  })

  return {
    demandPlans: demandPlans.sort((left, right) => (
      left.outlet.localeCompare(right.outlet) || left.sku.localeCompare(right.sku)
    )),
    alerts,
  }
}
