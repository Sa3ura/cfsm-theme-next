import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type {
  Appearance,
  ColorTheme,
  LanguageCode,
  SiteConfig,
  StatusCardsVisibility,
  ThemeOptions
} from '@/types/cfsm'
import {
  loadSiteConfigsOnce,
  resetSiteConfigCache,
  saveThemeOptions,
  verifyTurnstileToken,
  type SiteConfigEntry
} from '@/services/cfsmApi'
import { detectLanguage, getMessages, type TranslationDict } from '@/i18n'
import { clearJwtToken } from '@/utils/http'

const LOCAL_PREF_KEY = 'cfsm_next_local_prefs'

export interface ResolvedThemeConfig {
  colorTheme: ColorTheme
  cardLayout: NonNullable<ThemeOptions['cardLayout']>
  cardDesign: NonNullable<ThemeOptions['cardDesign']>
  statusDesign: NonNullable<ThemeOptions['statusDesign']>
  graphDesign: NonNullable<ThemeOptions['graphDesign']>
  showRamDiskTotal: boolean
  backgroundImageUrl: string
  backgroundBlurEnabled: boolean
  backgroundBlurType: 'soft' | 'glass'
  backgroundBlurIntensity: number
  backgroundMaskOpacity: number
  cardBlurEnabled: boolean
  cardBlurType: 'soft' | 'glass'
  cardBlurIntensity: number
  cardExtraBlurIntensity: number
  statusCardsVisibility: StatusCardsVisibility
  nodeViewMode: NonNullable<ThemeOptions['nodeViewMode']>
  appearance: Appearance
  language: LanguageCode
}

const DEFAULT_STATUS_VISIBILITY: StatusCardsVisibility = {
  currentTime: true,
  currentOnline: true,
  regionOverview: true,
  trafficOverview: true,
  networkSpeed: true,
  mapView: true
}

const DEFAULT_THEME_CONFIG: ResolvedThemeConfig = {
  colorTheme: 'default',
  cardLayout: 'classic',
  cardDesign: 'quality-bars',
  statusDesign: 'speed',
  graphDesign: 'circle',
  showRamDiskTotal: false,
  backgroundImageUrl: '',
  backgroundBlurEnabled: false,
  backgroundBlurType: 'soft',
  backgroundBlurIntensity: 30,
  backgroundMaskOpacity: 0,
  cardBlurEnabled: false,
  cardBlurType: 'glass',
  cardBlurIntensity: 30,
  cardExtraBlurIntensity: 35,
  statusCardsVisibility: DEFAULT_STATUS_VISIBILITY,
  nodeViewMode: 'grid',
  appearance: 'system',
  language: 'zh'
}

export type AuthGateState =
  | 'loading'
  | 'ready'
  | 'private_unauthenticated'
  | 'turnstile_required'
  | 'error'

interface AppContextValue {
  gateState: AuthGateState
  configError: string | null
  siteConfigs: SiteConfigEntry[]
  primaryConfig: SiteConfig | null
  isPublic: boolean
  isLoggedIn: boolean
  turnstileEnabled: boolean
  turnstileSiteKey: string
  theme: ResolvedThemeConfig
  isDark: boolean
  t: TranslationDict
  saveStatus: 'idle' | 'saving' | 'saved' | 'error' | 'guest'
  updateThemeOption: <K extends keyof ThemeOptions>(key: K, value: ThemeOptions[K]) => void
  updateStatusCardVisibility: (key: keyof StatusCardsVisibility, visible: boolean) => void
  persistThemeOptionsToServer: () => Promise<void>
  completeTurnstile: (token: string) => Promise<void>
  markUnauthorized: () => void
  markTurnstileRequired: () => void
  reloadConfigs: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

function readLocalOverrides(): Partial<ThemeOptions> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(LOCAL_PREF_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeLocalOverrides(opts: Partial<ThemeOptions>) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(LOCAL_PREF_KEY, JSON.stringify(opts))
  } catch {
    // ignore storage quota errors
  }
}

function mergeThemeConfig(serverOpts?: ThemeOptions, siteCfg?: SiteConfig | null): ResolvedThemeConfig {
  const localOpts = readLocalOverrides()
  const serverAppearance: Appearance =
    siteCfg?.preferred_theme === 'dark' || siteCfg?.preferred_theme === 'light' || siteCfg?.preferred_theme === 'system'
      ? siteCfg.preferred_theme
      : 'system'
  const serverLang = detectLanguage(siteCfg?.default_language)
  const merged = { ...serverOpts, ...localOpts }

  return {
    ...DEFAULT_THEME_CONFIG,
    ...merged,
    appearance: merged.appearance ?? serverAppearance,
    language:
      merged.language === 'zh' || merged.language === 'en'
        ? merged.language
        : serverLang,
    statusCardsVisibility: {
      ...DEFAULT_STATUS_VISIBILITY,
      ...(serverOpts?.statusCardsVisibility || {}),
      ...(localOpts?.statusCardsVisibility || {})
    }
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [gateState, setGateState] = useState<AuthGateState>('loading')
  const [configError, setConfigError] = useState<string | null>(null)
  const [siteConfigs, setSiteConfigs] = useState<SiteConfigEntry[]>([])
  const [theme, setTheme] = useState<ResolvedThemeConfig>(DEFAULT_THEME_CONFIG)
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  )
  const [saveStatus, setSaveStatus] = useState<AppContextValue['saveStatus']>('idle')
  const localOverridesRef = useRef<Partial<ThemeOptions>>(readLocalOverrides())

  const primaryConfig = useMemo(() => siteConfigs.find(e => e.config)?.config ?? null, [siteConfigs])

  const isPublic = useMemo(() => {
    if (!siteConfigs.length) return true
    return siteConfigs.every(e => !e.config || e.config.is_public === true)
  }, [siteConfigs])

  const isLoggedIn = useMemo(() => {
    return siteConfigs.some(e => e.config?.authorization === true)
  }, [siteConfigs])

  const turnstileEnabled = useMemo(() => {
    return siteConfigs.some(e => e.config?.turnstile_enabled === true)
  }, [siteConfigs])

  const turnstileSiteKey = useMemo(() => {
    return siteConfigs.find(e => e.config?.turnstile_enabled && e.config?.turnstile_site_key)?.config?.turnstile_site_key || ''
  }, [siteConfigs])

  const resolveGateFromConfigs = useCallback((entries: SiteConfigEntry[]) => {
    const valid = entries.filter(e => e.config !== null)
    if (valid.length === 0) {
      const firstErr = entries.find(e => e.error)?.error || 'Failed to load /api/config'
      setConfigError(firstErr)
      setGateState('error')
      return
    }
    setConfigError(null)
    const firstCfg = valid[0].config!
    setTheme(mergeThemeConfig(firstCfg.theme_options, firstCfg))

    if (firstCfg.site_title && typeof document !== 'undefined') {
      document.title = firstCfg.site_title
    }

    const needsAuth = valid.some(e => e.config!.is_public !== true && e.config!.authorization !== true)
    if (needsAuth) {
      setGateState('private_unauthenticated')
      return
    }

    const needsTurnstile = valid.some(
      e => e.config!.turnstile_enabled === true && e.config!.verified !== true
    )
    if (needsTurnstile) {
      setGateState('turnstile_required')
      return
    }

    setGateState('ready')
  }, [])

  const reloadConfigs = useCallback(async () => {
    setGateState('loading')
    resetSiteConfigCache()
    const entries = await loadSiteConfigsOnce()
    setSiteConfigs(entries)
    resolveGateFromConfigs(entries)
  }, [resolveGateFromConfigs])

  useEffect(() => {
    let active = true
    loadSiteConfigsOnce().then(entries => {
      if (!active) return
      setSiteConfigs(entries)
      resolveGateFromConfigs(entries)
    })
    return () => {
      active = false
    }
  }, [resolveGateFromConfigs])

  // Watch OS color scheme changes
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const isDark = theme.appearance === 'dark' || (theme.appearance === 'system' && systemDark)

  // Apply colorTheme, dark class, background image & blur CSS vars to document
  useEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    root.classList.toggle('dark', isDark)
    if (theme.colorTheme && theme.colorTheme !== 'default') {
      root.setAttribute('data-color-theme', theme.colorTheme)
    } else {
      root.removeAttribute('data-color-theme')
    }

    const body = document.body
    if (theme.backgroundImageUrl) {
      body.setAttribute('data-custom-background', 'true')
      body.style.setProperty('--cfsm-bg-image', `url("${theme.backgroundImageUrl.replace(/"/g, '\\"')}")`)
      const blurPx = theme.backgroundBlurEnabled ? Math.round((theme.backgroundBlurIntensity / 100) * 24) : 0
      body.style.setProperty('--cfsm-bg-filter', blurPx > 0 ? `blur(${blurPx}px)` : 'none')
      body.style.setProperty('--cfsm-bg-bleed', `${blurPx * 2}px`)
      body.style.setProperty('--cfsm-bg-mask', String((theme.backgroundMaskOpacity || 0) / 100))
    } else {
      body.removeAttribute('data-custom-background')
      body.style.removeProperty('--cfsm-bg-image')
    }

    if (theme.cardBlurEnabled) {
      body.setAttribute('data-card-blur', 'true')
      body.setAttribute('data-card-blur-type', theme.cardBlurType)
      const alpha = Math.max(35, 100 - Math.round((theme.cardBlurIntensity / 100) * 55))
      const extraBlur = Math.round((theme.cardExtraBlurIntensity / 100) * 24)
      body.style.setProperty('--cfsm-card-alpha', `${alpha}%`)
      body.style.setProperty('--cfsm-card-blur', extraBlur > 0 ? `blur(${extraBlur}px) saturate(150%)` : 'none')
    } else {
      body.removeAttribute('data-card-blur')
      body.removeAttribute('data-card-blur-type')
    }
  }, [isDark, theme])

  const completeTurnstile = useCallback(
    async (token: string) => {
      const entries = await verifyTurnstileToken(token)
      setSiteConfigs(entries)
      resolveGateFromConfigs(entries)
    },
    [resolveGateFromConfigs]
  )

  const markUnauthorized = useCallback(() => {
    clearJwtToken()
    setGateState('private_unauthenticated')
  }, [])

  const markTurnstileRequired = useCallback(() => {
    setGateState('turnstile_required')
  }, [])

  const updateThemeOption = useCallback(<K extends keyof ThemeOptions>(key: K, value: ThemeOptions[K]) => {
    localOverridesRef.current = { ...localOverridesRef.current, [key]: value }
    writeLocalOverrides(localOverridesRef.current)
    setTheme(prev => ({ ...prev, [key]: value }))
    setSaveStatus('idle')
  }, [])

  const updateStatusCardVisibility = useCallback((key: keyof StatusCardsVisibility, visible: boolean) => {
    const nextVis = { ...localOverridesRef.current.statusCardsVisibility, [key]: visible }
    localOverridesRef.current = { ...localOverridesRef.current, statusCardsVisibility: nextVis }
    writeLocalOverrides(localOverridesRef.current)
    setTheme(prev => ({
      ...prev,
      statusCardsVisibility: { ...prev.statusCardsVisibility, [key]: visible }
    }))
    setSaveStatus('idle')
  }, [])

  const persistThemeOptionsToServer = useCallback(async () => {
    if (!isLoggedIn) {
      setSaveStatus('guest')
      return
    }
    setSaveStatus('saving')
    const payload: ThemeOptions = {
      colorTheme: theme.colorTheme,
      cardLayout: theme.cardLayout,
      cardDesign: theme.cardDesign,
      statusDesign: theme.statusDesign,
      graphDesign: theme.graphDesign,
      showRamDiskTotal: theme.showRamDiskTotal,
      backgroundImageUrl: theme.backgroundImageUrl,
      backgroundBlurEnabled: theme.backgroundBlurEnabled,
      backgroundBlurType: theme.backgroundBlurType,
      backgroundBlurIntensity: theme.backgroundBlurIntensity,
      backgroundMaskOpacity: theme.backgroundMaskOpacity,
      cardBlurEnabled: theme.cardBlurEnabled,
      cardBlurType: theme.cardBlurType,
      cardBlurIntensity: theme.cardBlurIntensity,
      cardExtraBlurIntensity: theme.cardExtraBlurIntensity,
      statusCardsVisibility: theme.statusCardsVisibility,
      nodeViewMode: theme.nodeViewMode,
      appearance: theme.appearance,
      language: theme.language
    }
    try {
      const res = await saveThemeOptions(payload, turnstileEnabled, undefined, {
        onUnauthorized: markUnauthorized,
        onForbidden: markTurnstileRequired
      })
      if (res.error) {
        setSaveStatus('error')
      } else {
        setSaveStatus('saved')
      }
    } catch {
      setSaveStatus('error')
    }
  }, [isLoggedIn, markTurnstileRequired, markUnauthorized, theme, turnstileEnabled])

  const t = useMemo(() => getMessages(theme.language), [theme.language])

  const value: AppContextValue = {
    gateState,
    configError,
    siteConfigs,
    primaryConfig,
    isPublic,
    isLoggedIn,
    turnstileEnabled,
    turnstileSiteKey,
    theme,
    isDark,
    t,
    saveStatus,
    updateThemeOption,
    updateStatusCardVisibility,
    persistThemeOptionsToServer,
    completeTurnstile,
    markUnauthorized,
    markTurnstileRequired,
    reloadConfigs
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
