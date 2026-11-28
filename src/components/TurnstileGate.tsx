import { useEffect, useRef, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useApp } from '@/contexts/AppContext'
import { Card } from '@/components/ui/Primitives'

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string
          theme?: 'light' | 'dark' | 'auto'
          callback: (token: string) => void
          'error-callback'?: () => void
        }
      ) => string
      remove?: (widgetId: string) => void
    }
  }
}

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js'

function loadTurnstileScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.turnstile) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SCRIPT_SRC}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', reject)
      return
    }
    const script = document.createElement('script')
    script.src = TURNSTILE_SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = reject
    document.head.appendChild(script)
  })
}

export function TurnstileGate() {
  const { turnstileSiteKey, completeTurnstile, isDark, t } = useApp()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let widgetId: string | undefined
    let active = true
    if (!turnstileSiteKey) {
      setErrorMsg('Turnstile site key is missing')
      return
    }
    loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) return
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: turnstileSiteKey,
          theme: isDark ? 'dark' : 'light',
          callback: token => {
            void completeTurnstile(token)
          },
          'error-callback': () => {
            if (active) setErrorMsg('Turnstile verification error, please refresh.')
          }
        })
      })
      .catch(() => {
        if (active) setErrorMsg('Failed to load Cloudflare Turnstile script.')
      })

    return () => {
      active = false
      if (widgetId && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetId)
        } catch {
          // ignore
        }
      }
    }
  }, [completeTurnstile, isDark, turnstileSiteKey])

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 text-center space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold">{t.auth.turnstileTitle}</h2>
        <p className="text-sm text-muted-foreground">{t.auth.turnstileDesc}</p>
        <div ref={containerRef} className="flex justify-center py-2" />
        {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
      </Card>
    </div>
  )
}
