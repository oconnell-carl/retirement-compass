import { useCallback, useEffect, useRef, useState } from 'react'

export function useTransientValue<T>(durationMs: number): [T | null, (next: T) => void] {
  const [value, setValue] = useState<T | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const show = useCallback(
    (next: T) => {
      clearTimer()
      setValue(next)
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        setValue(null)
      }, durationMs)
    },
    [clearTimer, durationMs],
  )

  useEffect(() => clearTimer, [clearTimer])

  return [value, show]
}
