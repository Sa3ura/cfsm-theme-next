import { Radio } from 'lucide-react'
import { useApp } from '@/contexts/AppContext'
import { Button, Card } from '@/components/ui/Primitives'

interface WsTimeoutModalProps {
  open: boolean
  onContinue: () => void
  onStayStatic: () => void
}

export function WsTimeoutModal({ open, onContinue, onStayStatic }: WsTimeoutModalProps) {
  const { t } = useApp()
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <Card blur={false} className="w-full max-w-md p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
            <Radio className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold">{t.auth.wsTimeoutTitle}</h3>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">{t.auth.wsTimeoutDesc}</p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onStayStatic}>
            {t.auth.stayStatic}
          </Button>
          <Button variant="default" onClick={onContinue}>
            {t.auth.continueLive}
          </Button>
        </div>
      </Card>
    </div>
  )
}
