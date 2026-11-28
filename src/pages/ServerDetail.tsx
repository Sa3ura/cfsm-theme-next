import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Cpu, HardDrive, Network, Server as ServerIcon } from 'lucide-react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import type { HistoryMetricRow, Server } from '@/types/cfsm'
import { useApp } from '@/contexts/AppContext'
import { fetchServerDetail, fetchServerHistory } from '@/services/cfsmApi'
import { CfsmWsManager, mergeServerMetrics } from '@/services/wsManager'
import { WsTimeoutModal } from '@/components/WsTimeoutModal'
import { Badge, Button, Card } from '@/components/ui/Primitives'
import { getApiBases, getPublicAssetUrl } from '@/utils/config'
import { getOSImagePath } from '@/utils/osIcon'
import { normalizeRegionCode } from '@/utils/mapRegions'
import {
  ALLOWED_HISTORY_HOURS,
  formatBytes,
  formatMB,
  formatSpeed,
  formatUptime,
  getCarrierDefinitions,
  getMonthlyTrafficUsed,
  hasValidDiskIo,
  isServerOnline,
  isTruthyFlag,
  parseGpuInfo,
  resolveLossTriState,
  resolvePingTriState,
  type AllowedHours
} from '@/utils/metrics'

const HOUR_LABELS: Record<AllowedHours, string> = {
  0.167: '10m',
  0.5: '30m',
  1: '1h',
  6: '6h',
  12: '12h',
  24: '24h',
  48: '48h',
  96: '96h',
  168: '7d'
}

export function ServerDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { primaryConfig, isLoggedIn, turnstileEnabled, theme, t, markUnauthorized, markTurnstileRequired } = useApp()

  const apiBase = ((location.state as { baseUrl?: string } | null)?.baseUrl) || getApiBases()[0]

  const [server, setServer] = useState<Server | null>(null)
  const [history, setHistory] = useState<HistoryMetricRow[]>([])
  const [hours, setHours] = useState<AllowedHours>(0.167)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [focusCarrier, setFocusCarrier] = useState<string>('ALL')
  const [wsTimedOut, setWsTimedOut] = useState(false)
  const wsRef = useRef<CfsmWsManager | null>(null)

  const loadDetail = useCallback(async () => {
    if (!id) return null
    const res = await fetchServerDetail(id, apiBase, turnstileEnabled, {
      onUnauthorized: markUnauthorized,
      onForbidden: markTurnstileRequired
    })
    if (res.error || !res.data) {
      setErrorMsg(res.error || 'Server not found')
      setLoading(false)
      return null
    }
    const srv: Server = { ...res.data, _apiBase: apiBase }
    setServer(srv)
    setErrorMsg(null)
    setLoading(false)
    return srv
  }, [apiBase, id, markTurnstileRequired, markUnauthorized, turnstileEnabled])

  const loadHistory = useCallback(
    async (targetHours: AllowedHours) => {
      if (!id) return
      try {
        const res = await fetchServerHistory(id, targetHours, apiBase, turnstileEnabled, {
          onUnauthorized: markUnauthorized,
          onForbidden: markTurnstileRequired
        })
        if (res.error) {
          setHistoryError(res.message || res.error)
          return
        }
        setHistoryError(null)
        setHistory(Array.isArray(res.data) ? res.data : [])
      } catch (err) {
        setHistoryError(err instanceof Error ? err.message : 'Failed to load history')
      }
    },
    [apiBase, id, markTurnstileRequired, markUnauthorized, turnstileEnabled]
  )

  useEffect(() => {
    let active = true
    setLoading(true)
    const manager = new CfsmWsManager({
      onBatchFlush: (_base, map) => {
        const patch = map.get(id)
        if (!patch) return
        setServer(prev => (prev ? mergeServerMetrics(prev, patch) : prev))
      },
      onTimeoutReached: () => setWsTimedOut(true),
      onVisibilityRestored: async () => {
        await loadDetail()
      }
    })
    wsRef.current = manager

    Promise.all([loadDetail(), loadHistory(hours)]).then(([srv]) => {
      if (!active || !srv) return
      manager.start([{ baseUrl: apiBase, scope: 'single', ids: [id], serverId: id }], primaryConfig?.frontend_ws_timeout_minutes || 0)
    })

    return () => {
      active = false
      manager.stop()
      wsRef.current = null
    }
    // Only run on server id/apiBase change; hour changes trigger loadHistory only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, apiBase])

  const handleHoursChange = (h: AllowedHours) => {
    if (h > 24 && !isLoggedIn) return
    setHours(h)
    void loadHistory(h)
  }

  const carriers = useMemo(() => {
    if (!server) return []
    return getCarrierDefinitions(primaryConfig).filter(c => {
      const val = server[c.pingField] as number | null | false | undefined
      if (val !== false && val !== undefined) return true
      return history.some(row => {
        const hv = row[c.pingField] as number | null | false | undefined
        return hv !== false && hv !== undefined
      })
    })
  }, [history, primaryConfig, server])

  const chartRows = useMemo(() => {
    if (!server) return []
    return history.map(row => {
      const ramPct = server.ram_total > 0 && typeof row.ram_used === 'number' ? +(row.ram_used / server.ram_total * 100).toFixed(1) : null
      const maxLoss = carriers.reduce((mx, c) => {
        const lv = row[c.lossField] as number | null | false | undefined
        if (lv === null) return 100
        return typeof lv === 'number' && lv > mx ? lv : mx
      }, 0)
      return {
        ...row,
        timeLabel: new Date(row.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        ramPct,
        rxMbps: typeof row.net_in_speed === 'number' ? +(row.net_in_speed / (1024 * 1024)).toFixed(2) : null,
        txMbps: typeof row.net_out_speed === 'number' ? +(row.net_out_speed / (1024 * 1024)).toFixed(2) : null,
        diskReadMbps: row.disk ? +(row.disk.read_bps / (1024 * 1024)).toFixed(2) : null,
        diskWriteMbps: row.disk ? +(row.disk.write_bps / (1024 * 1024)).toFixed(2) : null,
        maxLoss
      }
    })
  }, [carriers, history, server])

  const hasDiskChart = useMemo(() => {
    return hasValidDiskIo(server?.disk) || history.some(r => hasValidDiskIo(r.disk))
  }, [history, server?.disk])

  const gpus = useMemo(() => parseGpuInfo(server?.gpu_info), [server?.gpu_info])

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-muted-foreground sm:px-6">
        {t.common.loading}
      </div>
    )
  }

  if (errorMsg || !server) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-4">
        <Button onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4" />
          {t.common.back}
        </Button>
        <Card className="p-8 text-center text-sm text-destructive">{errorMsg || 'Server not found'}</Card>
      </div>
    )
  }

  const online = isServerOnline(server)
  const regionCode = normalizeRegionCode(server.region).toLowerCase()
  const ramPct = server.ram_total > 0 ? (server.ram_used / server.ram_total) * 100 : 0
  const diskPct = server.disk_total > 0 ? (server.disk_used / server.disk_total) * 100 : 0
  const activeCarriers = focusCarrier === 'ALL' ? carriers : carriers.filter(c => c.key === focusCarrier)

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-5 sm:px-6">
      {/* Header & Allowed Hours Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button size="sm" onClick={() => navigate('/')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            {t.common.back}
          </Button>
          <div className="flex items-center gap-2">
            {regionCode && regionCode !== 'xx' && (
              <img
                src={getPublicAssetUrl(`flags/${regionCode}.svg`, server._apiBase)}
                alt={regionCode}
                className="h-4 w-6 rounded-[3px] object-cover"
                onError={e => {
                  e.currentTarget.style.display = 'none'
                }}
              />
            )}
            <img
              src={getPublicAssetUrl(getOSImagePath(server.os), server._apiBase)}
              alt={server.os}
              className="h-4 w-4 object-contain"
              onError={e => {
                e.currentTarget.style.display = 'none'
              }}
            />
            <h1 className="text-lg font-bold tracking-tight">{server.name}</h1>
            <Badge
              variant="secondary"
              className={online ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}
            >
              {online ? t.common.online : t.common.offline}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground mr-1">{t.detail.historyRange}:</span>
          {ALLOWED_HISTORY_HOURS.map(h => {
            const locked = h > 24 && !isLoggedIn
            const active = hours === h
            return (
              <button
                key={h}
                type="button"
                disabled={locked}
                title={locked ? t.detail.loginForLongRange : undefined}
                onClick={() => handleHoursChange(h)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                  locked
                    ? 'opacity-40 cursor-not-allowed border-border bg-card'
                    : active
                      ? 'border-transparent bg-primary text-primary-foreground cursor-pointer'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer'
                }`}
              >
                {HOUR_LABELS[h]}
              </button>
            )
          })}
        </div>
      </div>

      {historyError && (
        <Card className="p-3 text-xs text-destructive border-destructive/40">{historyError}</Card>
      )}

      {/* 4 Hardware / System / Network / Storage Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <Card className="p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-muted-foreground font-medium">
            <Cpu className="h-3.5 w-3.5" /> {t.detail.hardware}
          </div>
          <div className="font-semibold truncate">{server.cpu_info || '--'}</div>
          <div className="text-muted-foreground tabular-nums">
            {server.cpu_cores} {t.card.cores} · CPU {online ? `${server.cpu.toFixed(1)}%` : '--'}
          </div>
          <div className="text-muted-foreground tabular-nums">
            {t.detail.loadAvg}: {server.load_avg || '--'}
          </div>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-muted-foreground font-medium">
            <ServerIcon className="h-3.5 w-3.5" /> {t.detail.system}
          </div>
          <div className="font-semibold truncate">{server.os}</div>
          <div className="text-muted-foreground truncate">
            {t.detail.kernel}: {server.kernel_version || '--'}
          </div>
          <div className="text-muted-foreground tabular-nums">
            {t.card.uptime}: {online ? formatUptime(server.boot_time, theme.language) : '--'} · {server.arch}
          </div>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-muted-foreground font-medium">
            <Network className="h-3.5 w-3.5" /> {t.detail.network}
          </div>
          <div className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            ↑ {online ? formatSpeed(server.net_out_speed) : '0 B/s'} · ↓ {online ? formatSpeed(server.net_in_speed) : '0 B/s'}
          </div>
          <div className="text-muted-foreground tabular-nums">
            {t.detail.processes}: {server.processes} · TCP {server.tcp_conn} / UDP {server.udp_conn}
          </div>
          <div className="flex gap-1.5 pt-0.5">
            {isTruthyFlag(server.ip_v4) && <Badge variant="outline" className="text-[10px]">IPv4</Badge>}
            {isTruthyFlag(server.ip_v6) && <Badge variant="outline" className="text-[10px]">IPv6</Badge>}
          </div>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-muted-foreground font-medium">
            <HardDrive className="h-3.5 w-3.5" /> {t.detail.storage}
          </div>
          <div className="font-semibold tabular-nums">
            {t.card.ram}: {formatMB(server.ram_used)} / {formatMB(server.ram_total)} ({ramPct.toFixed(0)}%)
          </div>
          <div className="text-muted-foreground tabular-nums">
            {t.card.disk}: {formatMB(server.disk_used)} / {formatMB(server.disk_total)} ({diskPct.toFixed(0)}%)
          </div>
          <div className="text-muted-foreground tabular-nums">
            {t.card.traffic}: {formatBytes(getMonthlyTrafficUsed(server))} / {server.traffic_limit || t.card.unlimited}
          </div>
        </Card>
      </div>

      {/* CPU/RAM & Network History Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-semibold">{t.detail.cpuRamChart}</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 10 }} minTickGap={24} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} width={34} unit="%" />
                <Tooltip contentStyle={{ backgroundColor: 'var(--popover)', borderColor: 'var(--border)', fontSize: 12 }} />
                <Line type="monotone" dataKey="cpu" name="CPU (%)" stroke="#10b981" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="ramPct" name="RAM (%)" stroke="#38bdf8" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-semibold">{t.detail.netChart}</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 10 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 10 }} width={42} unit="M" />
                <Tooltip contentStyle={{ backgroundColor: 'var(--popover)', borderColor: 'var(--border)', fontSize: 12 }} />
                <Line type="monotone" dataKey="rxMbps" name="RX (MB/s)" stroke="#38bdf8" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="txMbps" name="TX (MB/s)" stroke="#a78bfa" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Carrier Latency & Loss Combined Chart (Reuses /api/history/all) */}
      {carriers.length > 0 && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{t.detail.pingLossChart}</h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFocusCarrier('ALL')}
                className={`rounded-md border px-2 py-0.5 text-xs cursor-pointer ${
                  focusCarrier === 'ALL' ? 'bg-primary text-primary-foreground border-transparent' : 'border-border text-muted-foreground'
                }`}
              >
                {t.detail.allLines}
              </button>
              {carriers.map(c => {
                const pTri = resolvePingTriState(server[c.pingField] as number | null | false | undefined, t.common.timeout)
                const lTri = resolveLossTriState(server[c.lossField] as number | null | false | undefined, t.common.timeout)
                const act = focusCarrier === c.key
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setFocusCarrier(act ? 'ALL' : c.key)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs tabular-nums cursor-pointer ${
                      act ? 'border-primary bg-primary/10 text-foreground font-semibold' : 'border-border text-muted-foreground'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                    <span>{c.label}</span>
                    {pTri.kind !== 'hidden' && (
                      <span className={pTri.kind === 'timeout' ? 'text-rose-500' : ''}>
                        {pTri.text}
                      </span>
                    )}
                    {lTri.kind !== 'hidden' && lTri.kind !== 'timeout' && (
                      <span className="opacity-75">({lTri.text})</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 10 }} minTickGap={24} />
                <YAxis yAxisId="ping" tick={{ fontSize: 10 }} width={40} unit="ms" />
                <YAxis yAxisId="loss" orientation="right" domain={[0, 100]} tick={{ fontSize: 10 }} width={36} unit="%" />
                <Tooltip contentStyle={{ backgroundColor: 'var(--popover)', borderColor: 'var(--border)', fontSize: 12 }} />
                <Bar yAxisId="loss" dataKey="maxLoss" name={`${t.card.loss} (%)`} fill="#f43f5e" opacity={0.32} barSize={6} />
                {activeCarriers.map(c => (
                  <Line
                    key={c.key}
                    yAxisId="ping"
                    type="monotone"
                    dataKey={c.pingField}
                    name={`${c.label} (ms)`}
                    stroke={c.color}
                    strokeWidth={2}
                    dot={false}
                    connectNulls={false}
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Conditional Disk IO & GPU Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {hasDiskChart ? (
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{t.detail.diskIo}</h3>
              {server.disk && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  await {server.disk.await_ms}ms · util {server.disk.util}% · IOPS {server.disk.read_iops}/{server.disk.write_iops}
                </span>
              )}
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 10 }} minTickGap={24} />
                  <YAxis tick={{ fontSize: 10 }} width={40} unit="M" />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--popover)', borderColor: 'var(--border)', fontSize: 12 }} />
                  <Line type="monotone" dataKey="diskReadMbps" name="Read (MB/s)" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="diskWriteMbps" name="Write (MB/s)" stroke="#38bdf8" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        ) : (
          <Card className="p-4 flex items-center text-xs text-muted-foreground">{t.detail.noDiskIo}</Card>
        )}

        {gpus.length > 0 && (
          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-semibold">{t.detail.gpuLoad}</h3>
            <div className="space-y-3">
              {gpus.map(g => {
                const util = Number(g.info || 0)
                return (
                  <div key={g.id} className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="font-medium">{g.name}</span>
                      <span className="font-bold">{g.info === null ? '--' : `${util.toFixed(1)}%`}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${Math.min(100, Math.max(0, util))}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        )}
      </div>

      <WsTimeoutModal
        open={wsTimedOut}
        onContinue={() => {
          setWsTimedOut(false)
          wsRef.current?.resumeAfterTimeout()
        }}
        onStayStatic={() => setWsTimedOut(false)}
      />
    </div>
  )
}
