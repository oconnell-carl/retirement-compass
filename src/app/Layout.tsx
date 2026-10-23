import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'wouter'
import { Dialog } from 'radix-ui'
import { Button } from './components/Button'
import { Icon } from './components/Icon'
import { Logo } from './components/Logo'
import { readSharedPlan } from './lib/share'
import { useAppStore, type Theme } from './state/store'
import styles from './Layout.module.css'
import type { Plan } from '@/engine/types'

const THEMES: Array<{ value: Theme; label: string; icon: 'monitor' | 'sun' | 'moon' }> = [
  { value: 'system', label: 'Match device', icon: 'monitor' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
]

function ThemeToggle() {
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)
  const index = THEMES.findIndex((t) => t.value === theme)
  const current = THEMES[index] ?? THEMES[0]!
  const next = THEMES[(index + 1) % THEMES.length]!
  return (
    <Button
      variant="quiet"
      size="sm"
      onClick={() => setTheme(next.value)}
      aria-label={`Colour theme: ${current.label}. Switch to ${next.label.toLowerCase()}.`}
      title={`Theme: ${current.label}`}
    >
      <Icon name={current.icon} />
    </Button>
  )
}

function SharedPlanPrompt() {
  const [shared, setShared] = useState<Plan | null>(() => readSharedPlan(window.location.hash))
  const saveAsScenario = useAppStore((s) => s.saveAsScenario)
  const finishWizard = useAppStore((s) => s.finishWizard)
  const [, navigate] = useLocation()

  useEffect(() => {
    // Take the plan out of the address bar so it is not bookmarked or shared again by accident.
    if (window.location.hash.includes('plan=')) {
      history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])

  return (
    <Dialog.Root open={shared !== null} onOpenChange={(open) => !open && setShared(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog}>
          <Dialog.Title className={styles.dialogTitle}>Open this shared plan?</Dialog.Title>
          <Dialog.Description className={styles.dialogText}>
            Someone sent you a link with a retirement plan in it. It will be added as a new scenario
            next to your own plans, which stay as they are.
          </Dialog.Description>
          <div className={styles.dialogActions}>
            <Dialog.Close asChild>
              <Button>Not now</Button>
            </Dialog.Close>
            <Button
              variant="primary"
              onClick={() => {
                if (shared) {
                  saveAsScenario('Shared plan', shared)
                  finishWizard()
                  navigate('/plan')
                }
                setShared(null)
              }}
            >
              Open shared plan
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const theme = useAppStore((s) => s.theme)
  const wizardDone = useAppStore((s) => s.wizardDone)
  const scenarioCount = useAppStore((s) => s.scenarios.length)
  const [location] = useLocation()

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme
  }, [theme])

  const lastLocation = useRef(location)
  useEffect(() => {
    if (lastLocation.current === location) return
    lastLocation.current = location
    window.scrollTo({ top: 0 })
  }, [location])

  const nav = [
    wizardDone ? { href: '/plan', label: 'Your plan' } : { href: '/start', label: 'Start a plan' },
    ...(wizardDone && scenarioCount > 1 ? [{ href: '/compare', label: 'Compare' }] : []),
    { href: '/how-it-works', label: 'How it works' },
  ]

  return (
    <div className={styles.app}>
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="Retirement Compass home">
          <Logo />
          <span className={styles.wordmark}>Retirement Compass</span>
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={styles.navLink}
              aria-current={location.startsWith(item.href) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
          <ThemeToggle />
        </nav>
      </header>
      <main id="main" className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer}>
        <p>
          Retirement Compass is a planning tool, not financial advice. It uses Irish tax and pension
          rules from Budget 2027 and simplifies some of them. Your plan is saved in this browser
          only.
        </p>
        <p>
          <Link href="/how-it-works">How the numbers work</Link>
        </p>
      </footer>
      <SharedPlanPrompt />
    </div>
  )
}
