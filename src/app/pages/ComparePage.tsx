import { useState } from 'react'
import { Link, Redirect } from 'wouter'
import { usePlanAnalysis } from '@/app/analysis/usePlanAnalysis'
import { CompareChart } from '@/app/charts/CompareChart'
import { SCENARIO_COLORS } from '@/app/charts/series'
import { Switch } from '@/app/components/Controls'
import { planFacts } from '@/app/lib/facts'
import { euro, euroRounded, percent } from '@/app/lib/format'
import { nameOf } from '@/app/lib/planHelpers'
import { useAppStore, type Scenario } from '@/app/state/store'
import styles from './ComparePage.module.css'

const MAX = 3

function useScenarioResult(scenario: Scenario | undefined) {
  const plan = scenario?.plan
  const fallback = useAppStore((s) => s.scenarios[0]!.plan)
  const analysis = usePlanAnalysis(plan ?? fallback, { enabled: plan !== undefined })
  return plan ? { scenario: scenario!, analysis } : null
}

export function ComparePage() {
  const scenarios = useAppStore((s) => s.scenarios)
  const activeId = useAppStore((s) => s.activeId)
  const [selection, setChosen] = useState<string[]>(() => {
    const others = scenarios.filter((s) => s.id !== activeId).map((s) => s.id)
    return [activeId, ...others].slice(0, MAX)
  })
  // Drop any scenario deleted since it was picked.
  const chosen = selection.filter((id) => scenarios.some((s) => s.id === id))

  const picked = chosen.map((id) => scenarios.find((s) => s.id === id))
  // A fixed number of hooks: one per comparison slot.
  const r0 = useScenarioResult(picked[0])
  const r1 = useScenarioResult(picked[1])
  const r2 = useScenarioResult(picked[2])
  const results = [r0, r1, r2].filter((r): r is NonNullable<typeof r0> => r !== null)

  // Each scenario keeps the colour of its place in the saved list; clashes take a free slot.
  const colorOf = new Map<string, string>()
  for (const r of results) {
    const preferred = SCENARIO_COLORS[scenarios.indexOf(r.scenario) % SCENARIO_COLORS.length]!
    const taken = new Set(colorOf.values())
    colorOf.set(
      r.scenario.id,
      taken.has(preferred) ? SCENARIO_COLORS.find((c) => !taken.has(c))! : preferred,
    )
  }

  const series = results.map((r) => ({
    id: r.scenario.id,
    name: r.scenario.name,
    color: colorOf.get(r.scenario.id)!,
    startYear: r.scenario.plan.startYear,
    values: r.analysis.simulation?.bands.map((b) => b.p50) ?? r.analysis.projection.wealthReal,
  }))

  if (scenarios.length < 2) return <Redirect to="/plan" />

  const toggle = (id: string, on: boolean) =>
    setChosen((ids) => (on ? [...ids, id].slice(-MAX) : ids.filter((x) => x !== id)))

  const p1 = results[0]?.scenario.plan.household.people[0]
  const rows: Array<{ label: string; value: (r: (typeof results)[number]) => string }> = [
    {
      label: 'Retire at',
      value: (r) =>
        r.scenario.plan.household.people
          .filter((p) => p.work.kind !== 'notWorking')
          .map((p) => `${nameOf(p)} ${p.retirementAge}`)
          .join(', ') || 'Not working',
    },
    { label: 'Spending each month', value: (r) => euro(r.scenario.plan.spending.annual / 12) },
    {
      label: 'Money lasts',
      value: (r) => {
        const f = planFacts(r.scenario.plan, r.analysis.projection)
        return f.shortfall ? `Runs short at ${f.shortfall.age}` : `To ${f.endPerson.planToAge}`
      },
    },
    {
      label: 'Chance spending is covered',
      value: (r) => (r.analysis.simulation ? percent(r.analysis.simulation.successRate) : '…'),
    },
    {
      label: 'Pensions and savings at retirement',
      value: (r) => euroRounded(r.analysis.projection.summary.wealthAtSpendingStartReal),
    },
    {
      label: 'Left at the end, steady returns',
      value: (r) => euroRounded(r.analysis.projection.summary.endWealthReal),
    },
    {
      label: 'Tax paid over the plan',
      value: (r) => euroRounded(r.analysis.projection.summary.lifetimeTaxReal),
    },
  ]

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Compare scenarios</h1>
        <p className={styles.intro}>
          Up to three side by side, in today's money. To make another, use Save a copy on{' '}
          <Link href="/plan">your plan</Link> and change it.
        </p>
      </header>

      <fieldset className={styles.picker}>
        <legend className={styles.pickerLegend}>Show</legend>
        {scenarios.map((s) => (
          <Switch key={s.id} checked={chosen.includes(s.id)} onChange={(on) => toggle(s.id, on)}>
            {s.name}
          </Switch>
        ))}
      </fieldset>

      {results.length > 0 && p1 ? (
        <>
          <section className={styles.section} aria-labelledby="compare-chart">
            <h2 id="compare-chart">Pensions and savings over time, typical outcome</h2>
            <CompareChart
              series={series}
              birthYear={p1.birthYear}
              ageLabel={nameOf(p1) === 'You' ? 'Your age' : `${nameOf(p1)}'s age`}
            />
          </section>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="visually-hidden">Measure</span>
                  </th>
                  {results.map((r) => (
                    <th key={r.scenario.id} scope="col">
                      <span
                        className={styles.key}
                        style={{ background: colorOf.get(r.scenario.id) }}
                      />
                      {r.scenario.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    {results.map((r) => (
                      <td key={r.scenario.id}>{row.value(r)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className={styles.intro}>Pick at least one scenario to compare.</p>
      )}
    </div>
  )
}
