import type { DiskIoMetrics, GpuItem, Server, SiteConfig } from '@/types/cfsm'

export const ONLINE_THRESHOLD_MS = 5 * 60 * 1000
export const ALLOWED_HISTORY_HOURS = [0.167, 0.5, 1, 6, 12, 24, 48, 96, 168] as const

export type AllowedHours = (typeof ALLOWED_HISTORY_HOURS)[number]

export function isAllowedHours(val: number): val is AllowedHours {
  return (ALLOWED_HISTORY_HOURS as readonly number[]).includes(val)
}

export function isServerOnline(server: Pick<Server, 'last_updated' | 'is_online'>): boolean {
  if (typeof server.is_online === 'boolean') {
    const ts = Number(server.last_updated || 0)
    if (ts > 0) return Date.now() - ts < ONLINE_THRESHOLD_MS
    return server.is_online
  }
  return Date.now() - Number(server.last_updated || 0) < ONLINE_THRESHOLD_MS
}

export function isTruthyFlag(val: unknown): boolean {
  return val === '1' || val === 1 || val === true
}

export function formatSpeed(bytesPerSec: number): string {
  const v = Math.max(0, Number(bytesPerSec || 0))
  if (v < 1024) return `${v.toFixed(0)} B/s`
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB/s`
  if (v < 1024 * 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(2)} MB/s`
  return `${(v / (1024 * 1024 * 1024)).toFixed(2)} GB/s`
}

export function formatBytes(bytes: number): string {
  const v = Math.max(0, Number(bytes || 0))
  if (v < 1024) return `${v.toFixed(0)} B`
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB`
  if (v < 1024 * 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(1)} MB`
  if (v < 1024 * 1024 * 1024 * 1024) return `${(v / (1024 * 1024 * 1024)).toFixed(2)} GB`
  return `${(v / (1024 * 1024 * 1024 * 1024)).toFixed(2)} TB`
}

export function formatMB(mb: number): string {
  const v = Math.max(0, Number(mb || 0))
  if (v >= 1024) {
    const gb = v / 1024
    return `${gb.toFixed(gb >= 100 ? 0 : 1)} GB`
  }
  return `${Math.round(v)} MB`
}

export function formatUptime(bootTime: string | number, lang: 'zh' | 'en' = 'zh'): string {
  const bt = Number(bootTime || 0)
  if (!bt || bt <= 0) return '--'
  // Support both seconds and milliseconds epoch defensively
  const ms = bt < 1e12 ? bt * 1000 : bt
  const diff = Math.max(0, Date.now() - ms)
  const days = Math.floor(diff / 86400000)
  const hrs = Math.floor((diff % 86400000) / 3600000)
  const mins = Math.floor((diff % 3600000) / 60000)
  if (lang === 'zh') {
    if (days > 0) return `${days}天 ${hrs}时`
    if (hrs > 0) return `${hrs}时 ${mins}分`
    return `${mins}分`
  }
  if (days > 0) return `${days}d ${hrs}h`
  if (hrs > 0) return `${hrs}h ${mins}m`
  return `${mins}m`
}

export function parseTrafficLimitBytes(limitStr?: string): number {
  if (!limitStr) return 0
  const raw = String(limitStr).trim()
  if (/^[\d.]+$/.test(raw)) {
    // Numeric-only fallback in GB (matches built-in frontend convention)
    return parseFloat(raw) * 1024 * 1024 * 1024
  }
  const m = raw.match(/^([\d.]+)\s*(TB|GB|MB|KB|T|G|M|K)?$/i)
  if (!m) return 0
  const num = parseFloat(m[1])
  const unit = (m[2] || 'GB').toUpperCase()
  if (unit.startsWith('T')) return num * 1024 * 1024 * 1024 * 1024
  if (unit.startsWith('G')) return num * 1024 * 1024 * 1024
  if (unit.startsWith('M')) return num * 1024 * 1024
  return num * 1024
}

export function getMonthlyTrafficUsed(s: Pick<Server, 'net_rx_monthly' | 'net_tx_monthly' | 'traffic_calc_type'>): number {
  const rx = Number(s.net_rx_monthly || 0)
  const tx = Number(s.net_tx_monthly || 0)
  if (s.traffic_calc_type === 'max') return Math.max(rx, tx)
  if (s.traffic_calc_type === 'out') return tx
  if (s.traffic_calc_type === 'in') return rx
  return rx + tx
}

export function formatPriceText(
  s: Pick<Server, 'price' | 'currency' | 'billing_cycle'>,
  lang: 'zh' | 'en' = 'zh'
): string | null {
  const raw = String(s.price ?? '').trim()
  if (!raw) return null
  if (raw === '0' || raw === '-1') return lang === 'zh' ? '免费' : 'Free'
  const cyclesZh: Record<string, string> = {
    month: '月',
    monthly: '月',
    quarter: '季',
    quarterly: '季',
    half_year: '半年',
    'half-year': '半年',
    year: '年',
    yearly: '年'
  }
  const cyclesEn: Record<string, string> = {
    month: 'mo',
    monthly: 'mo',
    quarter: 'qtr',
    quarterly: 'qtr',
    half_year: '6mo',
    'half-year': '6mo',
    year: 'yr',
    yearly: 'yr'
  }
  const cKey = String(s.billing_cycle || 'month').toLowerCase()
  const cycle = lang === 'zh' ? cyclesZh[cKey] || cKey : cyclesEn[cKey] || cKey
  return `${s.currency || '¥'}${raw}/${cycle}`
}

export function parseGpuInfo(gpuInfo?: Server['gpu_info']): GpuItem[] {
  if (!gpuInfo) return []
  if (Array.isArray(gpuInfo)) return gpuInfo.filter(Boolean)
  if (typeof gpuInfo === 'string') {
    try {
      const parsed = JSON.parse(gpuInfo)
      return Array.isArray(parsed) ? parsed.filter(Boolean) : []
    } catch {
      return []
    }
  }
  return []
}

export function hasValidDiskIo(disk?: DiskIoMetrics | null): disk is DiskIoMetrics {
  if (!disk || typeof disk !== 'object') return false
  return (
    Number(disk.read_bps || 0) > 0 ||
    Number(disk.write_bps || 0) > 0 ||
    Number(disk.read_iops || 0) > 0 ||
    Number(disk.write_iops || 0) > 0 ||
    Number(disk.await_ms || 0) > 0 ||
    Number(disk.util || 0) > 0
  )
}

export type TriStateResult =
  | { kind: 'hidden' }
  | { kind: 'timeout'; text: string }
  | { kind: 'value'; value: number; text: string }

/**
 * Ping/Loss tri-state semantics per theme-develop.md:
 * - false / undefined => unconfigured / not sampled -> do not display
 * - null => probe timeout -> display "Timeout" (never hide from legend!)
 * - 0 or positive number => valid measurement -> display normally (including 0ms / 0%)
 */
export function resolvePingTriState(val: number | null | false | undefined, timeoutText = 'Timeout'): TriStateResult {
  if (val === false || val === undefined) return { kind: 'hidden' }
  if (val === null) return { kind: 'timeout', text: timeoutText }
  const num = Number(val)
  if (!Number.isFinite(num)) return { kind: 'hidden' }
  return { kind: 'value', value: num, text: `${Math.round(num)}ms` }
}

export function resolveLossTriState(val: number | null | false | undefined, timeoutText = 'Timeout'): TriStateResult {
  if (val === false || val === undefined) return { kind: 'hidden' }
  if (val === null) return { kind: 'timeout', text: timeoutText }
  const num = Number(val)
  if (!Number.isFinite(num)) return { kind: 'hidden' }
  const formatted = num % 1 === 0 ? num.toFixed(0) : num.toFixed(1)
  return { kind: 'value', value: num, text: `${formatted}%` }
}

export interface CarrierDefinition {
  key: 'ct' | 'cu' | 'cm' | 'bd' | 'node_1' | 'node_2' | 'node_3' | 'node_4'
  pingField: keyof Server
  lossField: keyof Server
  label: string
  color: string
  isPrimaryWindow: boolean
}

export function getCarrierDefinitions(config?: Partial<SiteConfig> | null): CarrierDefinition[] {
  return [
    { key: 'ct', pingField: 'ping_ct', lossField: 'loss_ct', label: config?.custom_ct_name || 'CT', color: '#38bdf8', isPrimaryWindow: true },
    { key: 'cu', pingField: 'ping_cu', lossField: 'loss_cu', label: config?.custom_cu_name || 'CU', color: '#a78bfa', isPrimaryWindow: true },
    { key: 'cm', pingField: 'ping_cm', lossField: 'loss_cm', label: config?.custom_cm_name || 'CM', color: '#34d399', isPrimaryWindow: true },
    { key: 'bd', pingField: 'ping_bd', lossField: 'loss_bd', label: config?.custom_bd_name || 'BGP', color: '#f59e0b', isPrimaryWindow: true },
    { key: 'node_1', pingField: 'ping_node_1', lossField: 'loss_node_1', label: config?.node_1_name || 'Node 1', color: '#f472b6', isPrimaryWindow: false },
    { key: 'node_2', pingField: 'ping_node_2', lossField: 'loss_node_2', label: config?.node_2_name || 'Node 2', color: '#2dd4bf', isPrimaryWindow: false },
    { key: 'node_3', pingField: 'ping_node_3', lossField: 'loss_node_3', label: config?.node_3_name || 'Node 3', color: '#fb923c', isPrimaryWindow: false },
    { key: 'node_4', pingField: 'ping_node_4', lossField: 'loss_node_4', label: config?.node_4_name || 'Node 4', color: '#60a5fa', isPrimaryWindow: false }
  ]
}

export function parseTags(tags?: string): string[] {
  if (!tags) return []
  return String(tags)
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)
}
