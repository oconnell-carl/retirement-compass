import { useEffect, useState } from 'react'
import { Redirect, useLocation } from 'wouter'
import type { Pension } from '@/engine/types'
import { usePlanAnalysis } from '@/app/analysis/usePlanAnalysis'
import { IncomeChart } from '@/app/charts/IncomeChart'
import { RouteMap } from '@/app/charts/RouteMap'
import { Button } from '@/app/components/Button'
import { INVESTMENT_LABELS, PENSION_TYPE_LABELS } from '@/app/lib/labels'
import { euro, percent } from '@/app/lib/format'
import { ageNow, nameOf } from '@/app/lib/planHelpers'
import { Answer } from '@/app/plan/Answer'
import { Notes } from '@/app/plan/Notes'
import { useActiveScenario, useAppStore } from '@/app/state/store'
import styles from './PrintPage.module.css'

function pensionSummary(p: Pension): string {
  switch (p.type) {
    case 'personal':
      return `${euro(p.value)}, paying ${euro(p.monthlyContribution)} a month`
    case 'workplace':
      return `${euro(p.value)}, paying ${percent(p.employeeShare, 1)} with ${percent(p.employerShare, 1)} from the employer`
    case 'autoEnrolment':
      return `${euro(p.value)}${p.contributing ? ', paying in' : ''}`
    case 'definedBenefit':
      return p.method === 'statement'
        ? `${euro(p.statementPension)} a year and ${euro(p.statementLumpSum)} lump sum at ${p.normalPensionAge}`
        : `Built up from pay, payable from ${p.normalPensionAge}`
    case 'drawdown':
      return euro(p.value)
  }
}

export function PrintPage() {
  const scenario = useActiveScenario()
  const wizardDone = useAppStore((s) => s.wizardDone)
  const [, navigate] = useLocation()
  const plan = scenario.plan
  const analysis = usePlanAnalysis(plan, { delay: 0 })

  useEffect(() => {
    if (!analysis.simulation) return
    const timer = setTimeout(() => window.print(), 400)
    return () => clearTimeout(timer)
  }, [analysis.simulation])

  const [today] = useState(() =>
    new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' }),
  )

  if (!wizardDone) return <Redirect to="/start" />
  const a = plan.assumptions

  return (
    <article className={styles.page}>
      <div className={styles.toolbar}>
        <Button onClick={() => navigate('/plan')}>Back to your plan</Button>
        <Button variant="primary" onClick={() => window.print()}>
          Print or save as PDF
        </Button>
      </div>

      <header className={styles.header}>
        <p className={styles.meta}>
          Retirement Compass, {scenario.name}, {today}
        </p>
      </header>

      <Answer plan={plan} projection={analysis.projection} simulation={analysis.simulation} />

      <section className={styles.block}>
        <h2>Pensions and savings over time</h2>
        <RouteMap
          plan={plan}
          projection={analysis.projection}
          simulation={analysis.simulation}
          height={340}
        />
      </section>

      <section className={styles.block}>
        <h2>Where spending money comes from</h2>
        <IncomeChart plan={plan} projection={analysis.projection} height={260} />
      </section>

      <section className={styles.block}>
        <h2>What the plan is based on</h2>
        <dl className={styles.facts}>
          {plan.household.people.map((p) => (
            <div key={p.id}>
              <dt>{nameOf(p)}</dt>
              <dd>
                Age {ageNow(plan, p)}
                {p.work.kind !== 'notWorking'
                  ? `, earning ${euro(p.work.salary)}, retiring at ${p.retirementAge}`
                  : ''}
                , planning to {p.planToAge}. State Pension:{' '}
                {p.statePension.entitlement === 'own'
                  ? `own, claimed at ${p.statePension.claimAge}`
                  : p.statePension.entitlement === 'qualifiedAdult'
                    ? 'as a qualified adult'
                    : 'none'}
                .
              </dd>
            </div>
          ))}
          {plan.pensions.map((p) => (
            <div key={p.id}>
              <dt>
                {p.name}
                {p.name !== PENSION_TYPE_LABELS[p.type] ? ` (${PENSION_TYPE_LABELS[p.type]})` : ''}
              </dt>
              <dd>{pensionSummary(p)}</dd>
            </div>
          ))}
          <div>
            <dt>Savings</dt>
            <dd>
              {euro(plan.savings.value)}, adding {euro(plan.savings.monthly)} a month
            </dd>
          </div>
          <div>
            <dt>Spending in retirement</dt>
            <dd>{euro(plan.spending.annual / 12)} a month in today's money</dd>
          </div>
          <div>
            <dt>Assumptions</dt>
            <dd>
              Inflation {percent(a.inflation, 1)}.{' '}
              {INVESTMENT_LABELS[a.investment.beforeRetirement]} before retirement,{' '}
              {INVESTMENT_LABELS[a.investment.inRetirement].toLowerCase()} after. Tax rules from
              Budget 2027
              {a.indexTaxBands ? ', rising with inflation' : ', frozen'}.
            </dd>
          </div>
        </dl>
      </section>

      <Notes plan={plan} projection={analysis.projection} />

      <p className={styles.disclaimer}>
        This is an illustration from a planning tool, not financial advice. Investment returns,
        inflation and tax and pension rules will change. Check figures with your pension provider,
        Revenue and the Department of Social Protection, and consider a financial adviser regulated
        by the Central Bank of Ireland before making decisions.
      </p>
    </article>
  )
}
