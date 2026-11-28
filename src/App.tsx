import { useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { Server } from '@/types/cfsm'
import { AppProvider, useApp } from '@/contexts/AppContext'
import { NavBar } from '@/components/NavBar'
import { Footer } from '@/components/Footer'
import { TurnstileGate } from '@/components/TurnstileGate'
import { PrivateAuthGate } from '@/components/PrivateAuthGate'
import { ThemeSwitcher } from '@/components/ThemeSwitcher'
import { RemainingValueCalculator } from '@/components/RemainingValueCalculator'
import { Dashboard } from '@/pages/Dashboard'
import { ServerDetail } from '@/pages/ServerDetail'
import { Button, Card } from '@/components/ui/Primitives'

function AppShell() {
  const { gateState, configError, reloadConfigs, t } = useApp()
  const [themeDrawerOpen, setThemeDrawerOpen] = useState(false)
  const [calcOpen, setCalcOpen] = useState(false)
  const [latestServers, setLatestServers] = useState<Server[]>([])

  return (
    <div className="flex min-h-screen flex-col">
      <NavBar
        onOpenThemeDrawer={() => setThemeDrawerOpen(true)}
        onOpenCalcModal={() => setCalcOpen(true)}
      />

      <main className="flex-1">
        {gateState === 'loading' && (
          <div className="flex min-h-[55vh] items-center justify-center text-sm text-muted-foreground">
            {t.common.loading}
          </div>
        )}

        {gateState === 'error' && (
          <div className="mx-auto max-w-xl px-4 py-12">
            <Card className="p-6 text-center space-y-3">
              <div className="text-sm font-medium text-destructive">{configError || 'Configuration load failed'}</div>
              <Button onClick={() => void reloadConfigs()}>{t.common.retry}</Button>
            </Card>
          </div>
        )}

        {gateState === 'private_unauthenticated' && <PrivateAuthGate />}

        {gateState === 'turnstile_required' && <TurnstileGate />}

        {gateState === 'ready' && (
          <Routes>
            <Route path="/" element={<Dashboard onServersLoaded={setLatestServers} />} />
            <Route path="/server/:id" element={<ServerDetail />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>

      <Footer />

      <ThemeSwitcher open={themeDrawerOpen} onClose={() => setThemeDrawerOpen(false)} />
      <RemainingValueCalculator
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        servers={latestServers}
      />
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </HashRouter>
  )
}
