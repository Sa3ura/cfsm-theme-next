import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LayoutGrid, List, Search, X } from 'lucide-react'
import type { Server, ServerStats } from '@/types/cfsm'
import { useApp } from '@/contexts/AppContext'
import { fetchAllServers } from '@/services/cfsmApi'
import { CfsmWsManager, mergeServerMetrics, type WsConnectionTarget } from '@/services/wsManager'
import { StatusCards } from '@/components/StatusCards'
import { NodeMapView } from '@/components/NodeMapView'
import { ServerCard } from '@/components/ServerCard'
import { ServerTable } from '@/components/ServerTable'
import { WsTimeoutModal } from '@/components/WsTimeoutModal'
import { Button, Card } from '@/components/ui/Primitives'
import { buildMapViewSummary, normalizeRegionCode } from '@/utils/mapRegions'
import { isServerOnline } from '@/utils/metrics'

interface DashboardProps {
  onServersLoaded?: (servers: Server[]) => void
}

export function Dashboard({ onServersLoaded }: DashboardProps) {
  const {
    primaryConfig,
    turnstileEnabled,
    theme,
    t,
    updateThemeOption,
    markUnauthorized,
    markTurnstileRequired
  } = useApp()

  const [servers, setServers] = useState<Server[]>([])
  const [baseStats, setBaseStats] = useState<ServerStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState<string>('ALL')
  const [regionFilter, setRegionFilter] = useState<string | null>(null)
  const [wsTimedOut, setWsTimedOut] = useState(false)
  const wsRef = useRef<CfsmWsManager | null>(null)
  const hasLoadedOnceRef = useRef(false)

  const buildTargets = useCallback((list: Server[]): WsConnectionTarget[] => {
    const byBase = new Map<string, string[]>()
    for (const s of list) {
      const base = s._apiBase || ''
      const arr = byBase.get(base) || []
      arr.push(s.id)
      byBase.set(base, arr)
    }
    const targets: WsConnectionTarget[] = []
    for (const [baseUrl, ids] of byBase.entries()) {
      targets.push({ baseUrl, scope: 'all', ids })
    }
    return targets
  }, [])

  const loadServers = useCallback(async () => {
    try {
      const res = await fetchAllServers(turnstileEnabled, {
        onUnauthorized: markUnauthorized,
        onForbidden: markTurnstileRequired
      })

      const firstErr = res.perBase.find(b => b.error && !b.data)
      if (res.servers.length === 0 && firstErr) {
        setErrorMsg(firstErr.error || 'Failed to load servers')
        setLoading(false)
        return []
      }

      setErrorMsg(null)
      setServers(res.servers)
      onServersLoaded?.(res.servers)

      // Aggregate backend-provided stats across apiBases
      const agg: ServerStats = {
        total: 0,
        online: 0,
        offline: 0,
        globalSpeedIn: 0,
        globalSpeedOut: 0,
        globalNetTx: 0,
        globalNetRx: 0
      }
      let hasStats = false
      for (const b of res.perBase) {
        if (b.data?.stats) {
          hasStats = true
          agg.total += Number(b.data.stats.total || 0)
          agg.online += Number(b.data.stats.online || 0)
          agg.offline += Number(b.data.stats.offline || 0)
          agg.globalSpeedIn += Number(b.data.stats.globalSpeedIn || 0)
          agg.globalSpeedOut += Number(b.data.stats.globalSpeedOut || 0)
          agg.globalNetTx += Number(b.data.stats.globalNetTx || 0)
          agg.globalNetRx += Number(b.data.stats.globalNetRx || 0)
        }
      }
      setBaseStats(hasStats ? agg : null)
      setLoading(false)
      return res.servers
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load servers')
      setLoading(false)
      return []
    }
  }, [markTurnstileRequired, markUnauthorized, onServersLoaded, turnstileEnabled])

  useEffect(() => {
    let active = true
    const manager = new CfsmWsManager({
      onBatchFlush: (baseUrl, latestByServerId) => {
        setServers(prev => {
          let changed = false
          const next = prev.map(s => {
            if ((s._apiBase || '') !== baseUrl) return s
            const patch = latestByServerId.get(s.id)
            if (!patch) return s
            changed = true
            return mergeServerMetrics(s, patch)
          })
          if (changed) onServersLoaded?.(next)
          return changed ? next : prev
        })
      },
      onTimeoutReached: () => setWsTimedOut(true),
      onVisibilityRestored: async () => {
        await loadServers()
      }
    })
    wsRef.current = manager

    if (!hasLoadedOnceRef.current) {
      hasLoadedOnceRef.current = true
      loadServers().then(loaded => {
        if (!active || !loaded.length) return
        manager.start(buildTargets(loaded), primaryConfig?.frontend_ws_timeout_minutes || 0)
      })
    }

    return () => {
      active = false
      manager.stop()
      wsRef.current = null
    }
  }, [buildTargets, loadServers, onServersLoaded, primaryConfig?.frontend_ws_timeout_minutes])

  const liveStats: ServerStats = useMemo(() => {
    if (!servers.length && baseStats) return baseStats
    let online = 0
    let offline = 0
    let globalSpeedIn = 0
    let globalSpeedOut = 0
    let globalNetRx = 0
    let globalNetTx = 0
    for (const s of servers) {
      if (isServerOnline(s)) {
        online++
        globalSpeedIn += Number(s.net_in_speed || 0)
        globalSpeedOut += Number(s.net_out_speed || 0)
      } else {
        offline++
      }
      globalNetRx += Number(s.net_rx_monthly || 0)
      globalNetTx += Number(s.net_tx_monthly || 0)
    }
    return {
      total: baseStats && servers.length === 0 ? baseStats.total : servers.length,
      online: baseStats && servers.length === 0 ? baseStats.online : online,
      offline: baseStats && servers.length === 0 ? baseStats.offline : offline,
      globalSpeedIn,
      globalSpeedOut,
      globalNetRx,
      globalNetTx
    }
  }, [baseStats, servers])

  const mapSummary = useMemo(() => buildMapViewSummary(servers), [servers])

  const groups = useMemo(() => {
    const set = new Set<string>()
    for (const s of servers) {
      if (s.server_group) set.add(s.server_group)
    }
    return ['ALL', ...Array.from(set)]
  }, [servers])

  const filteredServers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return servers.filter(s => {
      if (groupFilter !== 'ALL' && s.server_group !== groupFilter) return false
      if (regionFilter && normalizeRegionCode(s.region) !== regionFilter) return false
      if (!q) return true
      return `${s.name} ${s.region} ${s.tags} ${s.os} ${s.server_group}`.toLowerCase().includes(q)
    })
  }, [groupFilter, regionFilter, search, servers])

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-muted-foreground sm:px-6">
        {t.common.loading}
      </div>
    )
  }

  if (errorMsg && servers.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Card className="p-8 text-center space-y-3">
          <div className="text-sm font-medium text-destructive">{errorMsg}</div>
          <Button onClick={() => void loadServers()}>{t.common.retry}</Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-5 sm:px-6">
      <StatusCards stats={liveStats} regionCount={mapSummary.regions.length} />

      {theme.statusCardsVisibility.mapView && servers.length > 0 && (
        <NodeMapView
          servers={servers}
          selectedRegion={regionFilter}
          onSelectRegion={setRegionFilter}
        />
      )}

      {/* Search, View Switch & Group Filters */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t.common.searchPlaceholder}
              className="h-9 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div className="flex items-center gap-2">
            {regionFilter && (
              <Button size="sm" variant="outline" onClick={() => setRegionFilter(null)}>
                {regionFilter}
                <X className="h-3.5 w-3.5" />
              </Button>
            )}

            <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
              <button
                type="button"
                onClick={() => updateThemeOption('nodeViewMode', 'grid')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  theme.nodeViewMode === 'grid' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                {t.common.grid}
              </button>
              <button
                type="button"
                onClick={() => updateThemeOption('nodeViewMode', 'table')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  theme.nodeViewMode === 'table' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                {t.common.table}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {groups.map(g => {
              const active = groupFilter === g
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`rounded-lg border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-transparent bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {g === 'ALL' ? t.common.all : g}
                </button>
              )
            })}
          </div>

          <div className="text-xs text-muted-foreground tabular-nums">
            {filteredServers.length} {t.common.servers}
          </div>
        </div>
      </section>

      {/* Server List / Grid */}
      {filteredServers.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">{t.common.empty}</Card>
      ) : theme.nodeViewMode === 'table' ? (
        <ServerTable servers={filteredServers} />
      ) : (
        <section
          className="grid gap-4"
          style={{
            gridTemplateColumns:
              theme.cardLayout === 'minimal' || theme.cardLayout === 'compact'
                ? 'repeat(auto-fill, minmax(260px, 1fr))'
                : 'repeat(auto-fill, minmax(330px, 1fr))'
          }}
        >
          {filteredServers.map(s => (
            <ServerCard key={s._uid || s.id} server={s} />
          ))}
        </section>
      )}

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
