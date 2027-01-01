import { Button } from '@heroui/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { IconCheck, IconCopy } from '../../components/icons'
import { copyText } from '../../lib/clipboard'

export type NoticeAction = {
  label: string
  onAction: () => void | Promise<void>
}

export type Notify = (message: string, tone?: 'ok' | 'warn' | 'bad', action?: NoticeAction) => void

export type Notice = {
  id: number
  message: string
  tone: 'ok' | 'warn' | 'bad'
  action?: NoticeAction
}

/** Avisos efímeros (no bloqueantes) abajo a la derecha con soporte opcional de Deshacer. */
export function useNotices() {
  const [notices, setNotices] = useState<Notice[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setNotices((current) => current.filter((item) => item.id !== id))
  }, [])

  const notify = useCallback<Notify>((message, tone = 'ok', action) => {
    const id = nextId.current++
    setNotices((current) => [...current.slice(-2), { id, message, tone, action }])
    window.setTimeout(
      () => {
        setNotices((current) => current.filter((item) => item.id !== id))
      },
      action ? 6500 : 3400,
    )
  }, [])

  return { notices, notify, dismiss }
}

export function NoticeStack({
  notices,
  onDismiss,
}: {
  notices: Notice[]
  onDismiss?: (id: number) => void
}) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-[80] flex max-w-sm flex-col gap-2"
    >
      {notices.map((notice) => (
        <div
          key={notice.id}
          className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium text-white shadow-lg ${
            notice.tone === 'bad'
              ? 'border-danger/60 bg-danger'
              : notice.tone === 'warn'
                ? 'border-border bg-zinc-800'
                : 'border-border bg-zinc-900'
          }`}
        >
          <span className="flex-1">{notice.message}</span>
          {notice.action ? (
            <button
              type="button"
              onClick={() => {
                const action = notice.action
                onDismiss?.(notice.id)
                if (action) void action.onAction()
              }}
              className="cursor-pointer rounded-md px-2 py-0.5 text-xs font-bold text-sky-300 transition-colors hover:bg-white/10"
            >
              {notice.action.label}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  )
}

/** Botón de ícono de 1 clic que copia un texto y confirma con un check. */
export function CopyIconButton({
  value,
  label,
  onCopied,
  notify,
}: {
  value: string
  label: string
  onCopied?: string
  notify: Notify
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  return (
    <Button
      isIconOnly
      size="sm"
      variant="ghost"
      aria-label={label}
      onPress={() => {
        void copyText(value).then((ok) => {
          if (!ok) {
            notify('No se pudo copiar desde este navegador', 'bad')
            return
          }
          notify(onCopied ?? 'Copiado al portapapeles')
          setCopied(true)
          if (timer.current !== null) window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setCopied(false), 1200)
        })
      }}
    >
      {copied ? <IconCheck className="size-4 text-success" /> : <IconCopy className="size-4" />}
    </Button>
  )
}

const AVATAR_PALETTE = [
  ['bg-accent-soft', 'text-accent-soft-foreground'],
  ['bg-success-soft', 'text-success-soft-foreground'],
  ['bg-warning-soft', 'text-warning-soft-foreground'],
  ['bg-danger-soft', 'text-danger-soft-foreground'],
  ['bg-default-soft', 'text-foreground'],
] as const

export function SellerAvatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  const [bg, fg] = AVATAR_PALETTE[hash % AVATAR_PALETTE.length] ?? AVATAR_PALETTE[0]
  const initials = name
    .split(/\s+/)
    .map((word) => word[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-xl font-bold ${bg} ${fg} ${
        size === 'sm' ? 'size-6 text-[10px]' : 'size-8 text-xs'
      }`}
    >
      {initials}
    </span>
  )
}
