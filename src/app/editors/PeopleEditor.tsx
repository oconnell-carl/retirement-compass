import { newPerson } from '@/engine/factories'
import type { Person, Sex } from '@/engine/types'
import { ageWithSurvivalChance, survivalProbability } from '@/jurisdictions/ie/lifeExpectancy'
import { Choice, Switch, TextInput } from '@/app/components/Controls'
import { Field } from '@/app/components/Field'
import { NumberInput } from '@/app/components/NumberInput'
import { oddsInWords, percent } from '@/app/lib/format'
import { ageNow, isCouple, nameOf } from '@/app/lib/planHelpers'
import { useAppStore, usePlan } from '@/app/state/store'
import styles from './editors.module.css'

type SexChoice = Sex | 'unspecified'

function LifeExpectancyHint({ person, startYear }: { person: Person; startYear: number }) {
  const age = startYear - person.birthYear
  const reach = survivalProbability(person.sex, age, person.planToAge, startYear)
  const quarter = ageWithSurvivalChance(person.sex, age, startYear, 0.25)
  const who = person.sex === 'female' ? 'woman' : person.sex === 'male' ? 'man' : 'person'
  return (
    <>
      A {age}-year-old {who} in Ireland today has a 1 in 4 chance of living to {quarter} or beyond.
      The chance of reaching {person.planToAge} is about {percent(reach)} ({oddsInWords(reach)}).
      Planning past the average age keeps you from running short if you live longer.
    </>
  )
}

export function PeopleEditor() {
  const plan = usePlan()
  const update = useAppStore((s) => s.updatePlan)
  const couple = isCouple(plan)

  const setCouple = (value: boolean) =>
    update((p) => {
      if (value && p.household.people.length === 1) {
        const me = p.household.people[0]!
        p.household.people.push(
          newPerson('p2', p.startYear, {
            birthYear: me.birthYear,
            retirementAge: me.retirementAge,
            planToAge: me.planToAge,
          }),
        )
        p.household.married = true
      } else if (!value) {
        p.household.people = p.household.people.filter((x) => x.id === 'p1')
        p.pensions = p.pensions.filter((x) => x.owner === 'p1')
        p.household.married = false
        for (const person of p.household.people) {
          if (person.statePension.entitlement === 'qualifiedAdult')
            person.statePension.entitlement = 'own'
        }
      }
    })

  const edit = (id: Person['id'], recipe: (person: Person) => void) =>
    update((p) => {
      const person = p.household.people.find((x) => x.id === id)
      if (person) recipe(person)
    })

  return (
    <div className={styles.section}>
      <Field label="Who is this plan for?">
        <Choice
          value={couple ? 'couple' : 'single'}
          onChange={(v) => setCouple(v === 'couple')}
          options={[
            { value: 'single', label: 'Just me' },
            { value: 'couple', label: 'Me and my partner' },
          ]}
        />
      </Field>

      <div className={styles.people}>
        {plan.household.people.map((person) => (
          <div key={person.id} className={styles.person}>
            <h3 className={styles.personTitle}>{nameOf(person)}</h3>
            <Field label="First name" hint="Optional. Used to label the plan.">
              <TextInput
                value={person.name === 'You' || person.name === 'Your partner' ? '' : person.name}
                placeholder={person.id === 'p1' ? 'You' : 'Your partner'}
                onChange={(name) => edit(person.id, (x) => (x.name = name))}
              />
            </Field>
            <Field label="Age">
              <NumberInput
                unit="years"
                width="short"
                min={18}
                max={90}
                value={ageNow(plan, person)}
                onChange={(age) =>
                  edit(person.id, (x) => (x.birthYear = plan.startYear - Math.round(age)))
                }
              />
            </Field>
            <Field label="Sex" hint="Only used for life expectancy. Women live longer on average.">
              <Choice<SexChoice>
                value={person.sex ?? 'unspecified'}
                onChange={(v) => edit(person.id, (x) => (x.sex = v === 'unspecified' ? null : v))}
                options={[
                  { value: 'female', label: 'Female' },
                  { value: 'male', label: 'Male' },
                  { value: 'unspecified', label: 'Rather not say' },
                ]}
              />
            </Field>
            <Field
              label="Plan up to age"
              hint={<LifeExpectancyHint person={person} startYear={plan.startYear} />}
            >
              <NumberInput
                unit="years"
                width="short"
                min={ageNow(plan, person) + 1}
                max={105}
                value={person.planToAge}
                onChange={(age) => edit(person.id, (x) => (x.planToAge = Math.round(age)))}
              />
            </Field>
          </div>
        ))}
      </div>

      {couple ? (
        <Field
          label="Are you married or in a civil partnership?"
          hint="Married couples and civil partners are taxed together, which usually lowers the tax on pension income. A spouse can also inherit an ARF tax-free."
        >
          <Switch
            checked={plan.household.married}
            onChange={(married) => update((p) => (p.household.married = married))}
          >
            {plan.household.married ? 'Yes' : 'No, we live together'}
          </Switch>
        </Field>
      ) : null}
    </div>
  )
}
