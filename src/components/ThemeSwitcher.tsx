import { X } from 'lucide-react'
import type { ColorTheme, StatusCardsVisibility } from '@/types/cfsm'
import { useApp } from '@/contexts/AppContext'
import { Button, Switch } from '@/components/ui/Primitives'

interface ThemeSwitcherProps {
  open: boolean
  onClose: () => void
}

const COLOR_THEMES: Array<{ id: ColorTheme; label: string; swatch: string }> = [
  { id: 'default', label: 'Default', swatch: '#52525b' },
  { id: 'ocean', label: 'Ocean', swatch: '#0ea5e9' },
  { id: 'sunset', label: 'Sunset', swatch: '#f97316' },
  { id: 'forest', label: 'Forest', swatch: '#10b981' },
  { id: 'midnight', label: 'Midnight', swatch: '#6366f1' },
  { id: 'rose', label: 'Rose', swatch: '#ec4899' }
]

export function ThemeSwitcher({ open, onClose }: ThemeSwitcherProps) {
  const {
    theme,
    t,
    isLoggedIn,
    saveStatus,
    updateThemeOption,
    updateStatusCardVisibility,
    persistThemeOptionsToServer
  } = useApp()

  if (!open) return null

  const pillBtn = (active: boolean) =>
    `rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
      active ? 'bg-primary text-primary-foreground border-transparent' : 'bg-card border-border text-muted-foreground hover:text-foreground'
    }`

  const statusKeys: Array<{ key: keyof StatusCardsVisibility; label: string }> = [
    { key: 'currentTime', label: t.status.currentTime },
    { key: 'currentOnline', label: t.status.currentOnline },
    { key: 'regionOverview', label: t.status.region },
    { key: 'trafficOverview', label: t.status.trafficOverview },
    { key: 'networkSpeed', label: t.status.networkSpeed },
    { key: 'mapView', label: t.map.title }
  ]

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-sm flex-col border-l border-border bg-background shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold">{t.theme.title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-xs">
          {/* 6 Color Themes */}
          <div className="space-y-2">
            <div className="font-semibold text-foreground">{t.theme.colorTheme}</div>
            <div className="grid grid-cols-3 gap-2">
              {COLOR_THEMES.map(ct => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => updateThemeOption('colorTheme', ct.id)}
                  className={pillBtn(theme.colorTheme === ct.id)}
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full mr-1.5 align-middle" style={{ backgroundColor: ct.swatch }} />
                  {ct.label}
                </button>
              ))}
            </div>
          </div>

          {/* 5 Card Layouts */}
          <div className="space-y-2">
            <div className="font-semibold text-foreground">{t.theme.cardLayout}</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['classic', 'modern', 'minimal', 'detailed', 'compact'] as const).map(l => (
                <button
                  key={l}
                  type="button"
                  onClick={() => updateThemeOption('cardLayout', l)}
                  className={pillBtn(theme.cardLayout === l)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Graph Designs */}
          <div className="space-y-2">
            <div className="font-semibold text-foreground">{t.theme.graphDesign}</div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['circle', 'progress', 'bar', 'minimal'] as const).map(g => (
                <button
                  key={g}
                  type="button"
                  onClick={() => updateThemeOption('graphDesign', g)}
                  className={pillBtn(theme.graphDesign === g)}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Ping Design & Speed Design */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <div className="font-semibold text-foreground">{t.theme.cardDesign}</div>
              <div className="grid grid-cols-1 gap-1.5">
                <button type="button" onClick={() => updateThemeOption('cardDesign', 'quality-bars')} className={pillBtn(theme.cardDesign === 'quality-bars')}>
                  History Bars
                </button>
                <button type="button" onClick={() => updateThemeOption('cardDesign', 'default')} className={pillBtn(theme.cardDesign === 'default')}>
                  Default Text
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <div className="font-semibold text-foreground">{t.theme.statusDesign}</div>
              <div className="grid grid-cols-1 gap-1.5">
                <button type="button" onClick={() => updateThemeOption('statusDesign', 'speed')} className={pillBtn(theme.statusDesign === 'speed')}>
                  Speed Gauge
                </button>
                <button type="button" onClick={() => updateThemeOption('statusDesign', 'default')} className={pillBtn(theme.statusDesign === 'default')}>
                  Standard
                </button>
              </div>
            </div>
          </div>

          {/* Default View & RAM/Disk Totals */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-medium">{t.theme.defaultView}</span>
              <div className="flex gap-1">
                <button type="button" onClick={() => updateThemeOption('nodeViewMode', 'grid')} className={pillBtn(theme.nodeViewMode === 'grid')}>
                  {t.common.grid}
                </button>
                <button type="button" onClick={() => updateThemeOption('nodeViewMode', 'table')} className={pillBtn(theme.nodeViewMode === 'table')}>
                  {t.common.table}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-medium">{t.theme.showRamDiskTotal}</span>
              <Switch checked={theme.showRamDiskTotal} onCheckedChange={v => updateThemeOption('showRamDiskTotal', v)} />
            </div>
          </div>

          {/* 6 Status Card Switches */}
          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="font-semibold text-foreground">{t.theme.statusCards}</div>
            {statusKeys.map(item => (
              <div key={item.key} className="flex items-center justify-between">
                <span className="text-muted-foreground">{item.label}</span>
                <Switch
                  checked={theme.statusCardsVisibility[item.key]}
                  onCheckedChange={v => updateStatusCardVisibility(item.key, v)}
                />
              </div>
            ))}
          </div>

          {/* Background Image & Card Blur */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="font-semibold text-foreground">{t.theme.backgroundAndBlur}</div>
            <input
              type="url"
              value={theme.backgroundImageUrl}
              onChange={e => updateThemeOption('backgroundImageUrl', e.target.value)}
              placeholder={t.theme.backgroundImageUrl}
              className="w-full rounded-lg border border-input bg-card px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t.theme.cardBlur}</span>
              <Switch checked={theme.cardBlurEnabled} onCheckedChange={v => updateThemeOption('cardBlurEnabled', v)} />
            </div>
            {theme.cardBlurEnabled && (
              <div className="space-y-2 rounded-lg bg-muted/40 p-3">
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => updateThemeOption('cardBlurType', 'soft')} className={pillBtn(theme.cardBlurType === 'soft')}>
                    {t.theme.soft}
                  </button>
                  <button type="button" onClick={() => updateThemeOption('cardBlurType', 'glass')} className={pillBtn(theme.cardBlurType === 'glass')}>
                    {t.theme.glass}
                  </button>
                </div>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>{t.theme.cardOpacity}</span>
                    <span>{100 - Math.round((theme.cardBlurIntensity / 100) * 55)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={theme.cardBlurIntensity}
                    onChange={e => updateThemeOption('cardBlurIntensity', Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Save to CFSM theme_options Footer */}
        <div className="border-t border-border px-5 py-3.5 space-y-2">
          <Button
            variant="default"
            className="w-full"
            disabled={saveStatus === 'saving'}
            onClick={() => void persistThemeOptionsToServer()}
          >
            {saveStatus === 'saving' ? t.common.saving : t.common.save}
          </Button>
          {saveStatus === 'saved' && <p className="text-[11px] text-center text-emerald-500">{t.common.saved}</p>}
          {saveStatus === 'error' && <p className="text-[11px] text-center text-destructive">{t.common.saveFailed}</p>}
          {(!isLoggedIn || saveStatus === 'guest') && (
            <p className="text-[11px] text-center text-muted-foreground">{t.common.loginRequiredSave}</p>
          )}
        </div>
      </aside>
    </div>
  )
}
