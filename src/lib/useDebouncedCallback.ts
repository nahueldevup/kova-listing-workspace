import { useCallback, useEffect, useRef } from 'react'

/**
 * Debounce con `flush` automático al desmontar para no perder el último cambio.
 */
export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delayMs: number,
) {
  const callbackRef = useRef(callback)
  const timerRef = useRef<number | null>(null)
  const pendingArgsRef = useRef<Args | null>(null)

  useEffect(() => {
    callbackRef.current = callback
  }, [callback])

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    const args = pendingArgsRef.current
    pendingArgsRef.current = null
    if (args) {
      callbackRef.current(...args)
    }
  }, [])

  const run = useCallback(
    (...args: Args) => {
      pendingArgsRef.current = args
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(flush, delayMs)
    },
    [delayMs, flush],
  )

  useEffect(() => flush, [flush])

  return { run, flush }
}
