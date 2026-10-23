import type { Person } from '@/engine/types'
import { Choice, Slider, Switch, Term } from '@/app/components/Controls'
import { Field, FieldRow } from '@/app/components/Field'
import { NumberInput } from '@/app/components/NumberInput'
import { euroCents, percent } from '@/app/lib/format'
import { ageNow, isCouple, nameOf, statePensionWeeklyToday } from '@/app/lib/planHelpers'
import { useAppStore, usePlan } from '@/app/state/store'
import styles from './editors.module.css'

type WorkKind = Person['work']['kind']
type Entitlement = Person['statePension']['entitlement']

export function WorkEditor() {
  const plan = usePlan()
  const update = useAppStore((s) => s.updatePlan)
  const couple = isCouple(plan)

  const edit = (id: Person['id'], recipe: (person: Person) => void) =>
    update((p) => {
      const person = p.household.people.find((x) => x.id === id)
      if (person) recipe(person)
    })

  return (
    <div className={styles.people}>
      {plan.household.people.map((person) => {
        const age = ageNow(plan, person)
        const working = person.work.kind !== 'notWorking'
        const estimate = statePensionWeeklyToday(plan, person)
        return (
          <div key={person.id} className={styles.person}>
            <h3 className={styles.personTitle}>{nameOf(person)}</h3>

            <Field label="Work">
              <Choice<WorkKind>
                value={person.work.kind}
                onChange={(kind) => edit(person.id, (x) => (x.work.kind = kind))}
                options={[
                  { value: 'employee', label: 'Employee' },
                  { value: 'selfEmployed', label: 'Self-employed' },
                  { value: 'notWorking', label: 'Not working' },
                ]}
              />
            </Field>

            {working ? (
              <>
                <Field label="Pay before tax" hint="Yearly. Include regular bonuses.">
                  <NumberInput
                    unit="euro"
                    suffix="a year"
                    max={5_000_000}
                    value={person.work.salary}
                    onChange={(v) => edit(person.id, (x) => (x.work.salary = v))}
                  />
                </Field>
                <Field label="Stop working at" aside={`age ${person.retirementAge}`}>
                  <Slider
                    label="Retirement age"
                    min={Math.max(50, age)}
                    max={75}
                    value={Math.max(person.retirementAge, Math.max(50, age))}
                    onChange={(v) => edit(person.id, (x) => (x.retirementAge = v))}
                    format={(v) => `age ${v}`}
                  />
                </Field>
              </>
            ) : (
              <Field
                label="Start drawing pensions at"
                aside={`age ${person.retirementAge}`}
                hint="Private pensions can usually be drawn from 60, or from 50 if you have left the job they came from."
              >
                <Slider
                  label="Age to start drawing pensions"
                  min={Math.max(50, age)}
                  max={75}
                  value={Math.max(person.retirementAge, Math.max(50, age))}
                  onChange={(v) => edit(person.id, (x) => (x.retirementAge = v))}
                  format={(v) => `age ${v}`}
                />
              </Field>
            )}

            <Field label="State Pension">
              <Choice<Entitlement>
                value={person.statePension.entitlement}
                onChange={(v) => edit(person.id, (x) => (x.statePension.entitlement = v))}
                options={[
                  { value: 'own', label: 'My own' },
                  ...(couple
                    ? [{ value: 'qualifiedAdult' as const, label: "On my partner's" }]
                    : []),
                  { value: 'none', label: 'None' },
                ]}
              />
            </Field>

            {person.statePension.entitlement === 'own' ? (
              <>
                <FieldRow>
                  <Field
                    label="Years of PRSI paid so far"
                    hint={
                      <>
                        Full years of work in Ireland. Your record is on{' '}
                        <a href="https://www.mywelfare.ie" target="_blank" rel="noreferrer">
                          MyWelfare.ie
                        </a>
                        .
                      </>
                    }
                  >
                    <NumberInput
                      unit="years"
                      max={55}
                      value={person.statePension.paidYears}
                      onChange={(v) => edit(person.id, (x) => (x.statePension.paidYears = v))}
                    />
                  </Field>
                  <Field
                    label="Years of credits or caring"
                    hint="Credited contributions and HomeCaring periods. Up to 20 years count."
                  >
                    <NumberInput
                      unit="years"
                      max={40}
                      value={person.statePension.creditedYears}
                      onChange={(v) => edit(person.id, (x) => (x.statePension.creditedYears = v))}
                    />
                  </Field>
                </FieldRow>
                <Field
                  label="Claim it at"
                  hint="You can claim from 66 or wait until 70. Each year you wait raises the weekly rate, to about 22% more at 70."
                >
                  <Choice<string>
                    value={String(person.statePension.claimAge)}
                    onChange={(v) => edit(person.id, (x) => (x.statePension.claimAge = Number(v)))}
                    options={[66, 67, 68, 69, 70].map((a) => ({
                      value: String(a),
                      label: String(a),
                    }))}
                  />
                </Field>
                <p className={styles.estimate}>
                  {estimate.share > 0 ? (
                    <>
                      On these figures you would get <strong>{percent(estimate.share, 0)}</strong>{' '}
                      of the full rate: about <strong>{euroCents(estimate.weekly)} a week</strong>{' '}
                      in today's money.
                    </>
                  ) : (
                    <>
                      You need at least 10 years of paid PRSI to qualify for the State Pension
                      (Contributory).
                    </>
                  )}
                </p>
              </>
            ) : person.statePension.entitlement === 'qualifiedAdult' ? (
              <p className={styles.estimate}>
                Your partner can claim an{' '}
                <Term explain="The Increase for a Qualified Adult is added to your partner's State Pension if your own income is low. It is reduced once your income passes €100 a week.">
                  increase for a qualified adult
                </Term>{' '}
                on their pension for you, if your own income is low.
              </p>
            ) : (
              <p className={styles.estimate}>
                For example, public servants who joined before April 1995 usually pay Class D PRSI
                and do not get the State Pension (Contributory).
              </p>
            )}

            {working ? (
              <Field
                label="Work after retiring?"
                hint="Part-time or consulting income in today's money."
              >
                <Switch
                  checked={person.partTime !== null}
                  onChange={(on) =>
                    edit(person.id, (x) => {
                      x.partTime = on
                        ? { income: 15_000, untilAge: Math.min(x.retirementAge + 5, 75) }
                        : null
                    })
                  }
                >
                  {person.partTime ? 'Yes' : 'No'}
                </Switch>
              </Field>
            ) : null}
            {person.partTime ? (
              <FieldRow>
                <Field label="Earning">
                  <NumberInput
                    unit="euro"
                    suffix="a year"
                    value={person.partTime.income}
                    onChange={(v) => edit(person.id, (x) => x.partTime && (x.partTime.income = v))}
                  />
                </Field>
                <Field label="Until age">
                  <NumberInput
                    unit="years"
                    min={person.retirementAge}
                    max={85}
                    value={person.partTime.untilAge}
                    onChange={(v) =>
                      edit(person.id, (x) => x.partTime && (x.partTime.untilAge = Math.round(v)))
                    }
                  />
                </Field>
              </FieldRow>
            ) : null}

            {working ? (
              <details className={styles.disclosure}>
                <summary>More about pay</summary>
                <div className={styles.disclosureBody}>
                  <Field
                    label="Pay rises above inflation"
                    hint="Yearly. Pension contributions set as a share of pay rise with it."
                  >
                    <NumberInput
                      unit="percent"
                      width="short"
                      min={-0.05}
                      max={0.1}
                      value={person.work.realGrowth}
                      onChange={(v) => edit(person.id, (x) => (x.work.realGrowth = v))}
                    />
                  </Field>
                </div>
              </details>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
