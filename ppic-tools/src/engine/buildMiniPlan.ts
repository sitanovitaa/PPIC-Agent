export type MiniDemandLine = {
  sku: string
  productName: string
  demandQty: number
  availableStockQty: number
  targetEndingStockQty?: number
  yieldPerBowl?: number
  minimumBowls?: number
  bowlIncrement?: number
}

export type MiniPlanLine = MiniDemandLine & {
  netRequirementQty: number
  rawBowls: number
  recommendedBowls: number
  expectedOutputQty: number
  reason: string
}

function roundUpToIncrement(value: number, increment: number): number {
  return Math.ceil(value / increment) * increment
}

export function buildMiniPlan(lines: MiniDemandLine[]): MiniPlanLine[] {
  return lines.map((line) => {
    const yieldPerBowl = line.yieldPerBowl ?? 70
    const targetEndingStockQty = line.targetEndingStockQty ?? 0
    const minimumBowls = line.minimumBowls ?? 0
    const bowlIncrement = line.bowlIncrement ?? 1

    if (yieldPerBowl <= 0 || bowlIncrement <= 0 || minimumBowls < 0) {
      throw new Error(`Invalid MINI planning rule for ${line.sku}`)
    }

    const netRequirementQty = Math.max(
      0,
      line.demandQty + targetEndingStockQty - line.availableStockQty,
    )
    const rawBowls = netRequirementQty / yieldPerBowl
    const recommendedBowls = Math.max(
      minimumBowls,
      roundUpToIncrement(rawBowls, bowlIncrement),
    )

    return {
      ...line,
      targetEndingStockQty,
      yieldPerBowl,
      minimumBowls,
      bowlIncrement,
      netRequirementQty,
      rawBowls,
      recommendedBowls,
      expectedOutputQty: recommendedBowls * yieldPerBowl,
      reason: `net requirement ${netRequirementQty} pcs / ${yieldPerBowl} pcs per bowl; rounded to increment ${bowlIncrement}`,
    }
  })
}
