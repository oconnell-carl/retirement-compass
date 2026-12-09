import { useEffect, useRef } from 'react'
import type { Theme } from '@/app/state/store'

export function useDocumentTheme(theme: Theme): void {
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme
  }, [theme])
}

export function useScrollToTopOnRouteChange(location: string): void {
  const lastLocation = useRef(location)
  useEffect(() => {
    if (lastLocation.current === location) return
    lastLocation.current = location
    window.scrollTo({ top: 0 })
  }, [location])
}

export function useStripSharedPlanHash(): void {
  useEffect(() => {
    if (window.location.hash.includes('plan=')) {
      history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])
}
