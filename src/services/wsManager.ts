import type { Server, WsMessage, WsSample } from '@/types/cfsm'
import { getWsUrl, isSameOrigin } from '@/utils/config'
import { getJwtToken } from '@/utils/http'

/**
 * Incremental sample merge per theme-develop.md:
 * High-frequency WS samples only contain CPU/RAM/Swap/Network; report-level fields
 * (disk, gpu_info, ping_*, loss_*, processes, etc.) only arrive on the last sample.
 * Merge known fields over existing server object without clearing missing fields.
 */
export function mergeServerMetrics(existing: Server, sampleData: Partial<Server> | undefined): Server {
  if (!sampleData || typeof sampleData !== 'object') return existing
  const next: Server = { ...existing }
  for (const [key, value] of Object.entries(sampleData)) {
    if (value !== undefined) {
      ;(next as unknown as Record<string, unknown>)[key] = value
    }
  }
  if (!next.last_updated && sampleData.timestamp) {
    next.last_updated = sampleData.timestamp
  }
  return next
}

export function extractSamplePayload(sample: WsSample): Partial<Server> | undefined {
  return sample.data || sample.payload || sample.metrics
}

export interface WsConnectionTarget {
  baseUrl: string
  scope: 'all' | 'single'
  ids: string[]
  serverId?: string
}

export interface WsManagerCallbacks {
  onBatchFlush: (baseUrl: string, latestByServerId: Map<string, Partial<Server>>) => void
  onTimeoutReached: () => void
  onVisibilityRestored: () => Promise<void> | void
  onStatusChange?: (connected: boolean) => void
}

const INITIAL_BACKOFF_MS = 1000
const MAX_BACKOFF_MS = 30000
const MAX_RECONNECT_ATTEMPTS = 10
const RENDER_THROTTLE_MS = 1000

export class CfsmWsManager {
  private targets: WsConnectionTarget[] = []
  private sockets = new Map<string, WebSocket>()
  private reconnectTimers = new Map<string, number>()
  private attempts = new Map<string, number>()
  private sampleBuffer = new Map<string, Map<string, Partial<Server>>>()
  private flushTimer: number | null = null
  private sessionTimeoutTimer: number | null = null
  private timeoutMinutes = 0
  private stopped = true
  private timedOutByUserLimit = false
  private callbacks: WsManagerCallbacks
  private visibilityListener: (() => void) | null = null

  constructor(callbacks: WsManagerCallbacks) {
    this.callbacks = callbacks
  }

  start(targets: WsConnectionTarget[], timeoutMinutes = 0) {
    this.stop()
    this.targets = targets
    this.timeoutMinutes = Math.max(0, Number(timeoutMinutes || 0))
    this.stopped = false
    this.timedOutByUserLimit = false

    this.bindVisibilityListener()
    this.startFlushLoop()
    this.armSessionTimeout()

    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      for (const target of this.targets) {
        this.connectTarget(target)
      }
    }
  }

  resumeAfterTimeout() {
    if (!this.targets.length) return
    this.timedOutByUserLimit = false
    this.stopped = false
    this.attempts.clear()
    this.armSessionTimeout()
    for (const target of this.targets) {
      this.connectTarget(target)
    }
  }

  stop() {
    this.stopped = true
    this.unbindVisibilityListener()
    this.closeAllSockets()
    this.clearFlushLoop()
    this.clearSessionTimeout()
    this.sampleBuffer.clear()
    this.attempts.clear()
  }

  private closeAllSockets() {
    for (const timer of this.reconnectTimers.values()) {
      clearTimeout(timer)
    }
    this.reconnectTimers.clear()
    for (const ws of this.sockets.values()) {
      try {
        ws.onopen = null
        ws.onmessage = null
        ws.onclose = null
        ws.onerror = null
        ws.close()
      } catch {
        // ignore
      }
    }
    this.sockets.clear()
    this.callbacks.onStatusChange?.(false)
  }

  private startFlushLoop() {
    this.clearFlushLoop()
    this.flushTimer = window.setInterval(() => {
      if (this.sampleBuffer.size === 0) return
      for (const [baseUrl, serverMap] of this.sampleBuffer.entries()) {
        if (serverMap.size === 0) continue
        const snapshot = new Map(serverMap)
        serverMap.clear()
        this.callbacks.onBatchFlush(baseUrl, snapshot)
      }
    }, RENDER_THROTTLE_MS)
  }

  private clearFlushLoop() {
    if (this.flushTimer !== null) {
      clearInterval(this.flushTimer)
      this.flushTimer = null
    }
  }

  private armSessionTimeout() {
    this.clearSessionTimeout()
    if (this.timeoutMinutes <= 0) return
    this.sessionTimeoutTimer = window.setTimeout(() => {
      this.timedOutByUserLimit = true
      this.closeAllSockets()
      this.callbacks.onTimeoutReached()
    }, this.timeoutMinutes * 60 * 1000)
  }

  private clearSessionTimeout() {
    if (this.sessionTimeoutTimer !== null) {
      clearTimeout(this.sessionTimeoutTimer)
      this.sessionTimeoutTimer = null
    }
  }

  private bindVisibilityListener() {
    this.unbindVisibilityListener()
    if (typeof document === 'undefined') return
    this.visibilityListener = () => {
      if (this.stopped || this.timedOutByUserLimit) return
      if (document.visibilityState === 'hidden') {
        this.closeAllSockets()
      } else if (document.visibilityState === 'visible') {
        void Promise.resolve(this.callbacks.onVisibilityRestored()).finally(() => {
          if (this.stopped || this.timedOutByUserLimit) return
          this.attempts.clear()
          for (const target of this.targets) {
            this.connectTarget(target)
          }
        })
      }
    }
    document.addEventListener('visibilitychange', this.visibilityListener)
  }

  private unbindVisibilityListener() {
    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener)
    }
    this.visibilityListener = null
  }

  private connectTarget(target: WsConnectionTarget) {
    if (this.stopped || this.timedOutByUserLimit) return
    if (target.scope === 'all' && target.ids.length === 0) return

    const subscribeParam = target.scope === 'single' ? target.serverId : 'all'
    const token = !isSameOrigin(target.baseUrl) ? getJwtToken() : ''
    const wsUrl = getWsUrl(target.baseUrl, {
      subscribe: subscribeParam,
      token: token || undefined
    })

    const ws = new WebSocket(wsUrl)
    this.sockets.set(target.baseUrl, ws)

    ws.onopen = () => {
      this.attempts.set(target.baseUrl, 0)
      this.callbacks.onStatusChange?.(true)
      if (target.scope === 'all') {
        // Send ONLY server IDs owned by this apiBase (max 500 per frame)
        const ids = target.ids.slice(0, 500)
        ws.send(JSON.stringify({ type: 'subscribe', scope: 'all', ids }))
      }
    }

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as WsMessage
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }))
          return
        }
        if (msg.type === 'batchUpdate' && Array.isArray(msg.updates)) {
          let buf = this.sampleBuffer.get(target.baseUrl)
          if (!buf) {
            buf = new Map()
            this.sampleBuffer.set(target.baseUrl, buf)
          }
          for (const upd of msg.updates) {
            if (!upd.serverId || !Array.isArray(upd.samples)) continue
            for (const s of upd.samples) {
              const payload = extractSamplePayload(s)
              if (!payload) continue
              const prev = buf.get(upd.serverId)
              buf.set(upd.serverId, prev ? { ...prev, ...payload } : { ...payload })
            }
          }
        }
      } catch {
        // ignore malformed frames
      }
    }

    ws.onclose = (ev) => {
      this.sockets.delete(target.baseUrl)
      this.callbacks.onStatusChange?.(this.sockets.size > 0)
      if (this.stopped || this.timedOutByUserLimit) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      if (ev.code === 1008) return // invalid scope/ids

      const attempt = (this.attempts.get(target.baseUrl) || 0) + 1
      if (attempt > MAX_RECONNECT_ATTEMPTS) return
      this.attempts.set(target.baseUrl, attempt)
      const delay = Math.min(MAX_BACKOFF_MS, INITIAL_BACKOFF_MS * Math.pow(2, attempt - 1))
      const timer = window.setTimeout(() => {
        this.reconnectTimers.delete(target.baseUrl)
        this.connectTarget(target)
      }, delay)
      this.reconnectTimers.set(target.baseUrl, timer)
    }

    ws.onerror = () => {
      // onclose handles reconnect
    }
  }
}
