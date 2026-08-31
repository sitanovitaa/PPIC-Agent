# Production Rules

These are PPIC planning rules, not production authorization. The agent produces a draft; PPIC reviews the applicable inputs, rules, exceptions, and alerts before releasing a production, purchasing, or distribution decision.

## Legacy aggregate mode

When neither enhanced store input is supplied, retain the legacy aggregate calculation:

- `targetQty = ceil(forecastQty * (1 + bufferPct))`
- `recommendedProductionQty = max(targetQty - finishedGoodsStock, 0)`
- Use the documented global `bufferPct` unless a validated rule provides an override.
- Keep an explanation string per SKU so PPIC can trace the recommendation.

## Enhanced store mode

Enhanced store planning is enabled only when the CLI receives these paired inputs:

- `--store-stock ppic-workspace/inputs/store-stock.csv`
- `--production-rules ppic-workspace/inputs/production-rules.csv`

Do not supply only one of the two. The store-stock file provides current finished-goods stock per store/SKU; the production-rules file defines the approved planning method and, where applicable, yield, minimum bowls, batch increments, buffer, and priority.

For each store/SKU, the forecast baseline is the most recent four available observations for the same weekday. If fewer than four exist, use the available same-weekday observations and flag the sample as insufficient. The net need must not be below zero.

- Use sellable stock to reduce net need.
- Record near-expiry stock separately; it does not reduce net need unless PPIC has explicitly approved an expiry policy.
- Match SKU and store IDs to the approved master mapping exactly. Any mismatch is an alert for PPIC correction, not a guessed mapping.
- Apply batch/bowl rules only when explicitly defined in the production-rules master. If a batch creates surplus or shortage, record it for review; do not automatically redistribute it without an approved priority rule.

## Restricted BOM and POS controls

- BOM is confidential and is used only to calculate PPIC material requirements. Never expose ingredient, ratio, or recipe detail in `Rencana_Store`, sales-facing outputs, or shared extracts.
- Excel/CSV is the current approved source path. POS integration is permitted only after SKU/store mapping and sellable-versus-near-expiry field validation.
- Keep POS tokens, credentials, API keys, browser cookies, and connection strings outside the repository and generated planning artifacts. Use an approved runtime secret mechanism; never place secrets in CSV, JSON, context notes, or workbooks.
