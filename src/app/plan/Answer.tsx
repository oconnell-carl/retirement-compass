import type { SimulationSummary } from '@/engine/montecarlo'
import type { Projection } from '@/engine/projection'
import type { Plan } from '@/engine/types'
import { Term } from '@/app/components/Controls'
import { planFacts } from '@/app/lib/facts'
import { euroRounded, oddsInWords, percent } from '@/app/lib/format'
import { isCouple, nameOf } from '@/app/lib/planHelpers'
import styles from './plan.module.css'

const STEADY = (
  <Term explain="Every year earns the typical return for your investment mix. Real markets rise and fall; the contours on the chart show that range, and the chance figure counts how often spending is covered across a thousand market paths.">
    steady returns
  </Term>
)

const pathsNote = (rate: number) =>
  rate >= 0.95
    ? 'Nearly every market path'
    : rate <= 0.02
      ? 'Almost no market paths'
      : `${oddsInWords(rate)} market paths`

export function Answer({
  plan,
  projection,
  simulation,
}: {
  plan: Plan
  projection: Projection
  simulation: SimulationSummary | null
}) {
  const facts = planFacts(plan, projection)
  const couple = isCouple(plan)
  const end = facts.endPerson
  const endName = nameOf(end)

  const headline = facts.shortfall
    ? couple
      ? `Your money runs short when ${nameOf(facts.shortfall.person) === 'You' ? 'you are' : `${nameOf(facts.shortfall.person)} is`} ${facts.shortfall.age}.`
      : `Your money runs short at ${facts.shortfall.age}.`
    : couple
      ? `Your plan works until ${endName === 'You' ? 'you are' : `${endName} is`} ${end.planToAge}.`
      : `Your plan works to age ${end.planToAge}.`

  return (
    <section className={styles.answer} aria-labelledby="answer">
      <h1 id="answer" className={styles.headline}>
        {headline}
      </h1>
      <p className={styles.subline}>
        {facts.shortfall ? (
          <>
            With {STEADY}, that is {facts.shortfall.yearsEarly}{' '}
            {facts.shortfall.yearsEarly === 1 ? 'year' : 'years'} before the end of your plan, and
            spending falls short from then on.
          </>
        ) : (
          <>
            With {STEADY}, about {euroRounded(facts.endWealthReal)} in today's money would be left
            at the end.
          </>
        )}
      </p>

      <dl className={styles.stats}>
        <div className={styles.stat}>
          <dt className={styles.statLabel}>Pensions and savings when you retire</dt>
          <dd className={styles.statValue}>{euroRounded(facts.wealthAtRetirementReal)}</dd>
          <dd className={styles.statNote}>
            {facts.retirementYear ? `In ${facts.retirementYear}, today's money` : 'Today'}
          </dd>
        </div>
        {facts.guaranteed ? (
          <div className={styles.stat}>
            <dt className={styles.statLabel}>Spending covered by income for life</dt>
            <dd className={styles.statValue}>{percent(Math.min(facts.guaranteed.share, 9.99))}</dd>
            <dd className={styles.statNote}>
              State Pension
              {plan.pensions.some((p) => p.type === 'definedBenefit')
                ? ' and DB pensions'
                : ''}{' '}
              from {facts.guaranteed.year}, after tax
            </dd>
          </div>
        ) : null}
        <div className={styles.stat}>
          <dt className={styles.statLabel}>Chance spending is covered</dt>
          <dd
            className={[
              styles.statValue,
              simulation && simulation.successRate < 0.5 ? styles.critical : '',
            ].join(' ')}
          >
            {simulation ? percent(simulation.successRate) : '…'}
          </dd>
          <dd className={styles.statNote}>
            {simulation ? pathsNote(simulation.successRate) : 'Running the market paths'}
          </dd>
        </div>
        <div className={styles.stat}>
          <dt className={styles.statLabel}>
            Chance {couple ? 'at least one of you lives' : 'you live'} that long
          </dt>
          <dd className={styles.statValue}>{percent(facts.survival)}</dd>
          <dd className={styles.statNote}>From CSO life tables, with improving longevity</dd>
        </div>
      </dl>
    </section>
  )
}
