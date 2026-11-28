import type { Server } from '@/types/cfsm'
import { isServerOnline } from '@/utils/metrics'

export type RegionStatus = 'online' | 'offline' | 'partial'

export interface MapRegionSummary {
  key: string
  label: string
  mapName: string
  flagCode: string
  total: number
  online: number
  offline: number
  status: RegionStatus
  nodes: Server[]
}

export interface MapViewSummary {
  regions: MapRegionSummary[]
  totalNodes: number
  onlineNodes: number
  offlineNodes: number
  unmappedNodes: Server[]
}

const REGION_OVERRIDES: Record<string, { label: string; mapName: string }> = {
  US: { label: 'United States', mapName: 'United States of America' },
  UK: { label: 'United Kingdom', mapName: 'United Kingdom' },
  GB: { label: 'United Kingdom', mapName: 'United Kingdom' },
  TR: { label: 'Turkey', mapName: 'Turkey' },
  MO: { label: 'Macau', mapName: 'Macao' },
  HK: { label: 'Hong Kong', mapName: 'Hong Kong' },
  TW: { label: 'Taiwan', mapName: 'Taiwan' },
  KR: { label: 'South Korea', mapName: 'South Korea' },
  CZ: { label: 'Czechia', mapName: 'Czechia' },
  RU: { label: 'Russia', mapName: 'Russia' }
}

const ALIAS_TO_CODE: Record<string, string> = {
  UK: 'GB',
  USA: 'US',
  CHN: 'CN',
  HKG: 'HK',
  JPN: 'JP',
  SGP: 'SG',
  DEU: 'DE',
  FRA: 'FR',
  NLD: 'NL',
  CAN: 'CA',
  AUS: 'AU',
  KOR: 'KR',
  TWN: 'TW',
  中国: 'CN',
  香港: 'HK',
  台湾: 'TW',
  日本: 'JP',
  新加坡: 'SG',
  美国: 'US',
  德国: 'DE',
  英国: 'GB',
  荷兰: 'NL',
  法国: 'FR',
  韩国: 'KR',
  俄罗斯: 'RU',
  加拿大: 'CA',
  澳大利亚: 'AU'
}

const displayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null

export function normalizeRegionCode(region?: string): string {
  const raw = String(region || '').trim()
  if (!raw) return 'xx'
  const upper = raw.toUpperCase()
  if (ALIAS_TO_CODE[upper]) return ALIAS_TO_CODE[upper]
  if (ALIAS_TO_CODE[raw]) return ALIAS_TO_CODE[raw]
  if (/^[A-Z]{2}$/.test(upper)) return upper
  return raw.toLowerCase()
}

function resolveRegionMeta(region?: string): { key: string; label: string; mapName: string; flagCode: string } | null {
  const code = normalizeRegionCode(region)
  if (!code || code === 'xx' || code === 'UN' || !/^[A-Z]{2}$/.test(code)) return null
  const ov = REGION_OVERRIDES[code]
  const display = displayNames?.of(code)?.trim()
  const label = ov?.label ?? display ?? code
  const mapName = ov?.mapName ?? display ?? code
  return { key: code, label, mapName, flagCode: code }
}

function getStatus(online: number, offline: number): RegionStatus {
  if (online === 0) return 'offline'
  if (offline === 0) return 'online'
  return 'partial'
}

export function buildMapViewSummary(servers: Server[]): MapViewSummary {
  const regionMap = new Map<string, MapRegionSummary>()
  const unmappedNodes: Server[] = []
  let onlineNodes = 0

  for (const s of servers) {
    const on = isServerOnline(s)
    if (on) onlineNodes++
    const meta = resolveRegionMeta(s.region)
    if (!meta) {
      unmappedNodes.push(s)
      continue
    }
    const existing = regionMap.get(meta.key)
    if (existing) {
      existing.nodes.push(s)
      existing.total += 1
      if (on) existing.online += 1
      else existing.offline += 1
      existing.status = getStatus(existing.online, existing.offline)
    } else {
      regionMap.set(meta.key, {
        key: meta.key,
        label: meta.label,
        mapName: meta.mapName,
        flagCode: meta.flagCode,
        total: 1,
        online: on ? 1 : 0,
        offline: on ? 0 : 1,
        status: on ? 'online' : 'offline',
        nodes: [s]
      })
    }
  }

  const regions = Array.from(regionMap.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total
    if (b.online !== a.online) return b.online - a.online
    return a.label.localeCompare(b.label)
  })

  return {
    regions,
    totalNodes: servers.length,
    onlineNodes,
    offlineNodes: servers.length - onlineNodes,
    unmappedNodes
  }
}
