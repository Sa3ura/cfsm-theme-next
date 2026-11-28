import type {
  HistoryMetricRow,
  Server,
  ServersResponse,
  SiteConfig,
  ThemeOptions
} from '@/types/cfsm'
import { getApiBases } from '@/utils/config'
import { httpRequest, setTurnstileToken, clearTurnstileCache, type RequestOptions } from '@/utils/http'
import { isAllowedHours } from '@/utils/metrics'

export interface SiteConfigEntry {
  baseUrl: string
  config: SiteConfig | null
  error?: string
  status: number
}

let cachedSiteConfigsPromise: Promise<SiteConfigEntry[]> | null = null
let cachedSiteConfigsResult: SiteConfigEntry[] | null = null

export function resetSiteConfigCache() {
  cachedSiteConfigsPromise = null
  cachedSiteConfigsResult = null
}

/**
 * Fetches GET /api/config once per lifecycle across all configured apiBases
 * and caches the resolved result in memory.
 */
export async function loadSiteConfigsOnce(options: RequestOptions = {}): Promise<SiteConfigEntry[]> {
  if (cachedSiteConfigsResult) {
    return cachedSiteConfigsResult
  }
  if (cachedSiteConfigsPromise) {
    return cachedSiteConfigsPromise
  }

  cachedSiteConfigsPromise = (async () => {
    const bases = getApiBases()
    const results = await Promise.all(
      bases.map(async (baseUrl): Promise<SiteConfigEntry> => {
        const res = await httpRequest<SiteConfig>('GET', baseUrl, '/api/config', undefined, {
          includeAuth: true,
          includeTurnstile: true,
          timeoutMs: 15000,
          ...options
        })
        if (res.status === 403 || res.timeout) {
          // Stale cached turnstile token/verified -> retry /api/config cleanly without turnstile headers
          clearTurnstileCache()
          const retry = await httpRequest<SiteConfig>('GET', baseUrl, '/api/config', undefined, {
            includeAuth: true,
            includeTurnstile: false,
            includeTurnstileToken: false,
            includeTurnstileVerified: false,
            timeoutMs: 15000
          })
          return {
            baseUrl,
            config: retry.data ?? null,
            error: retry.error,
            status: retry.status
          }
        }
        return {
          baseUrl,
          config: res.data ?? null,
          error: res.error,
          status: res.status
        }
      })
    )

    if (results.some(r => r.config !== null)) {
      cachedSiteConfigsResult = results
    } else {
      cachedSiteConfigsPromise = null
    }
    return results
  })()

  return cachedSiteConfigsPromise
}

/**
 * Exchanges a solved Turnstile widget token for a reusable turnstile_verified cookie/header
 * via /api/config (the only allowed verification handshake endpoint).
 */
export async function verifyTurnstileToken(token: string, options: RequestOptions = {}): Promise<SiteConfigEntry[]> {
  setTurnstileToken(token)
  const bases = getApiBases()
  const results = await Promise.all(
    bases.map(async (baseUrl): Promise<SiteConfigEntry> => {
      const res = await httpRequest<SiteConfig>('GET', baseUrl, '/api/config', undefined, {
        includeAuth: true,
        includeTurnstile: true,
        includeTurnstileToken: true,
        includeTurnstileVerified: false,
        timeoutMs: 15000,
        ...options
      })
      return {
        baseUrl,
        config: res.data ?? null,
        error: res.error,
        status: res.status
      }
    })
  )
  if (results.some(r => r.config !== null)) {
    cachedSiteConfigsResult = results
    cachedSiteConfigsPromise = Promise.resolve(results)
  }
  return results
}

export interface AggregatedServersResult {
  perBase: Array<{ baseUrl: string; data: ServersResponse | null; error?: string; status: number }>
  servers: Server[]
}

export async function fetchAllServers(
  turnstileEnabled: boolean,
  options: RequestOptions = {}
): Promise<AggregatedServersResult> {
  const bases = getApiBases()
  const multi = bases.length > 1
  const perBase = await Promise.all(
    bases.map(async (baseUrl) => {
      const res = await httpRequest<ServersResponse>('GET', baseUrl, '/api/servers', undefined, {
        includeAuth: true,
        includeTurnstile: turnstileEnabled,
        includeTurnstileToken: turnstileEnabled,
        includeTurnstileVerified: turnstileEnabled,
        timeoutMs: 15000,
        ...options
      })
      return {
        baseUrl,
        data: res.data ?? null,
        error: res.error,
        status: res.status
      }
    })
  )

  const servers: Server[] = []
  for (const item of perBase) {
    if (!item.data?.servers) continue
    const siteSysConfig = item.data.sysConfig
    for (const s of item.data.servers) {
      servers.push({
        ...s,
        _apiBase: item.baseUrl,
        _uid: multi ? `${item.baseUrl}::${s.id}` : s.id,
        sysConfig: s.sysConfig ?? siteSysConfig
      })
    }
  }
  servers.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  return { perBase, servers }
}

export async function fetchServerDetail(
  id: string,
  baseUrl: string,
  turnstileEnabled: boolean,
  options: RequestOptions = {}
) {
  return httpRequest<Server>('GET', baseUrl, `/api/server?id=${encodeURIComponent(id)}`, undefined, {
    includeAuth: true,
    includeTurnstile: turnstileEnabled,
    includeTurnstileToken: turnstileEnabled,
    includeTurnstileVerified: turnstileEnabled,
    timeoutMs: 15000,
    ...options
  })
}

export async function fetchServerHistory(
  id: string,
  hours: number,
  baseUrl: string,
  turnstileEnabled: boolean,
  options: RequestOptions = {}
) {
  if (!isAllowedHours(hours)) {
    throw new Error(`Invalid history hours: ${hours}`)
  }
  return httpRequest<HistoryMetricRow[]>(
    'GET',
    baseUrl,
    `/api/history/all?id=${encodeURIComponent(id)}&hours=${hours}`,
    undefined,
    {
      includeAuth: true,
      includeTurnstile: turnstileEnabled,
      includeTurnstileToken: turnstileEnabled,
      includeTurnstileVerified: turnstileEnabled,
      ...options
    }
  )
}

export async function saveThemeOptions(
  themeOptions: ThemeOptions,
  turnstileEnabled: boolean,
  baseUrl?: string,
  options: RequestOptions = {}
) {
  if (!themeOptions || typeof themeOptions !== 'object' || Array.isArray(themeOptions)) {
    throw new Error('invalidThemeOptionsFormat')
  }
  const targetBase = baseUrl || getApiBases()[0]
  return httpRequest<{ success: true; theme_options: ThemeOptions; message: string }>(
    'POST',
    targetBase,
    '/api/theme_options',
    { theme_options: themeOptions },
    {
      includeAuth: true,
      includeTurnstile: turnstileEnabled,
      includeTurnstileToken: turnstileEnabled,
      includeTurnstileVerified: turnstileEnabled,
      timeoutMs: 15000,
      ...options
    }
  )
}
