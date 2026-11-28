import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { Server } from '@/types/cfsm'
import { useApp } from '@/contexts/AppContext'
import { AdaptiveChart } from '@/components/AdaptiveChart'
import { Badge, Card } from '@/components/ui/Primitives'
import {
  formatBytes,
  formatPriceText,
  formatSpeed,
  formatUptime,
  getMonthlyTrafficUsed,
  isServerOnline
} from '@/utils/metrics'
import { getPublicAssetUrl } from '@/utils/config'
import { getOSImagePath } from '@/utils/osIcon'
import { normalizeRegionCode } from '@/utils/mapRegions'

export function ServerTable({ servers }: { servers: Server[] }) {
  const navigate = useNavigate()
  const { theme, t } = useApp()

  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-border text-[11px] text-muted-foreground">
            <th className="py-3 px-4 font-medium">Node</th>
            <th className="py-3 px-3 font-medium">OS</th>
            <th className="py-3 px-3 font-medium">Status</th>
            <th className="py-3 px-3 font-medium text-center">{t.card.cpu}</th>
            <th className="py-3 px-3 font-medium text-center">{t.card.ram}</th>
            <th className="py-3 px-3 font-medium text-center">{t.card.disk}</th>
            <th className="py-3 px-3 font-medium text-right">{t.card.netSpeed}</th>
            <th className="py-3 px-3 font-medium text-right">{t.card.traffic}</th>
            <th className="py-3 px-4 font-medium text-right">{t.calc.price}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {servers.map(s => {
            const on = isServerOnline(s)
            const regionCode = normalizeRegionCode(s.region).toLowerCase()
            const ramPct = s.ram_total > 0 ? (s.ram_used / s.ram_total) * 100 : 0
            const diskPct = s.disk_total > 0 ? (s.disk_used / s.disk_total) * 100 : 0
            const price = s.sysConfig?.show_price !== false ? formatPriceText(s, theme.language) : null

            return (
              <tr
                key={s._uid || s.id}
                onClick={() => navigate(`/server/${encodeURIComponent(s.id)}`, { state: { baseUrl: s._apiBase } })}
                className="cursor-pointer transition-colors hover:bg-muted/40"
              >
                <td className="py-2.5 px-4">
                  <div className="flex items-center gap-2">
                    {regionCode && regionCode !== 'xx' && (
                      <img
                        src={getPublicAssetUrl(`flags/${regionCode}.svg`, s._apiBase)}
                        alt={regionCode}
                        className="h-3.5 w-5 rounded-[2px] object-cover shrink-0"
                        onError={e => {
                          e.currentTarget.style.display = 'none'
                        }}
                      />
                    )}
                    <div>
                      <div className="font-semibold text-foreground">{s.name}</div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {on ? formatUptime(s.boot_time, theme.language) : '--'}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="py-2.5 px-3">
                  <img
                    src={getPublicAssetUrl(getOSImagePath(s.os), s._apiBase)}
                    alt={s.os}
                    title={s.os}
                    className="h-4 w-4 object-contain"
                    onError={e => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      on ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    {on ? t.common.online : t.common.offline}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-center">
                  <div className="inline-flex justify-center">
                    <AdaptiveChart value={on ? s.cpu : 0} label={t.card.cpu} compact />
                  </div>
                </td>
                <td className="py-2.5 px-3 text-center">
                  <div className="inline-flex justify-center">
                    <AdaptiveChart value={on ? ramPct : 0} label={t.card.ram} compact />
                  </div>
                </td>
                <td className="py-2.5 px-3 text-center">
                  <div className="inline-flex justify-center">
                    <AdaptiveChart value={diskPct} label={t.card.disk} compact />
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                  <div className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                    <ArrowUp className="h-3 w-3" /> {on ? formatSpeed(s.net_out_speed) : '0 B/s'}
                  </div>
                  <div className="text-sky-600 dark:text-sky-400 flex items-center justify-end gap-1">
                    <ArrowDown className="h-3 w-3" /> {on ? formatSpeed(s.net_in_speed) : '0 B/s'}
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-muted-foreground">
                  {formatBytes(getMonthlyTrafficUsed(s))}
                  {s.traffic_limit ? ` / ${s.traffic_limit}` : ''}
                </td>
                <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap">
                  {price ? <Badge variant="secondary">{price}</Badge> : <span className="text-muted-foreground">--</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Card>
  )
}
