import type { IncomeSources } from '@/engine/projection'

/**
 * Income sources in stacking order, bottom to top. Colours are the validated series tokens;
 * keep this order, since the colour-blind checks were run on these neighbours.
 */
export const SOURCES: Array<{ key: keyof IncomeSources; label: string; color: string }> = [
  { key: 'statePension', label: 'State Pension', color: 'var(--series-state-pension)' },
  { key: 'earnings', label: 'Earnings', color: 'var(--series-earnings)' },
  { key: 'dbPension', label: 'Defined benefit pension', color: 'var(--series-db)' },
  { key: 'drawdown', label: 'Pension drawdown', color: 'var(--series-drawdown)' },
  { key: 'savings', label: 'Savings', color: 'var(--series-savings)' },
]

/** Fixed order from the validated palette; a scenario keeps its colour by position. */
export const SCENARIO_COLORS = [
  'var(--series-state-pension)',
  'var(--series-earnings)',
  'var(--series-db)',
] as const
