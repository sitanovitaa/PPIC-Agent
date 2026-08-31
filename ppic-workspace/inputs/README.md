# PPIC Inputs

Place the required PPIC input files here before running the planner:

- sales history
- finished goods stock
- raw material stock
- bill of materials
- demand calendar

Optional store-planning inputs:

- `store-stock.csv`: current finished-goods stock per `outlet` and `sku`.
- `production-rules.csv`: explicit production rule per SKU or category. A batch rule
  is applied only when it is present in this file.

Use the matching `*.template.csv` file as the header-only starting point. Do not
rename, omit, or reorder fields unless the planner contract is updated too.

## `store-stock.csv`

Required columns:

- `outlet`: store identifier. It must exactly match `outlet` in `sales-history.csv`.
- `sku`: product SKU. It must exactly match the SKU in sales, stock, and BOM data.
- `product_name`: human-readable product name.
- `sellable_stock_qty`: non-negative quantity currently eligible to satisfy demand.
- `near_expiry_stock_qty`: non-negative quantity close to expiry; it is reported
  separately and is not treated as available stock by default.
- `unit`: stock unit, consistent with the SKU's planning unit.
- `last_updated`: ISO-8601 timestamp or local operational timestamp for the stock
  snapshot.

Submit one row per outlet and SKU for each snapshot. Use the latest approved
snapshot; do not combine stock from different snapshot times in one run.

## `production-rules.csv`

Required columns:

- `sku`: SKU to which the rule applies.
- `product_name`: human-readable product name.
- `category`: operational category, such as `MAXI` or `MINI`.
- `planning_method`: `standard` or `batch`.
- `yield_per_bowl`: positive finished-good output per bowl for a `batch` rule.
- `minimum_bowls`: non-negative minimum bowls for a `batch` rule.
- `bowl_increment`: positive bowl multiple used to round up a `batch` rule.
- `buffer_pct`: optional per-SKU buffer as a decimal (for example, `0.07` is 7%).
- `priority`: allocation priority used only after PPIC has approved a store-priority
  policy.

For `standard` rules, leave the bowl-specific columns empty. Until a rule is
explicitly supplied, the planner treats the SKU as `standard`; it does not infer
MINI/MAXI or batch sizes from a product name. The initial default for MINI is a
minimum of 20 bowls only when the approved rule explicitly sets `planning_method`
to `batch`.

Operational input files in this folder are confidential and are ignored by git.
Keep only `*.template.csv` examples and this README under version control.

The BOM is strictly confidential. It may be used only for PPIC material planning;
do not copy BOM data, formulas, material quantities, store names, POS exports, or
other operational values into templates, documentation, fixtures, or outputs
shared outside the authorized PPIC team. Use anonymized outlet IDs when data must
be shared for testing or support.

For POS integration, provide the token through the local `SBK_POS_API_TOKEN`
environment variable. Never store the token in CSV/XLSX inputs.
