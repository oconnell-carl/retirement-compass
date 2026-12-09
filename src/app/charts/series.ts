import type { IncomeSources } from '@/engine/projection'

export const SOURCES: Array<{ key: keyof IncomeSources; label: string; color: string }> = [
  { key: 'statePension', label: 'State Pension', color: 'var(--series-state-pension)' },
  { key: 'earnings', label: 'Earnings', color: 'var(--series-earnings)' },
  { key: 'dbPension', label: 'Defined benefit pension', color: 'var(--series-db)' },
  { key: 'drawdown', label: 'Pension drawdown', color: 'var(--series-drawdown)' },
  { key: 'savings', label: 'Savings', color: 'var(--series-savings)' },
]

export const SCENARIO_COLORS = [
  'var(--series-state-pension)',
  'var(--series-earnings)',
  'var(--series-db)',
] as const
