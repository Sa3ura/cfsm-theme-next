import { Link } from 'react-router-dom'
import { Calculator, Languages, Monitor, Moon, Palette, Settings, ShieldCheck, Sun } from 'lucide-react'
import { useApp } from '@/contexts/AppContext'
import { Button } from '@/components/ui/Primitives'
import { getPublicAssetUrl } from '@/utils/config'

interface NavBarProps {
  onOpenThemeDrawer: () => void
  onOpenCalcModal: () => void
}

export function NavBar({ onOpenThemeDrawer, onOpenCalcModal }: NavBarProps) {
  const { primaryConfig, theme, t, updateThemeOption } = useApp()
  const siteTitle = primaryConfig?.site_title || 'CF Server Monitor'

  const cycleAppearance = () => {
    const order: Array<'light' | 'dark' | 'system'> = ['light', 'dark', 'system']
    const next = order[(order.indexOf(theme.appearance) + 1) % order.length]
    updateThemeOption('appearance', next)
  }

  const toggleLanguage = () => {
    updateThemeOption('language', theme.language === 'zh' ? 'en' : 'zh')
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground hover:opacity-85">
          <img
            src={getPublicAssetUrl('favicon.ico')}
            alt=""
            className="h-6 w-6 rounded-md object-contain"
            onError={e => {
              e.currentTarget.style.display = 'none'
            }}
          />
          <span className="text-base sm:text-lg truncate max-w-[180px] sm:max-w-xs">{siteTitle}</span>
        </Link>

        <nav className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={cycleAppearance}
            title={`Appearance: ${theme.appearance}`}
            aria-label="Toggle appearance"
          >
            {theme.appearance === 'dark' ? (
              <Moon className="h-4 w-4" />
            ) : theme.appearance === 'light' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Monitor className="h-4 w-4" />
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenThemeDrawer}
            title={t.theme.title}
            aria-label={t.theme.title}
          >
            <Palette className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenCalcModal}
            title={t.calc.title}
            aria-label={t.calc.title}
          >
            <Calculator className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleLanguage}
            title={theme.language === 'zh' ? 'Switch to English' : '切换为中文'}
            aria-label="Switch language"
          >
            <Languages className="h-4 w-4" />
          </Button>

          <a
            href="/admin#/admin"
            title={t.common.admin}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            {primaryConfig?.authorization ? (
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Settings className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{t.common.admin}</span>
          </a>
        </nav>
      </div>
    </header>
  )
}
