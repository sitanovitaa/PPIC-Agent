# Material Rules

MVP material planning and alert rules for PPIC:

- Expand each `recommendedProductionQty` through BOM rows to get raw material requirements.
- For each BOM row, use `requiredQty = recommendedProductionQty * (qtyPerUnit / yieldFactor)`.
- Aggregate requirement totals by `material` so the result is easy to export into one workbook sheet later.
- BOM and stock units for the same material must match in MVP; mixed units should be corrected in source data before planning.
- Compare `requiredQty` against current raw material stock and calculate `gapQty = stockQty - requiredQty`.
- Material status thresholds for MVP:
  - `enough`: `stockQty >= requiredQty`
  - `short`: `stockQty < requiredQty` and stock still covers at least 50% of the requirement
  - `critical`: stock covers less than 50% of the requirement
- Alert rules for MVP:
  - emit `material_shortage` when material status is `short` or `critical`
  - emit `zero_production_fast_moving` when an explicitly flagged fast-moving SKU has `recommendedProductionQty = 0`
  - emit `forecast_spike` when forecast rises above the chosen threshold versus baseline
  - emit `overproduction_risk` when finished-goods stock is much larger than forecast
