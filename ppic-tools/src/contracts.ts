export interface PlanningProduct {
  sku: string
  name: string
  forecastQty: number
  bufferPct: number
  existingStockQty: number
  recommendedProductionQty: number
  reason: string
}

export interface PlanningMaterial {
  material: string
  unit: string
  requiredQty: number
  stockQty: number
  gapQty: number
  status: string
}

export interface PlanningAlert {
  severity: string
  type: string
  subject: string
  message: string
  action: string
}

export type StoreStockStatus = 'available' | 'near_expiry'

export interface StoreStockLine {
  outlet: string
  sku: string
  productName: string
  sellableStockQty: number
  nearExpiryStockQty: number
  unit: string
  lastUpdated: string
}

export interface StoreDemandPlanLine {
  outlet: string
  sku: string
  productName: string
  forecastQty: number
  targetQty: number
  availableStockQty: number
  netRequirementQty: number
  sampleCount: number
  reason: string
}

export interface StoreAllocationLine {
  outlet: string
  sku: string
  productName: string
  requestedQty: number
  allocatedQty: number
  unallocatedQty: number
  status: 'draft' | 'short'
  reason: string
}

export type ProductionRulePlanningMethod = 'standard' | 'batch'

export interface ProductionRule {
  sku: string
  category: string
  planningMethod: ProductionRulePlanningMethod
  bufferPct: number
  yieldPerBowl?: number
  minimumBowls?: number
  bowlIncrement?: number
  priority?: number
}

export interface PlanningResult {
  runDate: string
  horizon: string
  products: PlanningProduct[]
  materials: PlanningMaterial[]
  alerts: PlanningAlert[]
  assumptions: string[]
  storeDemandPlans?: StoreDemandPlanLine[]
  storeAllocations?: StoreAllocationLine[]
  productionRules?: ProductionRule[]
}

export const requiredSalesRowKeys = [
  'date',
  'sku',
  'product_name',
  'channel',
  'outlet',
  'qty_sold',
] as const

export const requiredBomRowKeys = [
  'sku',
  'product_name',
  'material_name',
  'qty_per_unit',
  'unit',
  'yield_factor',
] as const

export const requiredFinishedGoodsInventoryRowKeys = [
  'sku',
  'product_name',
  'stock_qty',
  'unit',
] as const

export const requiredRawMaterialInventoryRowKeys = [
  'material_name',
  'stock_qty',
  'unit',
  'last_updated',
] as const

export const requiredStoreStockRowKeys = [
  'outlet',
  'sku',
  'product_name',
  'sellable_stock_qty',
  'near_expiry_stock_qty',
  'unit',
  'last_updated',
] as const

export const requiredProductionRuleRowKeys = [
  'sku',
  'product_name',
  'category',
  'planning_method',
] as const

function hasRequiredColumns(
  row: Record<string, unknown>,
  requiredKeys: readonly string[],
): boolean {
  return requiredKeys.every((key) => Object.prototype.hasOwnProperty.call(row, key))
}

export function hasRequiredSalesRowColumns(row: Record<string, unknown>): boolean {
  return hasRequiredColumns(row, requiredSalesRowKeys)
}

export function hasRequiredBomRowColumns(row: Record<string, unknown>): boolean {
  return hasRequiredColumns(row, requiredBomRowKeys)
}

export function hasRequiredFinishedGoodsInventoryRowColumns(
  row: Record<string, unknown>,
): boolean {
  return hasRequiredColumns(row, requiredFinishedGoodsInventoryRowKeys)
}

export function hasRequiredRawMaterialInventoryRowColumns(
  row: Record<string, unknown>,
): boolean {
  return hasRequiredColumns(row, requiredRawMaterialInventoryRowKeys)
}

export function hasRequiredStoreStockRowColumns(row: Record<string, unknown>): boolean {
  return hasRequiredColumns(row, requiredStoreStockRowKeys)
}

export function hasRequiredProductionRuleRowColumns(row: Record<string, unknown>): boolean {
  return hasRequiredColumns(row, requiredProductionRuleRowKeys)
}

export const planningProductSchema = {
  type: 'object',
  required: [
    'sku',
    'name',
    'forecastQty',
    'bufferPct',
    'existingStockQty',
    'recommendedProductionQty',
    'reason',
  ],
  properties: {
    sku: { type: 'string' },
    name: { type: 'string' },
    forecastQty: { type: 'number' },
    bufferPct: { type: 'number' },
    existingStockQty: { type: 'number' },
    recommendedProductionQty: { type: 'number' },
    reason: { type: 'string' },
  },
} as const

export const planningMaterialSchema = {
  type: 'object',
  required: ['material', 'unit', 'requiredQty', 'stockQty', 'gapQty', 'status'],
  properties: {
    material: { type: 'string' },
    unit: { type: 'string' },
    requiredQty: { type: 'number' },
    stockQty: { type: 'number' },
    gapQty: { type: 'number' },
    status: { type: 'string' },
  },
} as const

export const planningAlertSchema = {
  type: 'object',
  required: ['severity', 'type', 'subject', 'message', 'action'],
  properties: {
    severity: { type: 'string' },
    type: { type: 'string' },
    subject: { type: 'string' },
    message: { type: 'string' },
    action: { type: 'string' },
  },
} as const

export const planningResultSchema = {
  type: 'object',
  required: ['runDate', 'horizon', 'products', 'materials', 'alerts', 'assumptions'],
  properties: {
    runDate: { type: 'string' },
    horizon: { type: 'string' },
    products: {
      type: 'array',
      items: planningProductSchema,
    },
    materials: {
      type: 'array',
      items: planningMaterialSchema,
    },
    alerts: {
      type: 'array',
      items: planningAlertSchema,
    },
    assumptions: {
      type: 'array',
      items: { type: 'string' },
    },
  },
} as const
