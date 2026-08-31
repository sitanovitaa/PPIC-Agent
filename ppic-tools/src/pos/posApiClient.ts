const DEFAULT_TIMEOUT_MS = 30_000

export type PosDashboardRow = {
  storeName: string
  category: string
  product: string
  sales: number
  expireDate: string
  stock: number
  realStock: number
  baseStock: number
  salesPlan: number
  requestPlan: number
}

export type PosOutlet = {
  id: number
  name: string
  prefix: string
  enabled: boolean
}

export type PosCategory = {
  id: number
  name: string
  productCount: number
}

type FetchLike = typeof fetch

function asNumber(value: unknown): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function extractRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload
  }

  if (payload && typeof payload === 'object') {
    for (const key of ['data', 'rows', 'result']) {
      const value = (payload as Record<string, unknown>)[key]
      if (Array.isArray(value)) {
        return value
      }
    }
  }

  throw new Error('POS API response did not contain a row array')
}

function normalizeRow(row: unknown): PosDashboardRow {
  if (!row || typeof row !== 'object') {
    throw new Error('POS API returned an invalid dashboard row')
  }

  const value = row as Record<string, unknown>
  return {
    storeName: String(value.store_name ?? ''),
    category: String(value.category ?? ''),
    product: String(value.product ?? ''),
    sales: asNumber(value.sales),
    expireDate: String(value.expire_date ?? ''),
    stock: asNumber(value.stock ?? value.stocks),
    realStock: asNumber(value.real_stock),
    baseStock: asNumber(value.base_stock),
    salesPlan: asNumber(value.sales_plan),
    requestPlan: asNumber(value.request_plan),
  }
}

export class PosApiClient {
  constructor(
    private readonly token: string,
    private readonly options: {
      baseUrl?: string
      fetchImpl?: FetchLike
      timeoutMs?: number
    } = {},
  ) {
    if (!token) {
      throw new Error('POS API token is required')
    }
  }

  private async getJson(path: string): Promise<unknown> {
    const baseUrl = this.options.baseUrl ?? process.env.SBK_POS_API_BASE_URL
    if (!baseUrl) {
      throw new Error('Set SBK_POS_API_BASE_URL before using the POS client')
    }
    const controller = new AbortController()
    const timeout = setTimeout(
      () => controller.abort(),
      this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    )

    try {
      const response = await (this.options.fetchImpl ?? fetch)(
        new URL(path, baseUrl),
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${this.token}`,
          },
          signal: controller.signal,
        },
      )

      if (!response.ok) {
        throw new Error(`POS API request failed with status ${response.status}`)
      }

      return await response.json()
    } finally {
      clearTimeout(timeout)
    }
  }

  async getOutlets(): Promise<PosOutlet[]> {
    const payload = await this.getJson('list-outlet-byuser')
    return extractRows(payload).map((row) => {
      const value = row as Record<string, unknown>
      return {
        id: asNumber(value.id),
        name: String(value.name ?? ''),
        prefix: String(value.prefix ?? ''),
        enabled: asNumber(value.enabled) === 1,
      }
    })
  }

  async getCategories(): Promise<PosCategory[]> {
    const payload = await this.getJson('categories')
    return extractRows(payload).map((row) => {
      const value = row as Record<string, unknown>
      return {
        id: asNumber(value.id),
        name: String(value.name ?? ''),
        productCount: asNumber(value.product_count ?? value.productCount),
      }
    })
  }

  async getDashboardStock({
    outlets,
    categories,
  }: {
    outlets: string[]
    categories: string[]
  }): Promise<PosDashboardRow[]> {
    if (outlets.length === 0 || categories.length === 0) {
      throw new Error('At least one outlet and category are required')
    }

    const url = new URL(
      'reports/stock/dashboardStock',
      this.options.baseUrl ?? process.env.SBK_POS_API_BASE_URL,
    )
    url.searchParams.set('outlets', outlets.join(','))
    url.searchParams.set('category', categories.join(','))
    const payload = await this.getJson(url.toString())
    return extractRows(payload).map(normalizeRow)
  }
}
