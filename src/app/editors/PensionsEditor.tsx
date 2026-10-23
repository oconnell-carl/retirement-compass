import { indexationOf } from '@/engine/projection'
import { newPension } from '@/engine/factories'
import type {
  DbMethod,
  DefinedBenefitPension,
  InvestmentChoice,
  Pension,
  PensionType,
  Person,
} from '@/engine/types'
import { ireland } from '@/jurisdictions/ie'
import { Button } from '@/app/components/Button'
import { Choice, Notice, Select, Switch, Term, TextInput } from '@/app/components/Controls'
import { Field, FieldRow } from '@/app/components/Field'
import { Icon } from '@/app/components/Icon'
import { NumberInput } from '@/app/components/NumberInput'
import { euro, percent } from '@/app/lib/format'
import { INVESTMENT_LABELS, PENSION_TYPE_LABELS } from '@/app/lib/labels'
import { ageNow, isCouple, nameOf } from '@/app/lib/planHelpers'
import { useAppStore, usePlan } from '@/app/state/store'
import styles from './editors.module.css'

const ADD_ORDER: PensionType[] = [
  'workplace',
  'personal',
  'autoEnrolment',
  'definedBenefit',
  'drawdown',
]

type Edit = (recipe: (pension: Pension) => void) => void

function DcOptions({
  pension,
  edit,
}: {
  pension: Extract<Pension, { annualCharge: number }>
  edit: Edit
}) {
  return (
    <details className={styles.disclosure}>
      <summary>More options</summary>
      <div className={styles.disclosureBody}>
        <FieldRow>
          <Field label="Yearly charge" hint="Management charge. Check your annual statement.">
            <NumberInput
              unit="percent"
              decimals={2}
              max={0.05}
              value={pension.annualCharge}
              onChange={(v) => edit((p) => 'annualCharge' in p && (p.annualCharge = v))}
            />
          </Field>
          <Field label="Invested in">
            <Select<InvestmentChoice>
              value={pension.investment}
              onChange={(v) => edit((p) => 'investment' in p && (p.investment = v))}
              options={(Object.keys(INVESTMENT_LABELS) as InvestmentChoice[]).map((value) => ({
                value,
                label:
                  value === 'default' && pension.type === 'autoEnrolment'
                    ? 'Default strategy (gets safer near 66)'
                    : INVESTMENT_LABELS[value],
              }))}
            />
          </Field>
        </FieldRow>
        {pension.type !== 'autoEnrolment' ? (
          <Field
            label="Start drawing at"
            hint="Leave blank to start when you stop working. Revenue rules set the earliest age."
          >
            <NumberInput
              unit="years"
              width="short"
              min={50}
              max={75}
              placeholder="When I retire"
              value={pension.drawFromAge}
              onChange={(v) => edit((p) => 'drawFromAge' in p && (p.drawFromAge = Math.round(v)))}
              onClear={() => edit((p) => 'drawFromAge' in p && (p.drawFromAge = null))}
            />
          </Field>
        ) : null}
        <Switch
          checked={pension.takeLumpSum}
          onChange={(on) => edit((p) => 'takeLumpSum' in p && (p.takeLumpSum = on))}
        >
          Take 25% as a lump sum when I start drawing it
        </Switch>
      </div>
    </details>
  )
}

function DefinedBenefitFields({
  pension,
  edit,
  couple,
}: {
  pension: DefinedBenefitPension
  edit: (recipe: (p: DefinedBenefitPension) => void) => void
  couple: boolean
}) {
  return (
    <>
      <Field label="How do you want to enter it?">
        <Choice<DbMethod>
          value={pension.method}
          onChange={(method) => edit((p) => (p.method = method))}
          options={[
            {
              value: 'statement',
              label: 'From my benefit statement',
              description: 'The pension and lump sum your scheme projects at normal pension age.',
            },
            {
              value: 'singleScheme',
              label: 'Single Public Service Scheme',
              description:
                'Public servants who joined from 2013. Builds up from your pay each year.',
            },
            {
              value: 'finalSalary',
              label: 'Final salary scheme',
              description: 'A fraction of your pay at retirement for each year of service.',
            },
          ]}
        />
      </Field>

      {pension.method === 'statement' ? (
        <FieldRow>
          <Field label="Pension at normal pension age" hint="Yearly, in today's money.">
            <NumberInput
              unit="euro"
              suffix="a year"
              value={pension.statementPension}
              onChange={(v) => edit((p) => (p.statementPension = v))}
            />
          </Field>
          <Field label="Lump sum">
            <NumberInput
              unit="euro"
              value={pension.statementLumpSum}
              onChange={(v) => edit((p) => (p.statementLumpSum = v))}
            />
          </Field>
        </FieldRow>
      ) : null}

      {pension.method === 'singleScheme' ? (
        <>
          <FieldRow>
            <Field
              label="Pension built up so far"
              hint="Yearly amount on your latest annual statement."
            >
              <NumberInput
                unit="euro"
                suffix="a year"
                value={pension.accruedPension}
                onChange={(v) => edit((p) => (p.accruedPension = v))}
              />
            </Field>
            <Field label="Lump sum built up so far">
              <NumberInput
                unit="euro"
                value={pension.accruedLumpSum}
                onChange={(v) => edit((p) => (p.accruedLumpSum = v))}
              />
            </Field>
          </FieldRow>
          <p className={styles.estimate}>
            Each year of work adds 0.58% of pay up to 3.74 times the State Pension, 1.25% above
            that, and a lump sum of 3.75% of pay. Built-up amounts rise with prices.
          </p>
        </>
      ) : null}

      {pension.method === 'finalSalary' ? (
        <>
          <FieldRow>
            <Field label="Years of service so far">
              <NumberInput
                unit="years"
                max={50}
                value={pension.serviceYears}
                onChange={(v) => edit((p) => (p.serviceYears = v))}
              />
            </Field>
            <Field label="Pension for each year">
              <Select<string>
                value={String(Math.round(1 / pension.pensionFraction))}
                onChange={(v) => edit((p) => (p.pensionFraction = 1 / Number(v)))}
                options={[
                  { value: '60', label: '1/60th of final pay' },
                  { value: '80', label: '1/80th of final pay' },
                ]}
              />
            </Field>
          </FieldRow>
          <Switch
            checked={pension.lumpSumFraction > 0}
            onChange={(on) => edit((p) => (p.lumpSumFraction = on ? 3 / 80 : 0))}
          >
            Separate lump sum of 3/80ths of pay a year (public service schemes)
          </Switch>
          <Switch
            checked={pension.coordinated}
            onChange={(on) => edit((p) => (p.coordinated = on))}
          >
            Integrated with the State Pension (public servants who joined from April 1995)
          </Switch>
        </>
      ) : null}

      {pension.method !== 'statement' ? (
        <Switch
          checked={pension.stillAccruing}
          onChange={(on) => edit((p) => (p.stillAccruing = on))}
        >
          I am still a member and building it up
        </Switch>
      ) : null}

      <FieldRow>
        <Field label="Normal pension age">
          <NumberInput
            unit="years"
            min={50}
            max={70}
            value={pension.normalPensionAge}
            onChange={(v) => edit((p) => (p.normalPensionAge = Math.round(v)))}
          />
        </Field>
        <Field
          label="Start it at"
          hint="Leave blank for normal pension age, or when you retire if later."
        >
          <NumberInput
            unit="years"
            min={50}
            max={75}
            placeholder="Normal age"
            value={pension.startAge}
            onChange={(v) => edit((p) => (p.startAge = Math.round(v)))}
            onClear={() => edit((p) => (p.startAge = null))}
          />
        </Field>
      </FieldRow>

      <details className={styles.disclosure}>
        <summary>More options</summary>
        <div className={styles.disclosureBody}>
          <Field
            label="Reduction for each year taken early"
            hint="Check your scheme rules. Public service schemes use actuarial tables."
          >
            <NumberInput
              unit="percent"
              width="short"
              max={0.2}
              value={pension.earlyReductionPerYear}
              onChange={(v) => edit((p) => (p.earlyReductionPerYear = v))}
            />
          </Field>
          <Field label="Yearly increases">
            <Choice<DefinedBenefitPension['indexation']>
              value={pension.indexation}
              onChange={(v) => edit((p) => (p.indexation = v))}
              options={[
                { value: 'cpi', label: 'With prices' },
                { value: 'fixed', label: 'Fixed rate' },
                { value: 'none', label: 'None' },
              ]}
            />
          </Field>
          {pension.indexation === 'fixed' ? (
            <Field label="Fixed increase">
              <NumberInput
                unit="percent"
                width="short"
                max={0.1}
                value={pension.fixedIndexation}
                onChange={(v) => edit((p) => (p.fixedIndexation = v))}
              />
            </Field>
          ) : null}
          {couple ? (
            <Field label="Paid to your partner if you die first">
              <NumberInput
                unit="percent"
                width="short"
                max={1}
                value={pension.spouseShare}
                onChange={(v) => edit((p) => (p.spouseShare = v))}
              />
            </Field>
          ) : null}
        </div>
      </details>
    </>
  )
}

function PensionItem({ pension, owner }: { pension: Pension; owner: Person }) {
  const plan = usePlan()
  const update = useAppStore((s) => s.updatePlan)
  const edit: Edit = (recipe) =>
    update((p) => {
      const target = p.pensions.find((x) => x.id === pension.id)
      if (target) recipe(target)
    })
  const remove = () =>
    update((p) => {
      p.pensions = p.pensions.filter((x) => x.id !== pension.id)
      p.events = p.events.filter((e) => e.pensionId !== pension.id)
    })

  return (
    <div className={styles.item}>
      <div className={styles.itemHeader}>
        <span className={styles.itemType}>{PENSION_TYPE_LABELS[pension.type]}</span>
        <Button variant="danger" size="sm" onClick={remove} aria-label={`Remove ${pension.name}`}>
          <Icon name="trash" size={16} /> Remove
        </Button>
      </div>
      <Field label="Name">
        <TextInput value={pension.name} onChange={(name) => edit((p) => (p.name = name))} />
      </Field>

      {pension.type === 'personal' ? (
        <>
          <Field label="Type">
            <Choice
              value={pension.product}
              onChange={(product) => edit((p) => p.type === 'personal' && (p.product = product))}
              options={[
                { value: 'prsa', label: 'PRSA' },
                { value: 'rac', label: 'Personal pension' },
              ]}
            />
          </Field>
          <FieldRow>
            <Field label="Value now">
              <NumberInput
                unit="euro"
                value={pension.value}
                onChange={(v) => edit((p) => p.type === 'personal' && (p.value = v))}
              />
            </Field>
            <Field label="You pay in" hint="Before tax relief. Rises with your pay.">
              <NumberInput
                unit="euro"
                suffix="a month"
                value={pension.monthlyContribution}
                onChange={(v) => edit((p) => p.type === 'personal' && (p.monthlyContribution = v))}
              />
            </Field>
            {pension.product === 'prsa' ? (
              <Field label="Employer pays in">
                <NumberInput
                  unit="euro"
                  suffix="a month"
                  value={pension.employerMonthly}
                  onChange={(v) => edit((p) => p.type === 'personal' && (p.employerMonthly = v))}
                />
              </Field>
            ) : null}
          </FieldRow>
          <DcOptions pension={pension} edit={edit} />
        </>
      ) : null}

      {pension.type === 'workplace' ? (
        <>
          <FieldRow>
            <Field label="Value now">
              <NumberInput
                unit="euro"
                value={pension.value}
                onChange={(v) => edit((p) => p.type === 'workplace' && (p.value = v))}
              />
            </Field>
            <Field label="You pay in" hint="Share of your pay.">
              <NumberInput
                unit="percent"
                max={0.5}
                value={pension.employeeShare}
                onChange={(v) => edit((p) => p.type === 'workplace' && (p.employeeShare = v))}
              />
            </Field>
            <Field label="Employer pays in">
              <NumberInput
                unit="percent"
                max={1}
                value={pension.employerShare}
                onChange={(v) => edit((p) => p.type === 'workplace' && (p.employerShare = v))}
              />
            </Field>
          </FieldRow>
          <Field
            label={
              <>
                <Term explain="Additional voluntary contributions: extra payments into a work pension, with tax relief.">
                  AVCs
                </Term>{' '}
                you pay
              </>
            }
          >
            <NumberInput
              unit="euro"
              suffix="a month"
              width="short"
              value={pension.avcMonthly}
              onChange={(v) => edit((p) => p.type === 'workplace' && (p.avcMonthly = v))}
            />
          </Field>
          <DcOptions pension={pension} edit={edit} />
        </>
      ) : null}

      {pension.type === 'autoEnrolment' ? (
        <>
          <Field label="Value now">
            <NumberInput
              unit="euro"
              width="short"
              value={pension.value}
              onChange={(v) => edit((p) => p.type === 'autoEnrolment' && (p.value = v))}
            />
          </Field>
          <Switch
            checked={pension.contributing}
            onChange={(on) => edit((p) => p.type === 'autoEnrolment' && (p.contributing = on))}
          >
            Still paying in
          </Switch>
          <p className={styles.estimate}>
            You, your employer and the State pay in a share of your pay up to €80,000: 1.5%, 1.5%
            and 0.5% until 2028, rising every three years to 6%, 6% and 2% from 2035. There is no
            tax relief; the State top-up replaces it.
          </p>
          <Field label="At 66">
            <Choice
              value={pension.payout}
              onChange={(payout) => edit((p) => p.type === 'autoEnrolment' && (p.payout = payout))}
              options={[
                {
                  value: 'drawdown',
                  label: 'Draw it down',
                  description:
                    'Move it into an ARF. The Act allows regulations for this; they have not been made yet.',
                },
                {
                  value: 'lumpSum',
                  label: 'Take it all as cash',
                  description:
                    'What the law provides today: 25% tax-free, the rest taxed as income that year.',
                },
              ]}
            />
          </Field>
          <DcOptions pension={pension} edit={edit} />
        </>
      ) : null}

      {pension.type === 'definedBenefit' ? (
        <DefinedBenefitFields
          pension={pension}
          couple={isCouple(plan)}
          edit={(recipe) => edit((p) => p.type === 'definedBenefit' && recipe(p))}
        />
      ) : null}

      {pension.type === 'drawdown' ? (
        <>
          <Field label="Value now">
            <NumberInput
              unit="euro"
              width="short"
              value={pension.value}
              onChange={(v) => edit((p) => p.type === 'drawdown' && (p.value = v))}
            />
          </Field>
          <p className={styles.estimate}>
            From the year after {nameOf(owner) === 'You' ? 'you turn' : `${nameOf(owner)} turns`}{' '}
            60, Revenue taxes an{' '}
            <Term explain="Approved Retirement Fund: where a pension pot goes after you take your lump sum. You draw income from it and the rest stays invested.">
              ARF
            </Term>{' '}
            as if at least 4% is withdrawn each year, rising to 5% from 71.
          </p>
        </>
      ) : null}
    </div>
  )
}

function ReliefHint({ person }: { person: Person }) {
  const plan = usePlan()
  if (person.work.kind === 'notWorking' || person.work.salary <= 0) return null
  const age = ageNow(plan, person)
  const rules = ireland.rulesForYear(plan.startYear, indexationOf(plan))
  const limit = ireland.contributionReliefLimit(rules, age, person.work.salary)
  const share = limit / Math.min(person.work.salary, rules.pensions.reliefEarningsCap)
  return (
    <p className={styles.estimate}>
      At {age}, {nameOf(person) === 'You' ? 'you' : nameOf(person)} can get tax relief on pension
      payments of up to <strong>{euro(limit)} a year</strong> ({percent(share)} of pay, on pay up to
      €115,000).
    </p>
  )
}

export function PensionsEditor() {
  const plan = usePlan()
  const update = useAppStore((s) => s.updatePlan)

  const add = (type: PensionType, owner: Person['id']) =>
    update((p) => {
      const pension = newPension(type, owner)
      p.pensions.push(pension)
    })

  return (
    <div className={styles.section}>
      <Notice>
        <p>
          Add each pension separately. The value is on your latest annual statement. A{' '}
          <Term explain="Personal Retirement Savings Account: a personal pension you or your employer pay into.">
            PRSA
          </Term>{' '}
          and a personal pension are both pensions you pay into yourself.
        </p>
      </Notice>
      {plan.household.people.map((person) => {
        const pensions = plan.pensions.filter((p) => p.owner === person.id)
        return (
          <div key={person.id} className={styles.person}>
            <h3 className={styles.personTitle}>
              {nameOf(person) === 'You' ? 'Your pensions' : `${nameOf(person)}'s pensions`}
            </h3>
            <ReliefHint person={person} />
            <div className={styles.list}>
              {pensions.length === 0 ? (
                <p className={styles.empty}>
                  No pensions added yet. Add one below, or skip this step if there are none.
                </p>
              ) : (
                pensions.map((pension) => (
                  <PensionItem key={pension.id} pension={pension} owner={person} />
                ))
              )}
            </div>
            <div className={styles.addRow}>
              {ADD_ORDER.map((type) => (
                <Button key={type} size="sm" onClick={() => add(type, person.id)}>
                  <Icon name="plus" size={16} /> {PENSION_TYPE_LABELS[type]}
                </Button>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
