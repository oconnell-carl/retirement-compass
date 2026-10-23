import { useEffect, useMemo, useRef } from 'react'
import { useLocation, useParams } from 'wouter'
import { project } from '@/engine/projection'
import { ireland } from '@/jurisdictions/ie'
import { Button } from '@/app/components/Button'
import { Icon } from '@/app/components/Icon'
import { nameOf } from '@/app/lib/planHelpers'
import { useAppStore, usePlan } from '@/app/state/store'
import { STEPS } from './steps'
import styles from './WizardPage.module.css'

function SoFar() {
  const plan = usePlan()
  const projection = useMemo(() => project(plan, ireland, { detail: false }), [plan])
  const p1 = plan.household.people[0]!
  const shortYear = projection.summary.firstShortfallYear
  return (
    <aside className={styles.soFar} aria-live="polite">
      <p className={styles.soFarLabel}>So far</p>
      <p className={styles.soFarValue}>
        {shortYear
          ? `Money runs short at ${shortYear - p1.birthYear}`
          : `Money lasts to ${p1.planToAge}`}
      </p>
      <p className={styles.soFarNote}>
        With steady returns, on what you have entered
        {nameOf(p1) === 'You' ? '' : `, by ${nameOf(p1)}'s age`}.
      </p>
    </aside>
  )
}

export function WizardPage() {
  const params = useParams<{ step?: string }>()
  const [, navigate] = useLocation()
  const setWizardStep = useAppStore((s) => s.setWizardStep)
  const finishWizard = useAppStore((s) => s.finishWizard)
  const savedStep = useAppStore((s) => s.wizardStep)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const fromUrl = STEPS.findIndex((s) => s.slug === params.step)
  const index = fromUrl >= 0 ? fromUrl : savedStep
  const step = STEPS[index]!

  useEffect(() => {
    if (fromUrl < 0) navigate(`/start/${STEPS[savedStep]!.slug}`, { replace: true })
  }, [fromUrl, savedStep, navigate])

  useEffect(() => {
    setWizardStep(index)
    headingRef.current?.focus()
  }, [index, setWizardStep])

  const go = (i: number) => navigate(`/start/${STEPS[i]!.slug}`)
  const finish = () => {
    finishWizard()
    navigate('/plan')
  }
  const isLast = index === STEPS.length - 1

  return (
    <div className={styles.layout}>
      <nav className={styles.rail} aria-label="Plan steps">
        <p className={styles.progressText}>
          Step {index + 1} of {STEPS.length}
        </p>
        <ol className={styles.route}>
          {STEPS.map((s, i) => (
            <li
              key={s.slug}
              className={styles.stop}
              data-state={i < index ? 'done' : i === index ? 'current' : 'todo'}
            >
              <button
                type="button"
                className={styles.stopButton}
                onClick={() => go(i)}
                aria-current={i === index ? 'step' : undefined}
              >
                <span className={styles.marker} aria-hidden="true">
                  {i < index ? <Icon name="check" size={14} /> : i + 1}
                </span>
                <span className={styles.stopLabel}>{s.title}</span>
              </button>
            </li>
          ))}
        </ol>
        {index >= 2 ? <SoFar /> : null}
      </nav>

      <section className={styles.content} aria-labelledby="step-title">
        <header className={styles.stepHeader}>
          <h1 id="step-title" ref={headingRef} tabIndex={-1} className={styles.stepTitle}>
            {step.title}
          </h1>
          <p className={styles.stepIntro}>{step.intro}</p>
        </header>
        <step.Editor />
        <footer className={styles.stepNav}>
          {index > 0 ? (
            <Button onClick={() => go(index - 1)}>
              <Icon name="chevronLeft" /> Back
            </Button>
          ) : (
            <span />
          )}
          {isLast ? (
            <Button variant="primary" onClick={finish}>
              See your plan <Icon name="chevronRight" />
            </Button>
          ) : (
            <Button variant="primary" onClick={() => go(index + 1)}>
              Next: {STEPS[index + 1]!.title} <Icon name="chevronRight" />
            </Button>
          )}
        </footer>
      </section>
    </div>
  )
}
