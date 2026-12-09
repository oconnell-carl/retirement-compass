import { useEffect } from 'react'

export function useAutoPrint(ready: boolean, delayMs: number): void {
  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(() => window.print(), delayMs)
    return () => clearTimeout(timer)
  }, [ready, delayMs])
}
