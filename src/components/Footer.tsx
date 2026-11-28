import { useApp } from '@/contexts/AppContext'

export function Footer() {
  const { primaryConfig, isLoggedIn, t } = useApp()
  const version = primaryConfig?.version || ''
  const latestVersion = primaryConfig?.last_workers_version || null
  const hasUpdate = isLoggedIn && Boolean(version && latestVersion && latestVersion !== version)

  return (
    <footer className="mt-12 border-t bg-card/60">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-3 sm:px-6 text-xs text-muted-foreground">
        <div className="space-y-1.5">
          <div className="font-semibold text-foreground">{primaryConfig?.site_title || 'CF Server Monitor'}</div>
          <p className="leading-relaxed">{t.footer.desc}</p>
        </div>

        <div className="flex flex-col items-start sm:items-center justify-center space-y-1.5">
          <a
            href="https://github.com/huilang-me/CF-Server-Monitor/"
            target="_blank"
            rel="noopener noreferrer"
            title={version ? `v${version}` : 'CF Server Monitor'}
            className="font-semibold text-foreground hover:text-primary hover:underline underline-offset-4"
          >
            Powered by CF Server Monitor
          </a>
          <a
            href="https://github.com/tonyliuzj/komari-next"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] hover:underline"
          >
            {t.footer.credit}
          </a>
        </div>

        <div className="flex flex-col items-start sm:items-end justify-center space-y-1 tabular-nums">
          {version && (
            <div>
              Workers: <span className="font-medium text-foreground">{version}</span>
              {hasUpdate && (
                <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-500">
                  {t.footer.newVersion}: {latestVersion}
                </span>
              )}
            </div>
          )}
          <div>Theme: cfsm-theme-next</div>
        </div>
      </div>
    </footer>
  )
}
