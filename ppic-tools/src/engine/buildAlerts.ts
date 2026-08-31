import type { PlanningAlert, PlanningMaterial } from '../contracts'
import type { ForecastLine } from './buildForecast'
import type { CategoryProductionPlanLine } from './buildCategoryProductionPlan'

export type AlertProductionPlanLine = {
  sku: string
  forecastQty: number
  existingStockQty: number
  recommendedProductionQty: number
  name?: string
  [key: string]: unknown
}

export type AlertForecastLine = Pick<ForecastLine, 'sku' | 'baselineQty' | 'forecastQty'> & {
  name?: string
  [key: string]: unknown
}

export type BuildAlertsInput = {
  materials: PlanningMaterial[]
  productionPlan: AlertProductionPlanLine[]
  forecast: AlertForecastLine[]
  /** Final production plan after category and batch rules have been applied. */
  categoryProductionPlan?: CategoryProductionPlanLine[]
  fastMovingSkus?: string[]
  forecastSpikeThresholdPct?: number
  overproductionStockMultiplier?: number
}

const DEFAULT_FORECAST_SPIKE_THRESHOLD_PCT = 0.5
const DEFAULT_OVERPRODUCTION_STOCK_MULTIPLIER = 2

function formatNumber(value: number): string {
  return Number(value.toFixed(2)).toString()
}

function formatPercent(value: number): string {
  return `${Number((value * 100).toFixed(2))}%`
}

export function buildAlerts({
  materials,
  productionPlan,
  forecast,
  categoryProductionPlan = [],
  fastMovingSkus = [],
  forecastSpikeThresholdPct = DEFAULT_FORECAST_SPIKE_THRESHOLD_PCT,
  overproductionStockMultiplier = DEFAULT_OVERPRODUCTION_STOCK_MULTIPLIER,
}: BuildAlertsInput): PlanningAlert[] {
  const alerts: PlanningAlert[] = []
  const fastMovingSkuSet = new Set(fastMovingSkus)

  for (const material of materials) {
    if (material.status === 'enough') {
      continue
    }

    alerts.push({
      severity: material.status === 'critical' ? 'high' : 'medium',
      type: 'material_shortage',
      subject: material.material,
      message: `Stock ${formatNumber(material.stockQty)} ${material.unit} is short by ${formatNumber(Math.abs(material.gapQty))} ${material.unit} versus required ${formatNumber(material.requiredQty)} ${material.unit}.`,
      action: 'Prepare raw material purchase or reduce production that consumes this material.',
    })
  }

  for (const line of productionPlan) {
    if (fastMovingSkuSet.has(line.sku) && line.recommendedProductionQty === 0) {
      alerts.push({
        severity: 'medium',
        type: 'zero_production_fast_moving',
        subject: line.sku,
        message: `Fast-moving SKU ${line.sku} has zero recommended production while forecast is ${formatNumber(line.forecastQty)}.`,
        action: 'Review finished goods stock freshness and confirm the no-production decision.',
      })
    }

    if (line.forecastQty > 0 && line.existingStockQty > line.forecastQty * overproductionStockMultiplier) {
      alerts.push({
        severity: 'low',
        type: 'overproduction_risk',
        subject: line.sku,
        message: `Finished goods stock ${formatNumber(line.existingStockQty)} is more than ${formatNumber(overproductionStockMultiplier)}x forecast ${formatNumber(line.forecastQty)} for ${line.sku}.`,
        action: 'Slow production, push sell-through, or rebalance inventory across outlets.',
      })
    }
  }

  for (const line of forecast) {
    if (line.baselineQty <= 0) {
      continue
    }

    const spikePct = line.forecastQty / line.baselineQty - 1

    if (spikePct > forecastSpikeThresholdPct) {
      alerts.push({
        severity: 'medium',
        type: 'forecast_spike',
        subject: line.sku,
        message: `Forecast ${formatNumber(line.forecastQty)} is ${formatPercent(spikePct)} above baseline ${formatNumber(line.baselineQty)} for ${line.sku}.`,
        action: 'Validate the demand driver and confirm labor plus raw material readiness.',
      })
    }
  }

  for (const line of categoryProductionPlan) {
    if (line.surplusQty <= 0) {
      continue
    }

    alerts.push({
      severity: 'medium',
      type: 'batch_production_surplus',
      subject: line.sku,
      message: `Batch plan produces ${formatNumber(line.expectedOutputQty)} unit(s) for net requirement ${formatNumber(line.totalNetRequirementQty)}, leaving ${formatNumber(line.surplusQty)} unallocated surplus unit(s).`,
      action: 'PPIC must approve a store allocation, holding-stock plan, or lower batch size before release.',
    })
  }

  return alerts
}
