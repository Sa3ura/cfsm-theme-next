import { Lock } from 'lucide-react'
import { useApp } from '@/contexts/AppContext'
import { Card } from '@/components/ui/Primitives'

export function PrivateAuthGate() {
  const { t } = useApp()
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 text-center space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold">{t.auth.privateTitle}</h2>
        <p className="text-sm text-muted-foreground">{t.auth.privateDesc}</p>
        <a
          href="/admin#/admin"
          className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          {t.auth.goToLogin}
        </a>
      </Card>
    </div>
  )
}
