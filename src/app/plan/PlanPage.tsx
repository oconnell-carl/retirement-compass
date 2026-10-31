import { useMemo, useState } from 'react'
import { Redirect } from 'wouter'
import { usePlanAnalysis } from '@/app/analysis/usePlanAnalysis'
import { IncomeChart } from '@/app/charts/IncomeChart'
import { RouteMap } from '@/app/charts/RouteMap'
import { Button } from '@/app/components/Button'
import { Notice } from '@/app/components/Controls'
import { INVESTMENT_LABELS } from '@/app/lib/labels'
import { percent } from '@/app/lib/format'
import { applyWhatIf, hasChanges, NO_CHANGES, type WhatIf } from '@/app/lib/whatIf'
import { useActiveScenario, useAppStore } from '@/app/state/store'
import { Answer } from './Answer'
import { EditDrawer } from './EditDrawer'
import { Levers } from './Levers'
import { Notes } from './Notes'
import { ScenarioBar } from './ScenarioBar'
import { YearTable } from './YearTable'
import styles from './plan.module.css'

const STALE_AFTER_MS = 182 * 24 * 60 * 60 * 1000

const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })

export function PlanPage() {
  const scenario = useActiveScenario()
  const wizardDone = useAppStore((s) => s.wizardDone)
  const replacePlan = useAppStore((s) => s.replacePlan)
  const saveAsScenario = useAppStore((s) => s.saveAsScenario)
  const [whatIf, setWhatIf] = useState<WhatIf>(NO_CHANGES)
  const [editing, setEditing] = useState(false)
  const [section, setSection] = useState('you')
  const [openedAt] = useState(() => Date.now())

  const plan = scenario.plan
  const stale = openedAt - scenario.updatedAt > STALE_AFTER_MS
  const exploring = hasChanges(whatIf)
  const shown = useMemo(() => applyWhatIf(plan, whatIf), [plan, whatIf])
  const analysis = usePlanAnalysis(shown)
  // Suggestions come from the saved plan, so they hold still while the sliders move.
  const saved = usePlanAnalysis(plan, { enabled: exploring })
  const base = exploring ? saved : analysis

  if (!wizardDone) return <Redirect to="/start" />

  const a = plan.assumptions
  const openEditor = (slug: string) => {
    setSection(slug)
    setEditing(true)
  }

  return (
    <div className={styles.page}>
      <ScenarioBar onEdit={() => openEditor('you')} />

      {stale ? (
        <Notice tone="warning">
          <p>
            This plan was last changed on {formatDate(scenario.updatedAt)}. Pension and savings
            values will have moved since then, so update them from your latest statements.
          </p>
          <Button size="sm" onClick={() => openEditor('pensions')}>
            Update pension values
          </Button>
        </Notice>
      ) : null}

      <Answer plan={shown} projection={analysis.projection} simulation={analysis.simulation} />

      <section className={styles.section} aria-labelledby="route">
        <header className={styles.sectionHeader}>
          <h2 id="route">Your pensions and savings over time</h2>
          <p className={styles.sectionIntro}>
            In today's money. The darker line is the typical path; the contours show how much better
            or worse markets could make it. Triangles mark the milestones along the way.
          </p>
        </header>
        <RouteMap
          plan={shown}
          projection={analysis.projection}
          simulation={analysis.simulation}
          pending={analysis.pending}
          height={440}
        />
      </section>

      <section className={styles.section} aria-labelledby="income">
        <header className={styles.sectionHeader}>
          <h2 id="income">Where your spending money comes from</h2>
          <p className={styles.sectionIntro}>
            Each month in retirement, after tax, in today's money. The line is the spending you
            asked for.
          </p>
        </header>
        <IncomeChart plan={shown} projection={analysis.projection} />
      </section>

      <Levers
        plan={plan}
        solvers={base.solvers}
        success={base.projection.summary.success}
        whatIf={whatIf}
        onWhatIf={setWhatIf}
      />

      <Notes plan={shown} projection={analysis.projection} />

      <YearTable plan={shown} projection={analysis.projection} />

      <p className={styles.assumptionLine}>
        Assumes inflation of {percent(a.inflation, 1)},{' '}
        {INVESTMENT_LABELS[a.investment.beforeRetirement].toLowerCase()} investments before
        retirement and {INVESTMENT_LABELS[a.investment.inRetirement].toLowerCase()} after.{' '}
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => openEditor('assumptions')}
        >
          Change assumptions
        </button>
      </p>

      {exploring ? (
        <div className={styles.whatIfBar} role="region" aria-label="Unsaved changes">
          <span className={styles.whatIfText}>You are looking at changes that are not saved.</span>
          <div className={styles.whatIfActions}>
            <Button size="sm" onClick={() => setWhatIf(NO_CHANGES)}>
              Undo changes
            </Button>
            <Button
              size="sm"
              onClick={() => {
                saveAsScenario(`${scenario.name} (what if)`, applyWhatIf(plan, whatIf, true))
                setWhatIf(NO_CHANGES)
              }}
            >
              Save as a new scenario
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                replacePlan(applyWhatIf(plan, whatIf, true))
                setWhatIf(NO_CHANGES)
              }}
            >
              Keep these changes
            </Button>
          </div>
        </div>
      ) : null}

      <EditDrawer
        open={editing}
        onOpenChange={setEditing}
        section={section}
        onSectionChange={setSection}
      />
    </div>
  )
}
