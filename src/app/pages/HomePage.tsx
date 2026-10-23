import { useMemo } from 'react'
import { useLocation } from 'wouter'
import { usePlanAnalysis } from '@/app/analysis/usePlanAnalysis'
import { RouteMap } from '@/app/charts/RouteMap'
import { Button } from '@/app/components/Button'
import { examplePlan } from '@/app/lib/examples'
import { currentYear, useAppStore } from '@/app/state/store'
import styles from './HomePage.module.css'

export function HomePage() {
  const [, navigate] = useLocation()
  const wizardDone = useAppStore((s) => s.wizardDone)
  const wizardStep = useAppStore((s) => s.wizardStep)
  const startNew = useAppStore((s) => s.startNew)
  const finishWizard = useAppStore((s) => s.finishWizard)
  const example = useMemo(() => examplePlan(currentYear()), [])
  const { projection, simulation } = usePlanAnalysis(example, { delay: 0 })
  const started = wizardDone || wizardStep > 0

  const tryExample = () => {
    startNew(examplePlan(currentYear()), 'Example: Aoife and Ciarán')
    finishWizard()
    navigate('/plan')
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.intro}>
          <h1>See how far your pension will take you.</h1>
          <p className={styles.lede}>
            Retirement Compass maps your pensions, State Pension and savings year by year, with
            Irish tax and pension rules built in. It takes about ten minutes and nothing you enter
            leaves your browser.
          </p>
          <div className={styles.actions}>
            {started ? (
              <>
                <Button variant="primary" onClick={() => navigate(wizardDone ? '/plan' : '/start')}>
                  Continue your plan
                </Button>
                <Button
                  onClick={() => {
                    startNew()
                    navigate('/start')
                  }}
                >
                  Start a new plan
                </Button>
              </>
            ) : (
              <>
                <Button variant="primary" onClick={() => navigate('/start')}>
                  Start your plan
                </Button>
                <Button onClick={tryExample}>Try an example</Button>
              </>
            )}
          </div>
        </div>
        <figure className={styles.demo}>
          <RouteMap
            plan={example}
            projection={projection}
            simulation={simulation}
            height={300}
            minimal
          />
          <figcaption className={styles.caption}>
            An example couple, Aoife and Ciarán, aged 41 and 43. The line is the typical path of
            their pensions and savings in today's money; the shaded contours hold 8 in 10 market
            outcomes.
          </figcaption>
        </figure>
      </section>

      <section className={styles.points} aria-label="What it covers">
        <div className={styles.point}>
          <h2 className={styles.pointTitle}>Irish rules, kept current</h2>
          <p>
            Income tax, USC and PRSI from Budget 2027. The State Pension by contribution record,
            including deferring to 70. ARF minimum withdrawals, lump sum limits and auto-enrolment.
          </p>
        </div>
        <div className={styles.point}>
          <h2 className={styles.pointTitle}>For one person or two</h2>
          <p>
            Couples are taxed together, can claim on each other's State Pension and inherit each
            other's pensions. The plan follows both of you, then whoever is left.
          </p>
        </div>
        <div className={styles.point}>
          <h2 className={styles.pointTitle}>Good years and bad ones</h2>
          <p>
            Your plan is tested against a thousand possible markets, so you see the odds of your
            money lasting as well as the typical outcome.
          </p>
        </div>
        <div className={styles.point}>
          <h2 className={styles.pointTitle}>Private by design</h2>
          <p>
            There is no account and no server. Your figures stay on this device unless you choose to
            share a link.
          </p>
        </div>
      </section>
    </div>
  )
}
