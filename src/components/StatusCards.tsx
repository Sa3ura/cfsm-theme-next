import { useEffect, useState } from 'react'
import { Activity, ArrowDown, ArrowUp, Clock, Globe, Zap } from 'lucide-react'
import type { ServerStats } from '@/types/cfsm'
import { useApp } from '@/contexts/AppContext'
import { Card } from '@/components/ui/Primitives'
import { formatBytes, formatSpeed } from '@/utils/metrics'

interface StatusCardsProps {
  stats: ServerStats
  regionCount: number
}

export function StatusCards({ stats, regionCount }: StatusCardsProps) {
  const { theme, t } = useApp()
  const vis = theme.statusCardsVisibility
  const [nowText, setNowText] = useState(() => new Date().toLocaleTimeString([], { hour12: false }))

  useEffect(() => {
    if (!vis.currentTime) return
    // Local wall-clock display only (zero REST calls)
    const timer = window.setInterval(() => {
      setNowText(new Date().toLocaleTimeString([], { hour12: false }))
    }, 1000)
    return () => clearInterval(timer)
  }, [vis.currentTime])

  const cards = [
    vis.currentTime && (
      <Card key="time" className="p-4 flex flex-col justify-between min-h-[104px]">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>{t.status.currentTime}</span>
          <Clock className="h-4 w-4 opacity-70" />
        </div>
        <div className="text-2xl font-bold tracking-tight tabular-nums">{nowText}</div>
      </Card>
    ),
    vis.currentOnline && (
      <Card key="online" className="p-4 flex flex-col justify-between min-h-[104px]">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>{t.status.currentOnline}</span>
          <Activity className="h-4 w-4 text-emerald-500" />
        </div>
        <div className="flex items-baseline gap-1.5 tabular-nums">
          <span className="text-2xl font-bold">{stats.online}</span>
          <span className="text-sm text-muted-foreground">/ {stats.total}</span>
        </div>
      </Card>
    ),
    vis.regionOverview && (
      <Card key="region" className="p-4 flex flex-col justify-between min-h-[104px]">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>{t.status.region}</span>
          <Globe className="h-4 w-4 text-sky-500" />
        </div>
        <div className="text-2xl font-bold tabular-nums">{regionCount}</div>
      </Card>
    ),
    vis.trafficOverview && (
      <Card key="traffic" className="p-4 flex flex-col justify-between min-h-[104px]">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>{t.status.trafficOverview}</span>
          <ArrowUp className="h-4 w-4 text-violet-500" />
        </div>
        <div className="space-y-0.5 text-sm font-semibold tabular-nums">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <ArrowUp className="h-3.5 w-3.5" />
            <span>{formatBytes(stats.globalNetTx)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
            <ArrowDown className="h-3.5 w-3.5" />
            <span>{formatBytes(stats.globalNetRx)}</span>
          </div>
        </div>
      </Card>
    ),
    vis.networkSpeed && (
      <Card key="speed" className="p-4 flex flex-col justify-between min-h-[104px]">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>{t.status.networkSpeed}</span>
          <Zap className="h-4 w-4 text-amber-500" />
        </div>
        {theme.statusDesign === 'speed' ? (
          <SpeedGauge inSpeed={stats.globalSpeedIn} outSpeed={stats.globalSpeedOut} />
        ) : (
          <div className="space-y-0.5 text-sm font-semibold tabular-nums">
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <ArrowUp className="h-3.5 w-3.5" />
              <span>{formatSpeed(stats.globalSpeedOut)}</span>
            </div>
            <div className="flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
              <ArrowDown className="h-3.5 w-3.5" />
              <span>{formatSpeed(stats.globalSpeedIn)}</span>
            </div>
          </div>
        )}
      </Card>
    )
  ].filter(Boolean)

  if (cards.length === 0) return null

  return (
    <section
      className="grid gap-3"
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(150px, 1fr))` }}
    >
      {cards}
    </section>
  )
}

function SpeedGauge({ inSpeed, outSpeed }: { inSpeed: number; outSpeed: number }) {
  const total = inSpeed + outSpeed
  // Logarithmic mapping so KB/s through GB/s both animate smoothly on the gauge
  const ratio = total <= 0 ? 0 : Math.min(1, Math.log10(Math.max(1024, total) / 1024) / 6)
  const radius = 44
  const arcLen = Math.PI * radius
  const dashOffset = arcLen * (1 - ratio)

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-14 w-32 overflow-hidden">
        <svg viewBox="0 0 110 58" className="h-full w-full">
          <path
            d="M 11 52 A 44 44 0 0 1 99 52"
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
            className="text-muted-foreground/20"
          />
          <path
            d="M 11 52 A 44 44 0 0 1 99 52"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={arcLen}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 450ms ease' }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0.5 text-center text-[11px] font-bold tabular-nums leading-tight">
          {formatSpeed(total)}
        </div>
      </div>
    </div>
  )
}
