---
name: ppic-forecast-planner
description: Use when preparing PPIC daily forecast, production plan, material needs, or operational alert outputs from PPIC input files.
---

# PPIC Forecast Planner

## Overview
This skill produces a deterministic daily PPIC planning run from operational input files, writes a structured JSON artifact for traceability, and generates a PPIC workbook for human review. It is a PPIC copilot: it proposes forecasts, store needs, production, material needs, and alerts; it never approves or executes production, purchasing, or distribution.

## On Activation
Read these references first:
- `./references/workflow.md`
- `./references/output-contract.md`
- `./references/planning-rules.md`

## Required Inputs
Read these baseline files from `ppic-workspace/inputs/` before planning or when preparing the CLI run:
- `sales-history.*`
- `stock-fg.*`
- `stock-rm.*`
- `bom.*`
- `calendar.*` (optional, but recommended when demand events exist)

Use store planning only when both of these optional inputs are available and validated together:
- `store-stock.*`: finished-goods stock per outlet/store and SKU, with separately recorded near-expiry quantity.
- `production-rules.*`: explicit per-SKU or per-category production method, buffer, and any batch/bowl settings.

The legacy aggregate workflow remains supported when those two inputs are not supplied. Never mix a store-stock file with aggregate rules or a production-rules file without store stock; the CLI flags must be supplied as a pair.

Add supporting notes from `ppic-workspace/context/` when available.

## CLI Workflow
Run the local planner from the repository root:

```bash
npm --prefix ppic-tools test
npm --prefix ppic-tools run plan -- \
  --sales ppic-workspace/inputs/sales-history.csv \
  --fg-stock ppic-workspace/inputs/stock-fg.csv \
  --rm-stock ppic-workspace/inputs/stock-rm.csv \
  --bom ppic-workspace/inputs/bom.csv \
  --calendar ppic-workspace/inputs/calendar.csv \
  --date 2026-05-18 \
  --horizon daily
```

For enhanced store planning, add both optional flags:

```bash
npm --prefix ppic-tools run plan -- \
  --sales ppic-workspace/inputs/sales-history.csv \
  --fg-stock ppic-workspace/inputs/stock-fg.csv \
  --rm-stock ppic-workspace/inputs/stock-rm.csv \
  --bom ppic-workspace/inputs/bom.csv \
  --calendar ppic-workspace/inputs/calendar.csv \
  --store-stock ppic-workspace/inputs/store-stock.csv \
  --production-rules ppic-workspace/inputs/production-rules.csv \
  --date 2026-05-18 \
  --horizon daily
```

The CLI loads and normalizes inputs, then runs forecast → store demand/allocation (when enabled) → production → materials → alerts. It prints both output paths for the PPIC reviewer.

## Required Outputs
- Target output: write intermediate JSON to `ppic-workspace/runs/<timestamp>/planning-result.json`
- Target output: write final Excel workbook to `ppic-workspace/outputs/ppic-plan-<date>.xlsx`

## Guardrails
- Do not invent missing source data.
- Treat operational files as confidential; summarize structure and findings without copying raw rows unless the user explicitly requests a specific extract.
- Prefer local CLI/tools and do not upload PPIC input/reference data to external services.
- Keep horizon at daily unless the user explicitly changes scope.
- State planning assumptions clearly.
- Flag shortages, stock gaps, or unclear inputs instead of smoothing them over.
- Do not approve purchasing or production automatically.
- Treat every generated plan as a draft: PPIC must review assumptions, alerts, allocation, and production rules before approving execution.
- BOM is restricted data. Use it only for PPIC-level material calculations; never expose recipes, ratios, or ingredient-level detail in store-facing plans or summaries.
- Do not store POS tokens, passwords, API keys, cookies, or exports containing credentials in the repository, generated workbook, run JSON, or context files.
- POS integration is not a replacement for the Excel/CSV path until SKU and store mapping has been validated. Use exact mappings; flag mismatches instead of inferring a match.
- Report the exact JSON and Excel output paths from the CLI response.
