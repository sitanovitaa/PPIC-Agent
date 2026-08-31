import type { ForecastLine } from './buildForecast'

export type FinishedGoodsStockLine = {
  sku: string
  stockQty: number
}

export type ProductionPlanInput = {
  forecast: Array<Pick<ForecastLine, 'sku' | 'name' | 'forecastQty' | 'reason'>>
  finishedGoodsStock: FinishedGoodsStockLine[]
  bufferPct: number
}

export type ProductionPlanLine = {
  sku: string
  name: string
  forecastQty: number
  bufferPct: number
  targetQty: number
  existingStockQty: number
  recommendedProductionQty: number
  reason: string
}

function formatPercent(value: number): string {
  return `${Number((value * 100).toFixed(2))}%`
}

export function buildProductionPlan({
  forecast,
  finishedGoodsStock,
  bufferPct,
}: ProductionPlanInput): ProductionPlanLine[] {
  const stockBySku = new Map(
    finishedGoodsStock.map((row) => [row.sku, row.stockQty] as const),
  )

  return forecast.map((line) => {
    const existingStockQty = stockBySku.get(line.sku) ?? 0
    const targetQty = Math.ceil(line.forecastQty * (1 + bufferPct))
    const recommendedProductionQty = Math.max(targetQty - existingStockQty, 0)

    return {
      sku: line.sku,
      name: line.name,
      forecastQty: line.forecastQty,
      bufferPct,
      targetQty,
      existingStockQty,
      recommendedProductionQty,
      reason: `Forecast ${line.forecastQty} with ${formatPercent(bufferPct)} buffer gives target ${targetQty}; existing stock ${existingStockQty} leaves recommended production ${recommendedProductionQty}.`,
    }
  })
}
