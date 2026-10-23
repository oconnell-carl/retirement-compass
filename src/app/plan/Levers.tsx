import type { Plan } from '@/engine/types'
import type { SolverResults } from '@/app/analysis/analysis'
import { Button } from '@/app/components/Button'
import { Slider } from '@/app/components/Controls'
import { Field } from '@/app/components/Field'
import { euro } from '@/app/lib/format'
import { ageNow, isCouple, nameOf } from '@/app/lib/planHelpers'
import { NO_CHANGES, type WhatIf } from '@/app/lib/whatIf'
import styles from './plan.module.css'

interface Suggestion {
  title: string
  detail: string
  apply: WhatIf
}

function retirementAges(plan: Plan, shift: number): string {
  const earners = plan.household.people.filter((p) => p.work.kind !== 'notWorking')
  if (!isCouple(plan) || earners.length < 2)
    return `at ${(earners[0]?.retirementAge ?? 65) + shift}`
  return earners
    .map((p) => `${nameOf(p) === 'You' ? 'you' : nameOf(p)} at ${p.retirementAge + shift}`)
    .join(' and ')
}

export function Levers({
  plan,
  solvers,
  success,
  whatIf,
  onWhatIf,
}: {
  plan: Plan
  solvers: SolverResults | null
  success: boolean
  whatIf: WhatIf
  onWhatIf: (w: WhatIf) => void
}) {
  const earners = plan.household.people.filter((p) => p.work.kind !== 'notWorking')
  const lead = earners[0] ?? plan.household.people[0]!
  const leadAge = ageNow(plan, lead)
  const monthly = Math.round(plan.spending.annual / 12)

  const suggestions: Suggestion[] = []
  if (solvers) {
    const change = solvers.retirementAgeChange
    if (!success) {
      if (change !== null && change > 0) {
        suggestions.push({
          title: `Work ${change} more ${change === 1 ? 'year' : 'years'}`,
          detail: `Retire ${retirementAges(plan, change)}`,
          apply: { ...NO_CHANGES, retirementShift: change },
        })
      }
      if (solvers.extraSavingNeeded) {
        suggestions.push({
          title: `Pay ${euro(solvers.extraSavingNeeded)} a month more into a pension`,
          detail: 'Before tax relief, rising with pay, into a PRSA',
          apply: { ...NO_CHANGES, extraMonthly: solvers.extraSavingNeeded },
        })
      }
      if (solvers.sustainableSpending > 0) {
        suggestions.push({
          title: `Spend ${euro(solvers.sustainableSpending / 12)} a month`,
          detail: `Instead of ${euro(monthly)}, in today's money`,
          apply: { ...NO_CHANGES, spending: solvers.sustainableSpending },
        })
      }
    } else {
      if (change !== null && change < 0) {
        suggestions.push({
          title: `You could retire ${-change} ${change === -1 ? 'year' : 'years'} earlier`,
          detail: `Retire ${retirementAges(plan, change)}`,
          apply: { ...NO_CHANGES, retirementShift: change },
        })
      }
      if (solvers.sustainableSpending > plan.spending.annual + 600) {
        suggestions.push({
          title: `You could spend up to ${euro(solvers.sustainableSpending / 12)} a month`,
          detail: `Instead of ${euro(monthly)}, in today's money`,
          apply: { ...NO_CHANGES, spending: solvers.sustainableSpending },
        })
      }
    }
  }

  const spending = whatIf.spending ?? plan.spending.annual
  const minShift = Math.max(50, leadAge) - lead.retirementAge
  const maxShift = 75 - lead.retirementAge

  return (
    <section className={styles.section} aria-labelledby="levers">
      <header className={styles.sectionHeader}>
        <h2 id="levers">What would change the answer</h2>
        <p className={styles.sectionIntro}>
          {success
            ? 'Your plan has room to spare on steady returns. Here is how much.'
            : 'Any one of these would make the plan work on steady returns. Try them, or mix your own below.'}
        </p>
      </header>
      <div className={styles.levers}>
        <div>
          {solvers === null ? (
            <p className={styles.sectionIntro}>Working out the options…</p>
          ) : suggestions.length === 0 ? (
            <p className={styles.sectionIntro}>
              {success
                ? 'The plan is close to its limit: spending more or retiring earlier would leave a gap.'
                : 'No single change up to 15 years of extra work or €10,000 a month of saving closes the gap. Try lowering spending with the sliders.'}
            </p>
          ) : (
            <ul className={styles.suggestions}>
              {suggestions.map((s) => (
                <li key={s.title} className={styles.suggestion}>
                  <span className={styles.suggestionText}>
                    <span className={styles.suggestionTitle}>{s.title}</span>
                    <span className={styles.suggestionDetail}>{s.detail}</span>
                  </span>
                  <Button size="sm" onClick={() => onWhatIf(s.apply)}>
                    Try it
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.sliders}>
          <h3 className={styles.slidersTitle}>Try your own changes</h3>
          {earners.length > 0 ? (
            <Field label="Stop working" aside={retirementAges(plan, whatIf.retirementShift)}>
              <Slider
                label="Change in retirement age"
                min={minShift}
                max={maxShift}
                value={whatIf.retirementShift}
                onChange={(v) => onWhatIf({ ...whatIf, retirementShift: v })}
                format={(v) => retirementAges(plan, v)}
              />
            </Field>
          ) : null}
          <Field label="Spend each month" aside={euro(spending / 12)}>
            <Slider
              label="Monthly spending"
              min={500}
              max={Math.max(15_000, Math.ceil(((plan.spending.annual / 12) * 2) / 500) * 500)}
              step={50}
              value={Math.round(spending / 12)}
              onChange={(v) => onWhatIf({ ...whatIf, spending: v * 12 })}
              format={(v) => `${euro(v)} a month`}
            />
          </Field>
          {earners.some((p) => ageNow(plan, p) < p.retirementAge + whatIf.retirementShift) ? (
            <Field label="Extra pension saving" aside={`${euro(whatIf.extraMonthly)} a month`}>
              <Slider
                label="Extra monthly pension saving"
                min={0}
                max={3_000}
                step={25}
                value={whatIf.extraMonthly}
                onChange={(v) => onWhatIf({ ...whatIf, extraMonthly: v })}
                format={(v) => `${euro(v)} a month`}
              />
            </Field>
          ) : null}
        </div>
      </div>
    </section>
  )
}
