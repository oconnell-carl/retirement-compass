import { useState } from 'react'
import type { Projection, YearRow } from '@/engine/projection'
import type { Plan } from '@/engine/types'
import { Button } from '@/app/components/Button'
import { Choice } from '@/app/components/Controls'
import { Icon } from '@/app/components/Icon'
import { euro } from '@/app/lib/format'
import { nameOf } from '@/app/lib/planHelpers'
import styles from './plan.module.css'

type Basis = 'today' | 'future'

interface Column {
  label: string
  value: (row: YearRow) => number
}

const COLUMNS: Column[] = [
  { label: 'Earnings', value: (r) => r.gross.earnings },
  { label: 'State Pension', value: (r) => r.gross.statePension },
  { label: 'DB pensions', value: (r) => r.gross.dbPension },
  { label: 'From pensions', value: (r) => r.gross.drawdown },
  { label: 'From savings', value: (r) => r.gross.savings },
  { label: 'Tax', value: (r) => r.tax + r.lumpSumTax + r.chargeableExcessTax },
  { label: 'Spending target', value: (r) => r.spendingTarget },
  { label: 'Not covered', value: (r) => r.shortfall },
  { label: 'Pensions', value: (r) => r.balances.pensions + r.balances.drawdown },
  { label: 'Savings', value: (r) => r.balances.savings },
]

const ages = (row: YearRow) =>
  row.people
    .filter((p) => p.alive)
    .map((p) => String(p.age))
    .join(', ')

export function YearTable({ plan, projection }: { plan: Plan; projection: Projection }) {
  const [basis, setBasis] = useState<Basis>('today')
  const people = plan.household.people
  const scale = (row: YearRow, v: number) => (basis === 'today' ? v / row.deflator : v)

  const downloadCsv = () => {
    const header = [
      'Year',
      `Ages (${people.map(nameOf).join(', ')})`,
      ...COLUMNS.map((c) => c.label),
    ]
    const lines = projection.years.map((row) =>
      [
        row.year,
        `"${ages(row)}"`,
        ...COLUMNS.map((c) => Math.round(scale(row, c.value(row)))),
      ].join(','),
    )
    const csv = [header.join(','), ...lines].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `retirement-plan-${basis === 'today' ? 'todays-money' : 'future-euros'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className={styles.section} aria-labelledby="years">
      <details>
        <summary className={styles.yearsSummary}>
          <h2 id="years" className={styles.yearsTitle}>
            Year by year
          </h2>
        </summary>
        <div className={[styles.section, styles.yearsBody].join(' ')}>
          <div className={styles.tableTools}>
            <Choice<Basis>
              label="Show amounts in"
              value={basis}
              onChange={setBasis}
              options={[
                { value: 'today', label: "Today's money" },
                { value: 'future', label: 'Future euros' },
              ]}
            />
            <Button size="sm" onClick={downloadCsv}>
              <Icon name="download" size={16} /> Download CSV
            </Button>
          </div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className="visually-hidden">
                Year-by-year projection with steady returns,{' '}
                {basis === 'today' ? "in today's money" : 'in future euros'}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Age{people.length > 1 ? 's' : ''}</th>
                  {COLUMNS.map((c) => (
                    <th key={c.label} scope="col">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {projection.years.map((row) => (
                  <tr key={row.year} className={row.shortfall > 0 ? styles.rowShort : undefined}>
                    <td>{row.year}</td>
                    <td>{ages(row)}</td>
                    {COLUMNS.map((c) => (
                      <td key={c.label}>{euro(scale(row, c.value(row)))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </section>
  )
}
