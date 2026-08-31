# PPIC Output Contract

## Required JSON output
- Path: `ppic-workspace/runs/<timestamp>/planning-result.json`
- Purpose: deterministic handoff from the skill to local PPIC tools
- Minimum structure:
  - `runDate`
  - `horizon`
  - `products`
  - `materials`
  - `alerts`
  - `assumptions`
- Enhanced store-mode additions, when both paired inputs are supplied:
  - `storeDemand` or equivalent per-store/SKU forecast and net requirement data
  - `storeAllocations` or equivalent proposed store allocations, including reason and stock basis
  - `productionRules` or equivalent audit of standard/batch rules applied

Store-facing data must not contain BOM components, recipe ratios, or material quantities. BOM-derived material details are restricted to the PPIC material output.

## Required Excel output
- Path: `ppic-workspace/outputs/ppic-plan-<date>.xlsx`
- Required sheets:
  - `Summary`
  - `Forecast_Harian`
  - `Rencana_Produksi`
  - `Kebutuhan_Bahan`
  - `Alert`
  - `Asumsi`
- Enhanced store-mode sheets (included only if `--store-stock` and `--production-rules` are supplied together):
  - `Rencana_Store`: forecast, sellable/near-expiry stock, net need, proposal, and calculation reason per store/SKU; no BOM detail.
  - `Aturan_Produksi`: applied standard or batch/bowl settings and batch surplus/shortage audit.

All outputs are draft planning artifacts. Their presence must not be treated as a production, purchase, or distribution authorization.
