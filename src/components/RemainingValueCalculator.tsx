import { useEffect, useMemo, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import type { Server } from '@/types/cfsm'
import { useApp } from '@/contexts/AppContext'
import { Button, Card } from '@/components/ui/Primitives'
import { formatPriceText } from '@/utils/metrics'

interface RemainingValueCalculatorProps {
  open: boolean
  onClose: () => void
  servers: Server[]
}

type TargetCurrency = 'CNY' | 'USD' | 'EUR' | 'GBP'

const DEFAULT_RATES_TO_USD: Record<string, number> = {
  USD: 1,
  CNY: 7.25,
  EUR: 0.92,
  GBP: 0.79
}

function currencySymbolToCode(sym?: string): string {
  const s = String(sym || '').trim().toUpperCase()
  if (s === '$' || s === 'USD') return 'USD'
  if (s === '€' || s === 'EUR') return 'EUR'
  if (s === '£' || s === 'GBP') return 'GBP'
  return 'CNY'
}

export function RemainingValueCalculator({ open, onClose, servers }: RemainingValueCalculatorProps) {
  const { theme, t } = useApp()
  const [targetCurrency, setTargetCurrency] = useState<TargetCurrency>('CNY')
  const [rates, setRates] = useState<Record<string, number>>(DEFAULT_RATES_TO_USD)
  const [loadingRates, setLoadingRates] = useState(false)
  const [filterTab, setFilterTab] = useState<'all' | 'included' | 'skipped' | 'expired'>('all')

  const refreshRates = async () => {
    setLoadingRates(true)
    try {
      const res = await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY,EUR,GBP')
      if (res.ok) {
        const json = (await res.json()) as { rates?: Record<string, number> }
        if (json.rates) {
          setRates({ USD: 1, ...json.rates })
        }
      }
    } catch {
      // keep fallback rates silently
    } finally {
      setLoadingRates(false)
    }
  }

  useEffect(() => {
    if (open) {
      void refreshRates()
    }
  }, [open])

  const calculation = useMemo(() => {
    const now = Date.now()
    const cycleMonths: Record<string, number> = {
      month: 1,
      monthly: 1,
      quarter: 3,
      quarterly: 3,
      half_year: 6,
      'half-year': 6,
      year: 12,
      yearly: 12
    }
    const cycleDays: Record<string, number> = {
      month: 30,
      monthly: 30,
      quarter: 90,
      quarterly: 90,
      half_year: 180,
      'half-year': 180,
      year: 365,
      yearly: 365
    }

    const convert = (amount: number, fromCode: string) => {
      const fromRate = rates[fromCode] || 1
      const toRate = rates[targetCurrency] || 1
      return (amount / fromRate) * toRate
    }

    let totalRemaining = 0
    let totalCycleValue = 0
    let monthlyCost = 0

    const items = servers.map(s => {
      const priceNum = parseFloat(String(s.price || ''))
      const fromCode = currencySymbolToCode(s.currency)
      const cKey = String(s.billing_cycle || 'month').toLowerCase()
      const priceLabel = formatPriceText(s, theme.language) || '--'

      if (!Number.isFinite(priceNum) || priceNum <= 0) {
        return { server: s, status: 'skipped' as const, priceLabel, remaining: 0, daysLeft: null as number | null }
      }

      const cycleVal = convert(priceNum, fromCode)
      const mVal = cycleVal / (cycleMonths[cKey] || 1)
      monthlyCost += mVal
      totalCycleValue += cycleVal

      if (!s.expire_date) {
        return { server: s, status: 'included' as const, priceLabel, remaining: cycleVal, daysLeft: null as number | null }
      }

      const expMs = new Date(s.expire_date).getTime()
      const daysLeft = Math.ceil((expMs - now) / 86400000)
      if (daysLeft <= 0) {
        return { server: s, status: 'expired' as const, priceLabel, remaining: 0, daysLeft }
      }

      const rem = cycleVal * Math.min(1, daysLeft / (cycleDays[cKey] || 30))
      totalRemaining += rem
      return { server: s, status: 'included' as const, priceLabel, remaining: rem, daysLeft }
    })

    return { totalRemaining, totalCycleValue, monthlyCost, items }
  }, [rates, servers, targetCurrency, theme.language])

  if (!open) return null

  const filteredItems = calculation.items.filter(i => filterTab === 'all' || i.status === filterTab)
  const sym = targetCurrency === 'CNY' ? '¥' : targetCurrency === 'USD' ? '$' : targetCurrency === 'EUR' ? '€' : '£'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" onClick={onClose}>
      <Card
        blur={false}
        className="w-full max-w-2xl p-5 space-y-4 shadow-2xl max-h-[85vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="text-base font-semibold">{t.calc.title}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{t.calc.subtitle}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            {(['CNY', 'USD', 'EUR', 'GBP'] as const).map(c => (
              <Button
                key={c}
                size="sm"
                variant={targetCurrency === c ? 'default' : 'outline'}
                onClick={() => setTargetCurrency(c)}
              >
                {c}
              </Button>
            ))}
          </div>
          <Button size="sm" variant="outline" onClick={() => void refreshRates()} disabled={loadingRates}>
            <RefreshCw className={`h-3.5 w-3.5 ${loadingRates ? 'animate-spin' : ''}`} />
            {t.calc.refreshRates}
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="text-[11px] text-muted-foreground">{t.calc.totalRemaining}</div>
            <div className="text-lg font-bold tabular-nums mt-0.5">
              {sym} {calculation.totalRemaining.toFixed(2)}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="text-[11px] text-muted-foreground">{t.calc.totalValue}</div>
            <div className="text-lg font-bold tabular-nums mt-0.5">
              {sym} {calculation.totalCycleValue.toFixed(2)}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="text-[11px] text-muted-foreground">{t.calc.monthlyCost}</div>
            <div className="text-lg font-bold tabular-nums mt-0.5">
              {sym} {calculation.monthlyCost.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="flex gap-1.5 text-xs">
          {(['all', 'included', 'skipped', 'expired'] as const).map(tab => (
            <Button
              key={tab}
              size="sm"
              variant={filterTab === tab ? 'default' : 'ghost'}
              onClick={() => setFilterTab(tab)}
            >
              {tab === 'all' ? t.common.all : t.calc[tab]}
            </Button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto rounded-lg border border-border">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] text-muted-foreground">
                <th className="py-2 px-3">{t.calc.node}</th>
                <th className="py-2 px-3">{t.calc.price}</th>
                <th className="py-2 px-3">{t.calc.expire}</th>
                <th className="py-2 px-3 text-right">{t.calc.remaining}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredItems.map(item => (
                <tr key={item.server._uid || item.server.id}>
                  <td className="py-2 px-3 font-medium">{item.server.name}</td>
                  <td className="py-2 px-3 tabular-nums">{item.priceLabel}</td>
                  <td className="py-2 px-3 tabular-nums text-muted-foreground">
                    {item.server.expire_date
                      ? `${item.server.expire_date}${item.daysLeft !== null ? ` (${item.daysLeft}d)` : ''}`
                      : '--'}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums font-medium">
                    {sym} {item.remaining.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
