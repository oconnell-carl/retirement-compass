import type { RiskProfileId } from '@/engine/types'
import { DEFAULT_RISK_PROFILES } from '@/engine/returns'
import { Button } from '@/app/components/Button'
import { Notice, Select, Switch } from '@/app/components/Controls'
import { Field, FieldRow } from '@/app/components/Field'
import { NumberInput } from '@/app/components/NumberInput'
import { percent } from '@/app/lib/format'
import { useAppStore, usePlan } from '@/app/state/store'
import { INVESTMENT_LABELS } from '@/app/lib/labels'
import styles from './editors.module.css'

const PROFILES: RiskProfileId[] = ['cash', 'cautious', 'balanced', 'growth', 'adventurous']

export function AssumptionsEditor() {
  const plan = usePlan()
  const update = useAppStore((s) => s.updatePlan)
  const a = plan.assumptions
  const profileOptions = PROFILES.map((value) => ({ value, label: INVESTMENT_LABELS[value] }))
  const describe = (id: RiskProfileId) =>
    `Typical return ${percent(a.riskProfiles[id].return, 1)} a year before charges. In about two years out of three it lands within ${percent(a.riskProfiles[id].volatility)} of that.`

  return (
    <div className={styles.section}>
      <Notice>
        <p>
          These are sensible starting points. You can leave them as they are and come back later.
        </p>
      </Notice>

      <FieldRow>
        <Field label="Investments before retirement" hint={describe(a.investment.beforeRetirement)}>
          <Select<RiskProfileId>
            value={a.investment.beforeRetirement}
            onChange={(v) => update((p) => (p.assumptions.investment.beforeRetirement = v))}
            options={profileOptions}
          />
        </Field>
        <Field label="Investments in retirement" hint={describe(a.investment.inRetirement)}>
          <Select<RiskProfileId>
            value={a.investment.inRetirement}
            onChange={(v) => update((p) => (p.assumptions.investment.inRetirement = v))}
            options={profileOptions}
          />
        </Field>
      </FieldRow>
      <Field
        label="Move to the retirement mix over"
        hint="Most pension funds reduce risk gradually in the years before you retire."
      >
        <NumberInput
          unit="years"
          width="short"
          max={30}
          value={a.investment.glideYears}
          onChange={(v) => update((p) => (p.assumptions.investment.glideYears = Math.round(v)))}
        />
      </Field>

      <FieldRow>
        <Field label="Inflation" hint="The ECB aims for 2% a year.">
          <NumberInput
            unit="percent"
            min={-0.02}
            max={0.15}
            value={a.inflation}
            onChange={(v) => update((p) => (p.assumptions.inflation = v))}
          />
        </Field>
        <Field label="Charge on ARFs" hint="Yearly charge once you are drawing your pension.">
          <NumberInput
            unit="percent"
            decimals={2}
            max={0.05}
            value={a.drawdownCharge}
            onChange={(v) => update((p) => (p.assumptions.drawdownCharge = v))}
          />
        </Field>
      </FieldRow>

      <details className={styles.disclosure}>
        <summary>Tax, State Pension and simulation settings</summary>
        <div className={styles.disclosureBody}>
          <Switch
            checked={a.indexTaxBands}
            onChange={(on) => update((p) => (p.assumptions.indexTaxBands = on))}
          >
            Tax bands and credits rise with inflation after Budget 2027
          </Switch>
          <FieldRow>
            <Field
              label="State Pension rises above inflation by"
              hint="Recent Budgets have mostly kept pace with prices."
            >
              <NumberInput
                unit="percent"
                min={-0.02}
                max={0.05}
                value={a.statePensionRealGrowth}
                onChange={(v) => update((p) => (p.assumptions.statePensionRealGrowth = v))}
              />
            </Field>
            <Field
              label="Average pay rises above inflation by"
              hint="Used for the Standard Fund Threshold from 2030."
            >
              <NumberInput
                unit="percent"
                min={-0.02}
                max={0.05}
                value={a.earningsGrowth}
                onChange={(v) => update((p) => (p.assumptions.earningsGrowth = v))}
              />
            </Field>
          </FieldRow>
          <Field label="Market scenarios to simulate" hint="More is steadier but slower.">
            <Select<string>
              value={String(a.simulations)}
              onChange={(v) => update((p) => (p.assumptions.simulations = Number(v)))}
              options={['500', '1000', '2000', '5000'].map((v) => ({
                value: v,
                label: Number(v).toLocaleString('en-IE'),
              }))}
            />
          </Field>
        </div>
      </details>

      <details className={styles.disclosure}>
        <summary>Returns for each investment mix</summary>
        <div className={styles.disclosureBody}>
          <p className={styles.estimate}>
            Typical yearly returns before charges and inflation, and how much they swing. Long-run
            averages for diversified funds; no one knows future returns.
          </p>
          {PROFILES.map((id) => (
            <FieldRow key={id}>
              <Field label={`${INVESTMENT_LABELS[id]}: return`}>
                <NumberInput
                  unit="percent"
                  min={-0.05}
                  max={0.15}
                  value={a.riskProfiles[id].return}
                  onChange={(v) => update((p) => (p.assumptions.riskProfiles[id].return = v))}
                />
              </Field>
              <Field label="Swing">
                <NumberInput
                  unit="percent"
                  max={0.4}
                  value={a.riskProfiles[id].volatility}
                  onChange={(v) => update((p) => (p.assumptions.riskProfiles[id].volatility = v))}
                />
              </Field>
            </FieldRow>
          ))}
          <Button
            size="sm"
            className={styles.inlineButton}
            onClick={() =>
              update((p) => (p.assumptions.riskProfiles = structuredClone(DEFAULT_RISK_PROFILES)))
            }
          >
            Reset returns
          </Button>
        </div>
      </details>
    </div>
  )
}
