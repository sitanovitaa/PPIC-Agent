import { describe, expect, it, vi } from 'vitest'

import { PosApiClient } from './posApiClient'

describe('PosApiClient', () => {
  it('uses bearer authentication and normalizes dashboard rows', async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response(JSON.stringify({
        data: [{
          store_name: 'Store A',
          category: 'MINI',
          product: 'Black Forest',
          sales: 10,
          expire_date: '2026-06',
          stock: 20,
          real_stock: 18,
          base_stock: 5,
          sales_plan: 12,
          request_plan: 0,
        }],
      }), { status: 200 })
    })
    const client = new PosApiClient('secret-token', {
      baseUrl: 'https://example.test/api/',
      fetchImpl,
    })

    const rows = await client.getDashboardStock({
      outlets: ['A'],
      categories: ['MINI'],
    })

    expect(fetchImpl).toHaveBeenCalledWith(
      new URL('https://example.test/api/reports/stock/dashboardStock?outlets=A&category=MINI'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer secret-token',
        }),
      }),
    )
    expect(rows[0]).toMatchObject({
      storeName: 'Store A',
      category: 'MINI',
      product: 'Black Forest',
      realStock: 18,
      salesPlan: 12,
    })
  })

  it('does not include the token in request errors', async () => {
    const client = new PosApiClient('secret-token', {
      baseUrl: 'https://example.test/api/',
      fetchImpl: async () => new Response('', { status: 401 }),
    })

    await expect(client.getDashboardStock({
      outlets: ['A'],
      categories: ['MINI'],
    })).rejects.toThrow('POS API request failed with status 401')
  })
})
