import { useMemo, useState } from 'react'
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import worldCountries50m from '@/data/world-countries-50m.json'
import type { Server } from '@/types/cfsm'
import { useApp } from '@/contexts/AppContext'
import { buildMapViewSummary, type MapRegionSummary } from '@/utils/mapRegions'
import { getPublicAssetUrl } from '@/utils/config'
import '@/styles/node-map.css'

interface NodeMapViewProps {
  servers: Server[]
  selectedRegion: string | null
  onSelectRegion: (regionCode: string | null) => void
}

const SVG_WIDTH = 1000
const SVG_HEIGHT = 480

export function NodeMapView({ servers, selectedRegion, onSelectRegion }: NodeMapViewProps) {
  const { t } = useApp()
  const summary = useMemo(() => buildMapViewSummary(servers), [servers])
  const [hoverInfo, setHoverInfo] = useState<{ region: MapRegionSummary; x: number; y: number } | null>(null)

  const activeByMapName = useMemo(
    () => new Map(summary.regions.map(r => [r.mapName, r])),
    [summary.regions]
  )

  const projected = useMemo(() => {
    const topo = worldCountries50m as unknown as { objects: { countries: never } }
    const countriesGeo = feature(worldCountries50m as never, topo.objects.countries) as unknown as {
      features: Array<{ id?: string; properties?: { name?: string } }>
    }

    const projection = geoNaturalEarth1().fitExtent(
      [
        [24, 24],
        [SVG_WIDTH - 24, SVG_HEIGHT - 24]
      ],
      countriesGeo as never
    )
    const pathGen = geoPath(projection)
    const spherePath = pathGen({ type: 'Sphere' }) ?? ''
    const graticulePath = pathGen(geoGraticule10()) ?? ''

    const countries = countriesGeo.features
      .map(c => {
        const name = c.properties?.name ?? String(c.id ?? '')
        const d = pathGen(c as never) ?? ''
        const region = activeByMapName.get(name) ?? null
        const bounds = pathGen.bounds(c as never)
        const area = pathGen.area(c as never)
        const [cx, cy] = pathGen.centroid(c as never)
        const w = bounds[1][0] - bounds[0][0]
        const h = bounds[1][1] - bounds[0][1]
        const showMarker = Boolean(region) && Number.isFinite(cx) && Number.isFinite(cy) && (area < 18 || Math.max(w, h) < 8)
        return { name, d, region, marker: showMarker ? { x: cx, y: cy } : null }
      })
      .filter(c => c.d)

    return { spherePath, graticulePath, countries }
  }, [activeByMapName])

  if (!servers.length) return null

  return (
    <div className="node-map-surface" data-blur-card="true">
      <div className="relative h-[280px] sm:h-[360px] lg:h-[420px] w-full">
        <svg viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} className="h-full w-full select-none">
          <path d={projected.spherePath} className="node-map-ocean" />
          <path d={projected.graticulePath} className="node-map-graticule" />

          {projected.countries.map(c => {
            const reg = c.region
            const statusCls = reg ? `is-active status-${reg.status}` : ''
            const selectedCls = reg && selectedRegion === reg.key ? 'is-selected' : ''
            return (
              <path
                key={c.name}
                d={c.d}
                className={`node-map-country ${statusCls} ${selectedCls}`}
                onClick={() => {
                  if (!reg) return
                  onSelectRegion(selectedRegion === reg.key ? null : reg.key)
                }}
                onMouseMove={e => {
                  if (!reg) {
                    setHoverInfo(null)
                    return
                  }
                  const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect()
                  if (!rect) return
                  setHoverInfo({
                    region: reg,
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top
                  })
                }}
                onMouseLeave={() => setHoverInfo(null)}
              />
            )
          })}

          {projected.countries.map(c => {
            if (!c.marker || !c.region) return null
            const reg = c.region
            const fill =
              reg.status === 'online' ? '#10b981' : reg.status === 'offline' ? '#f43f5e' : '#f59e0b'
            return (
              <g
                key={`${c.name}-pin`}
                className="cursor-pointer"
                onClick={() => onSelectRegion(selectedRegion === reg.key ? null : reg.key)}
                onMouseMove={e => {
                  const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect()
                  if (!rect) return
                  setHoverInfo({
                    region: reg,
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top
                  })
                }}
                onMouseLeave={() => setHoverInfo(null)}
              >
                <circle cx={c.marker.x} cy={c.marker.y} r={8} fill={fill} opacity={0.28} />
                <circle cx={c.marker.x} cy={c.marker.y} r={4.2} fill={fill} stroke="#fff" strokeWidth={1.2} />
              </g>
            )
          })}
        </svg>

        {/* Bottom-left Legend */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-border/80 bg-card/85 px-3 py-1.5 text-xs backdrop-blur-md shadow-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              {t.map.fullyOnline}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              {t.map.partiallyOnline}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              {t.map.fullyOffline}
            </span>
          </div>

          <div className="pointer-events-auto hidden sm:block rounded-xl border border-border/80 bg-card/85 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur-md">
            {summary.regions.length} {t.map.activeCountries} · {t.map.clickToFilter}
          </div>
        </div>

        {/* Hover Card */}
        {hoverInfo && (
          <div
            className="pointer-events-none absolute z-30 w-60 rounded-xl border border-border bg-popover/95 p-3 text-xs text-popover-foreground shadow-lg backdrop-blur-md"
            style={{
              left: Math.min(hoverInfo.x + 14, 720),
              top: Math.max(10, hoverInfo.y - 16)
            }}
          >
            <div className="flex items-center gap-2 font-semibold">
              <img
                src={getPublicAssetUrl(`flags/${hoverInfo.region.flagCode.toLowerCase()}.svg`)}
                alt={hoverInfo.region.flagCode}
                className="h-3.5 w-5 rounded-[2px] object-cover"
                onError={e => {
                  e.currentTarget.style.display = 'none'
                }}
              />
              <span>{hoverInfo.region.label}</span>
              <span className="ml-auto tabular-nums text-muted-foreground">
                {hoverInfo.region.online}/{hoverInfo.region.total}
              </span>
            </div>
            <div className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
              {hoverInfo.region.nodes.slice(0, 4).map(n => (
                <div key={n._uid || n.id} className="truncate">
                  • {n.name}
                </div>
              ))}
              {hoverInfo.region.nodes.length > 4 && (
                <div>+{hoverInfo.region.nodes.length - 4} more</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
