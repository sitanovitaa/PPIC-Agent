import { describe, expect, it } from 'vitest'

import { buildForecast } from './buildForecast'

describe('buildForecast', () => {
  it('applies weekend uplift to baseline demand', () => {
    const result = buildForecast({
      runDate: '2026-05-18',
      salesHistory: [
        { date: '2026-05-10', sku: 'BK-ORI', qtySold: 100, name: 'Bolu Kukus Original' },
        { date: '2026-05-11', sku: 'BK-ORI', qtySold: 80, name: 'Bolu Kukus Original' },
      ],
      calendarEvents: [
        { date: '2026-05-18', eventType: 'weekend', demandFactor: 1.12 },
      ],
    })

    expect(result).toEqual([
      {
        sku: 'BK-ORI',
        name: 'Bolu Kukus Original',
        baselineQty: 90,
        adjustmentFactor: 1.12,
        forecastQty: 101,
        reason: 'baseline from 2 available selling days; adjusted by weekend',
      },
    ])
  })

  it('falls back to all available days when less than 14 selling days exist', () => {
    const result = buildForecast({
      runDate: '2026-05-18',
      salesHistory: [
        { date: '2026-05-15', sku: 'BK-CKL', qtySold: 50 },
        { date: '2026-05-16', sku: 'BK-CKL', qtySold: 70 },
        { date: '2026-05-17', sku: 'BK-CKL', qtySold: 60 },
      ],
      productNamesBySku: {
        'BK-CKL': 'Bolu Kukus Coklat',
      },
    })

    expect(result[0]).toMatchObject({
      sku: 'BK-CKL',
      name: 'Bolu Kukus Coklat',
      baselineQty: 60,
      adjustmentFactor: 1,
      forecastQty: 60,
    })
  })

  it('ignores future-dated sales rows', () => {
    const result = buildForecast({
      runDate: '2026-05-18',
      salesHistory: [
        { date: '2026-05-17', sku: 'BKP-KEJU', qtySold: 40 },
        { date: '2026-05-19', sku: 'BKP-KEJU', qtySold: 400 },
      ],
      productNamesBySku: {
        'BKP-KEJU': 'Bakpia Kukus Keju',
      },
    })

    expect(result[0]).toMatchObject({
      sku: 'BKP-KEJU',
      baselineQty: 40,
      forecastQty: 40,
    })
  })

  it('uses a manual default adjustment when no calendar event exists', () => {
    const result = buildForecast({
      runDate: '2026-05-18',
      salesHistory: [{ date: '2026-05-17', sku: 'BK-ORI', qtySold: 100 }],
      defaultAdjustmentFactor: 1.05,
      defaultAdjustmentReason: 'default weekend uplift',
    })

    expect(result[0]).toMatchObject({
      sku: 'BK-ORI',
      baselineQty: 100,
      adjustmentFactor: 1.05,
      forecastQty: 105,
      reason: 'baseline from 1 available selling day; adjusted by default weekend uplift',
    })
  })
})
