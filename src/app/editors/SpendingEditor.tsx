import { Button } from '@/app/components/Button'
import { Switch } from '@/app/components/Controls'
import { Field, FieldRow } from '@/app/components/Field'
import { NumberInput } from '@/app/components/NumberInput'
import { euro } from '@/app/lib/format'
import { isCouple, takeHomeNow } from '@/app/lib/planHelpers'
import { useAppStore, usePlan } from '@/app/state/store'
import styles from './editors.module.css'

export function SpendingEditor() {
  const plan = usePlan()
  const update = useAppStore((s) => s.updatePlan)
  const monthly = plan.spending.annual / 12
  const takeHome = takeHomeNow(plan) / 12
  const suggestion = Math.round((takeHome * (2 / 3)) / 50) * 50
  const later = plan.spending.laterLife

  return (
    <div className={styles.section}>
      <Field
        label="Spending each month in retirement"
        hint={`In today's money, after tax. Include everything: bills, food, travel, helping family.${isCouple(plan) ? ' For the two of you together.' : ''}`}
      >
        <NumberInput
          unit="euro"
          suffix="a month"
          width="short"
          value={monthly}
          onChange={(v) => update((p) => (p.spending.annual = v * 12))}
        />
      </Field>
      {takeHome > 0 ? (
        <div className={styles.list}>
          <p className={styles.estimate}>
            {isCouple(plan) ? 'Your take-home pay together' : 'Your take-home pay'} is about{' '}
            <strong>{euro(takeHome)} a month</strong> after tax and pension payments. Many people
            aim to spend around two thirds of that once the mortgage is paid and work costs stop.
          </p>
          <Button
            size="sm"
            className={styles.inlineButton}
            onClick={() => update((p) => (p.spending.annual = suggestion * 12))}
          >
            Use {euro(suggestion)} a month
          </Button>
        </div>
      ) : null}

      <Field
        label="Spend less later in retirement?"
        hint="People often spend less in their late 70s and 80s, though care costs can rise."
      >
        <Switch
          checked={later !== null}
          onChange={(on) =>
            update((p) => (p.spending.laterLife = on ? { fromAge: 78, change: -0.15 } : null))
          }
        >
          {later ? 'Yes' : 'No, keep it the same'}
        </Switch>
      </Field>
      {later ? (
        <FieldRow>
          <Field label="From age" hint={isCouple(plan) ? 'Age of the older of you.' : undefined}>
            <NumberInput
              unit="years"
              min={60}
              max={100}
              value={later.fromAge}
              onChange={(v) =>
                update(
                  (p) => p.spending.laterLife && (p.spending.laterLife.fromAge = Math.round(v)),
                )
              }
            />
          </Field>
          <Field label="Spend less by">
            <NumberInput
              unit="percent"
              min={0}
              max={0.8}
              value={-later.change}
              onChange={(v) =>
                update((p) => p.spending.laterLife && (p.spending.laterLife.change = -v))
              }
            />
          </Field>
        </FieldRow>
      ) : null}

      {isCouple(plan) ? (
        <Field
          label="If one of you is left on your own, spending drops to"
          hint="Many costs are shared, so one person usually needs 60% to 80% of what two spend."
        >
          <NumberInput
            unit="percent"
            width="short"
            min={0.3}
            max={1}
            value={plan.spending.survivorShare}
            onChange={(v) => update((p) => (p.spending.survivorShare = v))}
          />
        </Field>
      ) : null}
    </div>
  )
}
