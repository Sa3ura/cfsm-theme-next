import { useApp } from '@/contexts/AppContext'

interface AdaptiveChartProps {
  value: number // 0-100
  label: string
  subLabel?: string
  compact?: boolean
}

function resolveColorHex(colorTheme: string, val: number): string {
  const high = val >= 80
  const mid = val >= 60
  switch (colorTheme) {
    case 'ocean':
      return high ? '#0284c7' : mid ? '#06b6d4' : '#22d3ee'
    case 'sunset':
      return high ? '#ec4899' : mid ? '#f97316' : '#fb923c'
    case 'forest':
      return high ? '#059669' : mid ? '#10b981' : '#34d399'
    case 'midnight':
      return high ? '#7c3aed' : mid ? '#6366f1' : '#818cf8'
    case 'rose':
      return high ? '#e11d48' : mid ? '#ec4899' : '#f472b6'
    default:
      return high ? '#9333ea' : mid ? '#3b82f6' : '#60a5fa'
  }
}

export function AdaptiveChart({ value, label, subLabel, compact = false }: AdaptiveChartProps) {
  const { theme } = useApp()
  const safeVal = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0))
  const fillColor = resolveColorHex(theme.colorTheme, safeVal)

  if (theme.graphDesign === 'minimal') {
    if (compact) {
      return (
        <span className="text-xs font-bold tabular-nums" style={{ color: fillColor }}>
          {Math.round(safeVal)}%
        </span>
      )
    }
    return (
      <div className="flex flex-col items-center justify-center p-2 min-w-[78px]">
        <div className="text-xl font-bold tabular-nums" style={{ color: fillColor }}>
          {Math.round(safeVal)}%
        </div>
        <div className="mt-1 text-center">
          <div className="text-xs font-semibold">{label}</div>
          {subLabel && <div className="text-[10px] text-muted-foreground tabular-nums truncate max-w-[84px]">{subLabel}</div>}
        </div>
      </div>
    )
  }

  if (theme.graphDesign === 'progress') {
    if (compact) {
      return (
        <div className="w-14 space-y-1">
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${safeVal}%`, backgroundColor: fillColor }} />
          </div>
          <div className="text-[10px] font-bold text-center tabular-nums">{Math.round(safeVal)}%</div>
        </div>
      )
    }
    return (
      <div className="flex flex-col items-center justify-center p-2 min-w-[84px] space-y-1.5">
        <div className="text-center">
          <div className="text-xs font-semibold">{label}</div>
          {subLabel && <div className="text-[10px] text-muted-foreground tabular-nums truncate max-w-[88px]">{subLabel}</div>}
        </div>
        <div className="w-full max-w-[78px] space-y-1">
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${safeVal}%`, backgroundColor: fillColor }} />
          </div>
          <div className="text-xs font-bold text-center tabular-nums" style={{ color: fillColor }}>
            {Math.round(safeVal)}%
          </div>
        </div>
      </div>
    )
  }

  if (theme.graphDesign === 'bar') {
    if (compact) {
      return (
        <div className="h-9 w-7 flex flex-col justify-end items-center">
          <div className="relative w-full h-full flex items-end rounded-t bg-muted/50 overflow-hidden">
            <div className="w-full transition-all duration-300 rounded-t" style={{ height: `${safeVal}%`, backgroundColor: fillColor }} />
            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold tabular-nums">
              {Math.round(safeVal)}%
            </span>
          </div>
        </div>
      )
    }
    return (
      <div className="flex flex-col items-center justify-center p-2 min-w-[78px]">
        <div className="relative h-20 w-12 flex items-end rounded-t-lg bg-muted/50 overflow-hidden border-b border-border">
          <div className="w-full transition-all duration-300 rounded-t-md" style={{ height: `${safeVal}%`, backgroundColor: fillColor }} />
          <span
            className={`absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums ${
              safeVal >= 45 ? 'text-white drop-shadow-xs' : 'text-foreground'
            }`}
          >
            {Math.round(safeVal)}%
          </span>
        </div>
        <div className="mt-1.5 text-center">
          <div className="text-xs font-semibold">{label}</div>
          {subLabel && <div className="text-[10px] text-muted-foreground tabular-nums truncate max-w-[84px]">{subLabel}</div>}
        </div>
      </div>
    )
  }

  // Default: Circle Ring
  const r = compact ? 36 : 40
  const sw = compact ? 14 : 9
  const circ = 2 * Math.PI * r
  const offset = circ - (safeVal / 100) * circ

  if (compact) {
    return (
      <div className="relative h-10 w-10">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle cx="50" cy="50" r={r} fill="transparent" stroke="currentColor" strokeWidth={sw} className="text-muted-foreground/20" />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="transparent"
            stroke={fillColor}
            strokeWidth={sw}
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 400ms ease-out' }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold tabular-nums">
          {Math.round(safeVal)}%
        </span>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center p-1.5">
      <div className="relative h-[82px] w-[82px]">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90 overflow-visible">
          <circle cx="50" cy="50" r={r} fill="transparent" stroke="currentColor" strokeWidth={sw} className="text-muted-foreground/20" />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="transparent"
            stroke={fillColor}
            strokeWidth={sw}
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 450ms ease-out' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-sm font-bold tracking-tight tabular-nums">{Math.round(safeVal)}%</span>
        </div>
      </div>
      <div className="mt-1.5 text-center">
        <div className="text-xs font-semibold">{label}</div>
        {subLabel && <div className="text-[10px] text-muted-foreground tabular-nums whitespace-nowrap">{subLabel}</div>}
      </div>
    </div>
  )
}
