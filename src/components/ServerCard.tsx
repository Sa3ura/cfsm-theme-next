import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, Cpu, HardDrive, MemoryStick } from 'lucide-react'
import type { Server } from '@/types/cfsm'
import { useApp } from '@/contexts/AppContext'
import { Badge, Card } from '@/components/ui/Primitives'
import { AdaptiveChart } from '@/components/AdaptiveChart'
import {
  formatBytes,
  formatMB,
  formatPriceText,
  formatSpeed,
  formatUptime,
  getCarrierDefinitions,
  getMonthlyTrafficUsed,
  isServerOnline,
  isTruthyFlag,
  parseGpuInfo,
  parseTags,
  parseTrafficLimitBytes,
  resolveLossTriState,
  resolvePingTriState
} from '@/utils/metrics'
import { getPublicAssetUrl } from '@/utils/config'
import { getOSImagePath } from '@/utils/osIcon'
import { normalizeRegionCode } from '@/utils/mapRegions'

interface ServerCardProps {
  server: Server
}

export function ServerCard({ server }: ServerCardProps) {
  const navigate = useNavigate()
  const { primaryConfig, theme, t } = useApp()
  const online = isServerOnline(server)
  const regionCode = normalizeRegionCode(server.region).toLowerCase()
  const ramPct = server.ram_total > 0 ? (server.ram_used / server.ram_total) * 100 : 0
  const diskPct = server.disk_total > 0 ? (server.disk_used / server.disk_total) * 100 : 0
  const tfUsed = getMonthlyTrafficUsed(server)
  const tfLimit = parseTrafficLimitBytes(server.traffic_limit)
  const tfPct = tfLimit > 0 ? Math.min(100, (tfUsed / tfLimit) * 100) : 0

  const sysCfg = server.sysConfig || {}
  const showPrice = sysCfg.show_price !== false
  const showExpire = sysCfg.show_expire !== false
  const showTf = sysCfg.show_tf !== false
  const showThreeNet = sysCfg.show_three_net_details === true

  const priceText = showPrice ? formatPriceText(server, theme.language) : null
  const gpus = useMemo(() => parseGpuInfo(server.gpu_info), [server.gpu_info])
  const tags = useMemo(() => parseTags(server.tags), [server.tags])

  const carriers = useMemo(() => {
    return getCarrierDefinitions(primaryConfig).filter(c => {
      const p = server[c.pingField] as number | null | false | undefined
      return p !== false && p !== undefined
    })
  }, [primaryConfig, server])

  const primaryCarriers = useMemo(() => carriers.filter(c => c.isPrimaryWindow), [carriers])
  const [activeCarrierKey, setActiveCarrierKey] = useState<'ct' | 'cu' | 'cm' | 'bd'>('ct')

  const effectiveCarrier = useMemo(() => {
    const found = primaryCarriers.find(c => c.key === activeCarrierKey)
    return (found || primaryCarriers[0]) ?? null
  }, [activeCarrierKey, primaryCarriers])

  const hasWindow = showThreeNet && Array.isArray(server.ping) && server.ping.length > 0 && effectiveCarrier !== null
  const pingPts = hasWindow ? server.ping! : []
  const lossPts = hasWindow && Array.isArray(server.loss) ? server.loss : []

  const openDetail = () => {
    navigate(`/server/${encodeURIComponent(server.id)}`, {
      state: { baseUrl: server._apiBase }
    })
  }

  const expireLabel = useMemo(() => {
    if (!showExpire || !server.expire_date) return null
    const diff = Math.ceil((new Date(server.expire_date).getTime() - Date.now()) / 86400000)
    if (!Number.isFinite(diff)) return server.expire_date
    if (diff < 0) return t.common.expired
    return `${diff} ${t.common.daysLeft}`
  }, [server.expire_date, showExpire, t.common.daysLeft, t.common.expired])

  const headerFlags = (
    <div className="flex items-center gap-2 min-w-0">
      {regionCode && regionCode !== 'xx' && (
        <img
          src={getPublicAssetUrl(`flags/${regionCode}.svg`, server._apiBase)}
          alt={regionCode}
          className="h-4 w-6 rounded-[3px] object-cover shrink-0 border border-border/40"
          onError={e => {
            e.currentTarget.style.display = 'none'
          }}
        />
      )}
      <img
        src={getPublicAssetUrl(getOSImagePath(server.os), server._apiBase)}
        alt={server.os}
        className="h-4 w-4 object-contain shrink-0"
        onError={e => {
          e.currentTarget.style.display = 'none'
        }}
      />
      <div className="min-w-0">
        <h3 className="text-sm font-semibold tracking-tight truncate">{server.name}</h3>
        <div className="text-[11px] text-muted-foreground truncate tabular-nums">
          {server.os} · {server.arch} · {server.cpu_cores} {t.card.cores}
        </div>
      </div>
    </div>
  )

  const statusPill = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium shrink-0 ${
        online
          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-emerald-500' : 'bg-rose-500'}`} />
      {online ? t.common.online : t.common.offline}
    </span>
  )

  const bottomBadges = (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      {isTruthyFlag(server.ip_v4) && (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-emerald-500/35 text-emerald-600 dark:text-emerald-400">
          V4
        </Badge>
      )}
      {isTruthyFlag(server.ip_v6) && (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-sky-500/35 text-sky-600 dark:text-sky-400">
          V6
        </Badge>
      )}
      {priceText && (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 tabular-nums">
          {priceText}
        </Badge>
      )}
      {expireLabel && (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 tabular-nums">
          {expireLabel}
        </Badge>
      )}
      {gpus.length > 0 && (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-amber-500/15 text-amber-600 dark:text-amber-400">
          {gpus.length > 1 ? `${gpus.length}×GPU` : gpus[0].name}
        </Badge>
      )}
      {tags.slice(0, 3).map(tag => (
        <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0">
          {tag}
        </Badge>
      ))}
    </div>
  )

  // Compact / Minimal layout variants
  if (theme.cardLayout === 'minimal' || theme.cardLayout === 'compact') {
    return (
      <Card
        onClick={openDetail}
        className={`p-3.5 cursor-pointer transition-all hover:border-primary/40 flex flex-col justify-between gap-2.5 ${
          online ? '' : 'opacity-75'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          {headerFlags}
          {statusPill}
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2 text-xs tabular-nums">
          <div>
            <div className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Cpu className="h-3 w-3" /> {t.card.cpu}
            </div>
            <div className="font-bold mt-0.5">{online ? `${server.cpu.toFixed(1)}%` : '--'}</div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground flex items-center gap-1">
              <MemoryStick className="h-3 w-3" /> {t.card.ram}
            </div>
            <div className="font-bold mt-0.5">{online ? `${ramPct.toFixed(0)}%` : '--'}</div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground flex items-center gap-1">
              <HardDrive className="h-3 w-3" /> {t.card.disk}
            </div>
            <div className="font-bold mt-0.5">{`${diskPct.toFixed(0)}%`}</div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs tabular-nums">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
              <ArrowUp className="h-3 w-3" /> {online ? formatSpeed(server.net_out_speed) : '0 B/s'}
            </span>
            <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-medium">
              <ArrowDown className="h-3 w-3" /> {online ? formatSpeed(server.net_in_speed) : '0 B/s'}
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground">{online ? formatUptime(server.boot_time, theme.language) : '--'}</span>
        </div>

        {bottomBadges}
      </Card>
    )
  }

  // Classic / Modern / Detailed layouts with AdaptiveCharts + komari-next Dual Quality Bars
  const maxPingInWindow = pingPts.reduce((mx, pt) => {
    if (!effectiveCarrier) return mx
    const v = pt[effectiveCarrier.key as 'ct' | 'cu' | 'cm' | 'bd']
    return typeof v === 'number' && v > mx ? v : mx
  }, 40)

  return (
    <Card
      onClick={openDetail}
      className={`p-4 cursor-pointer transition-all hover:border-primary/40 flex flex-col justify-between gap-3 ${
        online ? '' : 'opacity-75'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          {headerFlags}
          {statusPill}
        </div>

        {/* 3 Adaptive Resource Charts */}
        <div className="grid grid-cols-3 gap-1 py-1">
          <AdaptiveChart
            value={online ? server.cpu : 0}
            label={t.card.cpu}
            subLabel={online ? `${server.cpu.toFixed(1)}%` : '--'}
          />
          <AdaptiveChart
            value={online ? ramPct : 0}
            label={t.card.ram}
            subLabel={theme.showRamDiskTotal ? `${formatMB(server.ram_used)}/${formatMB(server.ram_total)}` : formatMB(server.ram_used)}
          />
          <AdaptiveChart
            value={diskPct}
            label={t.card.disk}
            subLabel={theme.showRamDiskTotal ? `${formatMB(server.disk_used)}/${formatMB(server.disk_total)}` : formatMB(server.disk_used)}
          />
        </div>

        {/* Speed & Monthly Traffic Table */}
        <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5 space-y-1.5 text-xs tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{t.card.netSpeed}</span>
            <div className="flex items-center gap-3 font-medium">
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <ArrowUp className="h-3 w-3" /> {online ? formatSpeed(server.net_out_speed) : '0 B/s'}
              </span>
              <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                <ArrowDown className="h-3 w-3" /> {online ? formatSpeed(server.net_in_speed) : '0 B/s'}
              </span>
            </div>
          </div>

          {showTf && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t.card.traffic}</span>
                <span className="font-medium">
                  {formatBytes(tfUsed)} / {server.traffic_limit || t.card.unlimited}
                </span>
              </div>
              {tfLimit > 0 && (
                <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${tfPct.toFixed(1)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {theme.cardLayout === 'detailed' && (
            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
              <span>{t.card.uptime}: {online ? formatUptime(server.boot_time, theme.language) : '--'}</span>
              <span>Load: {server.load_avg || '--'}</span>
            </div>
          )}
        </div>

        {/* Ping & Loss 20-bar window (strictly from /api/servers ping[]/loss[]; never fetches history!) */}
        {showThreeNet && carriers.length > 0 && (
          <div
            className="rounded-lg border border-border/60 bg-muted/20 p-2.5 space-y-2"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-muted-foreground">{t.card.pingStats}</span>
              <div className="flex flex-wrap gap-1">
                {primaryCarriers.map(c => {
                  const act = effectiveCarrier?.key === c.key
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setActiveCarrierKey(c.key as 'ct' | 'cu' | 'cm' | 'bd')}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                        act ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {c.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {theme.cardDesign === 'quality-bars' && hasWindow && effectiveCarrier ? (
              <div className="grid grid-cols-2 gap-2">
                {/* Latency 20 bars */}
                <div className="rounded border border-border/50 bg-background/60 p-1.5">
                  <div className="flex items-center justify-between text-[10px] mb-1 tabular-nums">
                    <span className="text-muted-foreground">{t.card.latency}</span>
                    {(() => {
                      const tri = resolvePingTriState(server[effectiveCarrier.pingField] as number | null | false | undefined, t.common.timeout)
                      if (tri.kind === 'hidden') return null
                      return (
                        <span className={tri.kind === 'timeout' ? 'text-rose-500 font-semibold' : 'font-semibold'}>
                          {tri.text}
                        </span>
                      )
                    })()}
                  </div>
                  <div className="grid grid-cols-20 gap-[2px] h-5 items-end" style={{ gridTemplateColumns: 'repeat(20, minmax(0, 1fr))' }}>
                    {pingPts.map((pt, idx) => {
                      const v = pt[effectiveCarrier.key as 'ct' | 'cu' | 'cm' | 'bd']
                      const timeStr = new Date(pt.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      if (v === false || v === undefined) {
                        return <div key={idx} className="h-1 rounded-[1px] bg-muted/60" />
                      }
                      if (v === null) {
                        return <div key={idx} title={`${timeStr}: ${t.common.timeout}`} className="h-full rounded-[1px] bg-rose-500/80" />
                      }
                      const hPct = Math.max(20, Math.min(100, Math.round((v / maxPingInWindow) * 100)))
                      return (
                        <div
                          key={idx}
                          title={`${timeStr}: ${v}ms`}
                          className="rounded-[1px] bg-amber-500"
                          style={{ height: `${hPct}%` }}
                        />
                      )
                    })}
                  </div>
                </div>

                {/* Loss 20 bars */}
                <div className="rounded border border-border/50 bg-background/60 p-1.5">
                  <div className="flex items-center justify-between text-[10px] mb-1 tabular-nums">
                    <span className="text-muted-foreground">{t.card.loss}</span>
                    {(() => {
                      const tri = resolveLossTriState(server[effectiveCarrier.lossField] as number | null | false | undefined, t.common.timeout)
                      if (tri.kind === 'hidden') return null
                      return (
                        <span className={tri.kind === 'timeout' ? 'text-rose-500 font-semibold' : 'font-semibold'}>
                          {tri.text}
                        </span>
                      )
                    })()}
                  </div>
                  <div className="grid grid-cols-20 gap-[2px] h-5 items-end" style={{ gridTemplateColumns: 'repeat(20, minmax(0, 1fr))' }}>
                    {pingPts.map((pt, idx) => {
                      const lv = lossPts[idx]?.[effectiveCarrier.key as 'ct' | 'cu' | 'cm' | 'bd']
                      const timeStr = new Date(pt.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      if (lv === false || lv === undefined) {
                        return <div key={idx} className="h-1 rounded-[1px] bg-muted/60" />
                      }
                      if (lv === null) {
                        return <div key={idx} title={`${timeStr}: ${t.common.timeout}`} className="h-full rounded-[1px] bg-rose-500/80" />
                      }
                      const col = lv === 0 ? 'bg-emerald-500' : lv < 5 ? 'bg-amber-500' : 'bg-rose-500'
                      return (
                        <div
                          key={idx}
                          title={`${timeStr}: ${lv}%`}
                          className={`h-full rounded-[1px] ${col}`}
                        />
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 text-[11px] tabular-nums">
                {carriers.map(c => {
                  const pTri = resolvePingTriState(server[c.pingField] as number | null | false | undefined, t.common.timeout)
                  const lTri = resolveLossTriState(server[c.lossField] as number | null | false | undefined, t.common.timeout)
                  if (pTri.kind === 'hidden') return null
                  return (
                    <span key={c.key} className="inline-flex items-center gap-1 rounded bg-background/70 px-1.5 py-0.5">
                      <span className="text-muted-foreground">{c.label}:</span>
                      <span className={pTri.kind === 'timeout' ? 'text-rose-500 font-semibold' : 'font-semibold'}>
                        {pTri.text}
                      </span>
                      {lTri.kind !== 'hidden' && lTri.kind !== 'timeout' && (
                        <span className="text-muted-foreground">({lTri.text})</span>
                      )}
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {bottomBadges}
    </Card>
  )
}
