/**
 * Monte Carlo simulation: the same projection run many times with random market returns.
 * Inflation, tax and State Pension follow the plan's assumptions in every run.
 */

import type { Jurisdiction } from './jurisdiction'
import { project, projectionYears, rulesByYear } from './projection'
import { mulberry32, normalGenerator } from './random'
import type { Plan } from './types'

export interface WealthBand {
  year: number
  p10: number
  p25: number
  p50: number
  p75: number
  p90: number
}

export interface SimulationSummary {
  runs: number
  /** Share of runs where spending is met every year to the end of the plan. */
  successRate: number
  /** Pots and savings at the end of each year, today's money. */
  bands: WealthBand[]
  /** Year spending first falls short, at the 10th and 50th percentile of failing runs. */
  shortfallYear: { p10: number; p50: number } | null
  medianEndWealth: number
}

function percentile(sorted: Float64Array, p: number): number {
  if (sorted.length === 0) return 0
  const idx = (sorted.length - 1) * p
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  const a = sorted[lo] ?? 0
  const b = sorted[hi] ?? 0
  return a + (b - a) * (idx - lo)
}

export function simulate<R>(
  plan: Plan,
  j: Jurisdiction<R>,
  options: { runs?: number; seed?: number } = {},
): SimulationSummary {
  const runs = Math.max(1, options.runs ?? plan.assumptions.simulations)
  const n = projectionYears(plan)
  const rules = rulesByYear(plan, j)
  const normal = normalGenerator(mulberry32(options.seed ?? 20_261_023))

  const wealth = Array.from({ length: n }, () => new Float64Array(runs))
  const failures: number[] = []
  let successes = 0
  const shocks = new Float64Array(n)

  for (let run = 0; run < runs; run++) {
    for (let y = 0; y < n; y++) shocks[y] = normal()
    const result = project(plan, j, { shocks, detail: false, rules })
    if (result.summary.success) successes++
    else if (result.summary.firstShortfallYear !== null)
      failures.push(result.summary.firstShortfallYear)
    for (let y = 0; y < n; y++) wealth[y]![run] = result.wealthReal[y] ?? 0
  }

  const bands: WealthBand[] = wealth.map((column, y) => {
    column.sort()
    return {
      year: plan.startYear + y,
      p10: percentile(column, 0.1),
      p25: percentile(column, 0.25),
      p50: percentile(column, 0.5),
      p75: percentile(column, 0.75),
      p90: percentile(column, 0.9),
    }
  })

  failures.sort((x, y) => x - y)
  const failing = Float64Array.from(failures)
  return {
    runs,
    successRate: successes / runs,
    bands,
    shortfallYear: failures.length
      ? { p10: Math.round(percentile(failing, 0.1)), p50: Math.round(percentile(failing, 0.5)) }
      : null,
    medianEndWealth: bands.at(-1)?.p50 ?? 0,
  }
}
