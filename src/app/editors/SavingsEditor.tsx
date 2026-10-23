import { newId } from '@/engine/factories'
import type { LifeEvent } from '@/engine/types'
import { Button } from '@/app/components/Button'
import { Choice, Select, TextInput } from '@/app/components/Controls'
import { Field, FieldRow } from '@/app/components/Field'
import { Icon } from '@/app/components/Icon'
import { NumberInput } from '@/app/components/NumberInput'
import { list } from '@/app/lib/format'
import { nameOf } from '@/app/lib/planHelpers'
import { useAppStore, usePlan } from '@/app/state/store'
import styles from './editors.module.css'

const EVENT_LABELS: Record<LifeEvent['kind'], string> = {
  windfall: 'Money coming in',
  expense: 'A big expense',
  pensionTopUp: 'A one-off pension payment',
}

const EVENT_NAMES: Record<LifeEvent['kind'], string> = {
  windfall: 'Inheritance',
  expense: 'New car',
  pensionTopUp: 'Pension top-up',
}

export function SavingsEditor() {
  const plan = usePlan()
  const update = useAppStore((s) => s.updatePlan)
  const savings = plan.savings
  const invested = savings.investment !== 'cash'
  const dcPensions = plan.pensions.filter(
    (p) => p.type === 'personal' || p.type === 'workplace' || p.type === 'autoEnrolment',
  )

  const addEvent = (kind: LifeEvent['kind']) =>
    update((p) =>
      p.events.push({
        id: newId('event'),
        name: EVENT_NAMES[kind],
        year: p.startYear + 5,
        amount: kind === 'expense' ? 20_000 : 25_000,
        kind,
        pensionId: kind === 'pensionTopUp' ? (dcPensions[0]?.id ?? null) : null,
      }),
    )

  const editEvent = (id: string, recipe: (e: LifeEvent) => void) =>
    update((p) => {
      const e = p.events.find((x) => x.id === id)
      if (e) recipe(e)
    })

  const agesIn = (year: number) =>
    list(
      plan.household.people.map(
        (person) =>
          `${nameOf(person) === 'You' ? 'you' : nameOf(person)} ${year - person.birthYear}`,
      ),
    )

  return (
    <div className={styles.section}>
      <FieldRow>
        <Field
          label="Savings and investments outside pensions"
          hint="Deposits, shares, funds. Leave out your home."
        >
          <NumberInput
            unit="euro"
            value={savings.value}
            onChange={(v) => update((p) => (p.savings.value = v))}
          />
        </Field>
        <Field
          label="Saving each month"
          hint="Until the first of you stops working. Rises with inflation."
        >
          <NumberInput
            unit="euro"
            suffix="a month"
            value={savings.monthly}
            onChange={(v) => update((p) => (p.savings.monthly = v))}
          />
        </Field>
      </FieldRow>
      <Field label="Held mostly in">
        <Choice
          value={invested ? 'invested' : 'cash'}
          onChange={(v) =>
            update((p) => {
              p.savings.investment = v === 'cash' ? 'cash' : 'balanced'
              p.savings.taxOnGrowth = v === 'cash' ? 0.33 : 0.38
            })
          }
          options={[
            {
              value: 'cash',
              label: 'Cash and deposits',
              description: 'Interest taxed at 33% DIRT.',
            },
            {
              value: 'invested',
              label: 'Investment funds',
              description: 'Balanced mix, gains taxed at 38% exit tax.',
            },
          ]}
        />
      </Field>

      <div className={styles.person}>
        <h3 className={styles.personTitle}>One-off money in or out</h3>
        <p className={styles.estimate}>
          An inheritance, selling a property, paying for a wedding or college. Amounts are in
          today's money.
        </p>
        <div className={styles.list}>
          {plan.events.length === 0 ? <p className={styles.empty}>Nothing added.</p> : null}
          {plan.events.map((event) => (
            <div key={event.id} className={styles.item}>
              <div className={styles.itemHeader}>
                <span className={styles.itemType}>{EVENT_LABELS[event.kind]}</span>
                <Button
                  variant="danger"
                  size="sm"
                  aria-label={`Remove ${event.name}`}
                  onClick={() =>
                    update((p) => (p.events = p.events.filter((x) => x.id !== event.id)))
                  }
                >
                  <Icon name="trash" size={16} /> Remove
                </Button>
              </div>
              <FieldRow>
                <Field label="What it is">
                  <TextInput
                    value={event.name}
                    onChange={(name) => editEvent(event.id, (e) => (e.name = name))}
                  />
                </Field>
                <Field label="Amount">
                  <NumberInput
                    unit="euro"
                    value={event.amount}
                    onChange={(v) => editEvent(event.id, (e) => (e.amount = v))}
                  />
                </Field>
                <Field label="Year" hint={agesIn(event.year)}>
                  <NumberInput
                    min={plan.startYear}
                    max={plan.startYear + 80}
                    value={event.year}
                    onChange={(v) => editEvent(event.id, (e) => (e.year = Math.round(v)))}
                  />
                </Field>
              </FieldRow>
              {event.kind === 'pensionTopUp' ? (
                <Field label="Paid into">
                  {dcPensions.length ? (
                    <Select<string>
                      value={event.pensionId ?? dcPensions[0]!.id}
                      onChange={(id) => editEvent(event.id, (e) => (e.pensionId = id))}
                      options={dcPensions.map((p) => ({ value: p.id, label: p.name }))}
                    />
                  ) : (
                    <p className={styles.empty}>Add a pension first.</p>
                  )}
                </Field>
              ) : null}
            </div>
          ))}
        </div>
        <div className={styles.addRow}>
          {(Object.keys(EVENT_LABELS) as LifeEvent['kind'][]).map((kind) => (
            <Button key={kind} size="sm" onClick={() => addEvent(kind)}>
              <Icon name="plus" size={16} /> {EVENT_LABELS[kind]}
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}
