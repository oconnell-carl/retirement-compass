import { useRef } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Router, Switch } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { useWizardStepSync } from '@/app/hooks/useWizardStepSync'
import { useAppStore } from '@/app/state/store'
import { STEPS } from './steps'
import { WizardPage } from './WizardPage'

function HookHarness({
  index,
  mounted,
  setWizardStep,
}: {
  index: number
  mounted: boolean
  setWizardStep: (step: number) => void
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useWizardStepSync(index, mounted, setWizardStep, headingRef)
  return (
    <h1 id="step-title" ref={headingRef} tabIndex={-1}>
      Step {index}
    </h1>
  )
}

describe('useWizardStepSync', () => {
  afterEach(() => {
    cleanup()
  })

  it('skips step sync and focus while unmounted and runs them once mounted for the same index', () => {
    const setWizardStep = vi.fn()
    const { rerender } = render(
      <HookHarness index={2} mounted={false} setWizardStep={setWizardStep} />,
    )

    expect(setWizardStep).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(document.body)

    rerender(<HookHarness index={2} mounted setWizardStep={setWizardStep} />)

    expect(setWizardStep).toHaveBeenCalledTimes(1)
    expect(setWizardStep).toHaveBeenCalledWith(2)
    expect(screen.getByRole('heading', { level: 1, name: 'Step 2' })).toHaveFocus()
  })
})

describe('WizardPage bare /start redirect', () => {
  const originalSetWizardStep = useAppStore.getState().setWizardStep

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    useAppStore.getState().clearEverything()
    useAppStore.setState({ setWizardStep: originalSetWizardStep })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    useAppStore.setState({ setWizardStep: originalSetWizardStep })
    useAppStore.getState().clearEverything()
  })

  it('redirects bare /start to /start/<savedStep> without premature sync and focuses the resolved heading', async () => {
    const savedIndex = 2
    const savedStep = STEPS[savedIndex]!
    const memory = memoryLocation({ path: '/start', record: true })
    const syncCalls: Array<{ step: number; path: string | undefined; headingPresent: boolean }> = []

    useAppStore.setState({
      wizardStep: savedIndex,
      setWizardStep: (step: number) => {
        syncCalls.push({
          step,
          path: memory.history.at(-1),
          headingPresent: document.getElementById('step-title') !== null,
        })
        originalSetWizardStep(step)
      },
    })

    render(
      <Router hook={memory.hook} searchHook={memory.searchHook}>
        <Switch>
          <Route path="/start" component={WizardPage} />
          <Route path="/start/:step" component={WizardPage} />
        </Switch>
      </Router>,
    )

    const heading = await screen.findByRole('heading', { level: 1, name: savedStep.title })

    await waitFor(() => {
      expect(heading).toHaveFocus()
    })

    expect(memory.history).toEqual([`/start/${savedStep.slug}`])
    expect(syncCalls).toEqual([
      {
        step: savedIndex,
        path: `/start/${savedStep.slug}`,
        headingPresent: true,
      },
    ])
  })

  it('redirects an unknown /start/:step slug to /start/<savedStep> without premature sync', async () => {
    const savedIndex = 1
    const savedStep = STEPS[savedIndex]!
    const memory = memoryLocation({ path: '/start/not-a-step', record: true })
    const syncCalls: Array<{ step: number; path: string | undefined; headingPresent: boolean }> = []

    useAppStore.setState({
      wizardStep: savedIndex,
      setWizardStep: (step: number) => {
        syncCalls.push({
          step,
          path: memory.history.at(-1),
          headingPresent: document.getElementById('step-title') !== null,
        })
        originalSetWizardStep(step)
      },
    })

    render(
      <Router hook={memory.hook} searchHook={memory.searchHook}>
        <Switch>
          <Route path="/start" component={WizardPage} />
          <Route path="/start/:step" component={WizardPage} />
        </Switch>
      </Router>,
    )

    const heading = await screen.findByRole('heading', { level: 1, name: savedStep.title })

    await waitFor(() => {
      expect(heading).toHaveFocus()
    })

    expect(memory.history).toEqual([`/start/${savedStep.slug}`])
    expect(syncCalls).toEqual([
      {
        step: savedIndex,
        path: `/start/${savedStep.slug}`,
        headingPresent: true,
      },
    ])
  })
})
