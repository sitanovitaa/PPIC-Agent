# PPIC Planner Workflow

This is the PPIC daily workflow. The planner is a copilot: all outcomes remain drafts until a PPIC reviewer approves the relevant operational action.

1. Read the baseline input files in `ppic-workspace/inputs/`: sales history, aggregate FG stock, RM stock, BOM, and calendar when available.
2. Read relevant rules from `ppic-workspace/context/`, including the restricted production and material rules.
3. Decide the input mode:
   - **Legacy aggregate mode:** neither `store-stock` nor `production-rules` is provided. Build the established aggregate forecast → production → materials → alerts workflow.
   - **Enhanced store mode:** both `store-stock` and `production-rules` are provided using `--store-stock` and `--production-rules`. Reject a run where only one is supplied.
4. In enhanced store mode, validate exact SKU and outlet/store mappings before calculation. Do not guess mappings; report every mismatch for PPIC correction.
5. Forecast demand per outlet/store and SKU using the most recent four available occurrences of the same weekday. When fewer observations are available, use the available matching observations and emit an insufficient-history alert.
6. Calculate net store need from forecast, applicable buffer/rule, and sellable store stock. Keep near-expiry stock separate unless PPIC has supplied an explicit policy allowing it to reduce demand.
7. Aggregate approved draft store needs into the production plan. Apply explicit standard or batch/bowl rules, then calculate BOM-based material needs within the restricted PPIC output.
8. Write the structured JSON result to `ppic-workspace/runs/<timestamp>/planning-result.json` and the workbook to `ppic-workspace/outputs/ppic-plan-<date>.xlsx`.
9. PPIC reviews the Summary, `Rencana_Store`, `Aturan_Produksi`, material needs, alerts, and assumptions. PPIC—not the agent—approves production, purchasing, or distribution and records any manual change as an assumption for the next run.
10. If a baseline input is missing, data is stale, mappings are invalid, or a rule is unclear, stop or flag the specific gap rather than inventing a result.

## POS readiness

Excel/CSV remains the approved operating path. A POS feed may be introduced only after its SKU and store identifiers have been reconciled to the PPIC master mapping and its stock fields are confirmed to distinguish sellable from near-expiry stock. Keep secrets only in the approved runtime secret store or environment; never commit them, paste them into inputs, or include them in output artifacts. A POS refresh must preserve the same validation and human-review steps above.
