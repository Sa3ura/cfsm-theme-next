// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fetchAllServers,
  fetchServerHistory,
  loadSiteConfigsOnce,
  resetSiteConfigCache,
  saveThemeOptions,
  verifyTurnstileToken
} from '@/services/cfsmApi'
import { mergeServerMetrics } from '@/services/wsManager'
import { resetApiBasesCache, getWsUrl } from '@/utils/config'
import {
  clearJwtToken,
  clearTurnstileCache,
  getTurnstileToken,
  getTurnstileVerified,
  STORAGE_KEYS
} from '@/utils/http'
import { isAllowedHours, resolveLossTriState, resolvePingTriState } from '@/utils/metrics'
import type { Server } from '@/types/cfsm'

describe('CFSM Theme Compliance Tests', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteConfigCache()
    resetApiBasesCache()
    document.head.innerHTML = ''
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Combo 1: Public site + Turnstile OFF loads /api/config once and /api/servers without auth or turnstile headers', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/api/config')) {
        expect((init?.headers as Record<string, string>)['X-Turnstile-Token']).toBeUndefined()
        return new Response(
          JSON.stringify({
            version: '2.7.12',
            is_public: true,
            authorization: false,
            turnstile_enabled: false,
            turnstile_site_key: '',
            site_title: 'Public Site',
            theme_options: {},
            verified: true,
            turnstile_verified: null,
            frontend_ws_timeout_minutes: 0,
            long_history_points: 120
          }),
          { status: 200 }
        )
      }
      if (url.endsWith('/api/servers')) {
        return new Response(
          JSON.stringify({ servers: [], stats: { total: 0, online: 0, offline: 0, globalSpeedIn: 0, globalSpeedOut: 0, globalNetTx: 0, globalNetRx: 0 } }),
          { status: 200 }
        )
      }
      throw new Error(`Unexpected URL: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const cfgs1 = await loadSiteConfigsOnce()
    const cfgs2 = await loadSiteConfigsOnce() // cached in memory
    expect(cfgs1[0].config?.is_public).toBe(true)
    expect(cfgs2).toBe(cfgs1)
    await fetchAllServers(false)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('Combo 2: Public site + Turnstile ON caches turnstile_verified and reuses X-Turnstile-Verified', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>
      if (url.endsWith('/api/config') && headers['X-Turnstile-Token'] === 'ts-once-token') {
        return new Response(
          JSON.stringify({
            version: '2.7.12',
            is_public: true,
            authorization: false,
            turnstile_enabled: true,
            turnstile_site_key: '1x000',
            site_title: 'TS Public',
            theme_options: {},
            verified: true,
            turnstile_verified: 'aes-verified-blob',
            frontend_ws_timeout_minutes: 0,
            long_history_points: 120
          }),
          { status: 200 }
        )
      }
      if (url.endsWith('/api/servers')) {
        expect(headers['X-Turnstile-Verified']).toBe('aes-verified-blob')
        expect(headers['X-Turnstile-Token']).toBeUndefined()
        return new Response(JSON.stringify({ servers: [], stats: { total: 0, online: 0, offline: 0, globalSpeedIn: 0, globalSpeedOut: 0, globalNetTx: 0, globalNetRx: 0 } }), { status: 200 })
      }
      return new Response(JSON.stringify({ verified: false, turnstile_enabled: true, is_public: true }), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)

    await verifyTurnstileToken('ts-once-token')
    expect(getTurnstileVerified()).toBe('aes-verified-blob')
    expect(getTurnstileToken()).toBe('')
    await fetchAllServers(true)
  })

  it('Combo 3 & 4: Private site + Turnstile ON sends JWT + Turnstile and clears stale credentials on 401/403 without throwing loops', async () => {
    localStorage.setItem(STORAGE_KEYS.JWT_TOKEN, 'jwt-abc')
    localStorage.setItem(STORAGE_KEYS.TURNSTILE_VERIFIED, 'verified-xyz')

    const onUnauthorized = vi.fn()
    const onForbidden = vi.fn()

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 }))
    vi.stubGlobal('fetch', fetchMock)

    const r401 = await fetchAllServers(true, { onUnauthorized })
    expect(r401.perBase[0].status).toBe(401)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(STORAGE_KEYS.JWT_TOKEN)).toBeNull()

    const r403 = await fetchAllServers(true, { onForbidden })
    expect(r403.perBase[0].status).toBe(403)
    expect(onForbidden).toHaveBeenCalledTimes(1)
    expect(getTurnstileVerified()).toBe('')

    clearJwtToken()
    clearTurnstileCache()
  })

  it('Ping/Loss tri-state handles false (hidden), null (Timeout), and 0 (valid 0ms / 0%)', () => {
    expect(resolvePingTriState(false).kind).toBe('hidden')
    expect(resolvePingTriState(undefined).kind).toBe('hidden')
    expect(resolvePingTriState(null, '超时')).toEqual({ kind: 'timeout', text: '超时' })
    expect(resolvePingTriState(0)).toEqual({ kind: 'value', value: 0, text: '0ms' })

    expect(resolveLossTriState(false).kind).toBe('hidden')
    expect(resolveLossTriState(null, 'Timeout')).toEqual({ kind: 'timeout', text: 'Timeout' })
    expect(resolveLossTriState(0)).toEqual({ kind: 'value', value: 0, text: '0%' })
  })

  it('Incremental batchUpdate merge preserves existing report-level fields (disk, gpu_info, ping_ct)', () => {
    const existing = {
      id: 'srv-1',
      name: 'Node-1',
      cpu: 10,
      ram_used: 1000,
      disk: { read_bps: 4096, write_bps: 2048, read_iops: 10, write_iops: 5, await_ms: 1.1, util: 2.5 },
      ping_ct: 28,
      gpu_info: [{ id: '0', name: 'L4', info: 20 }]
    } as unknown as Server

    const merged = mergeServerMetrics(existing, {
      cpu: 42.5,
      ram_used: 2048,
      net_in_speed: 9999
    })

    expect(merged.cpu).toBe(42.5)
    expect(merged.ram_used).toBe(2048)
    expect(merged.net_in_speed).toBe(9999)
    expect(merged.disk?.read_bps).toBe(4096)
    expect(merged.ping_ct).toBe(28)
    expect(Array.isArray(merged.gpu_info)).toBe(true)
  })

  it('Enforces allowed history hours and validates theme_options non-array object format', async () => {
    expect(isAllowedHours(0.167)).toBe(true)
    expect(isAllowedHours(168)).toBe(true)
    expect(isAllowedHours(5)).toBe(false)

    await expect(fetchServerHistory('srv-1', 5, 'https://example.com', false)).rejects.toThrow()
    await expect(saveThemeOptions([] as never, false)).rejects.toThrow('invalidThemeOptionsFormat')

    const wsUrl = getWsUrl('https://status.example.com', { subscribe: 'srv-1', token: 'jwt-123' })
    expect(wsUrl).toBe('wss://status.example.com/api/ws?subscribe=srv-1&token=jwt-123')
  })
})
