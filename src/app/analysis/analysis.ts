import { simulate, type SimulationSummary } from '@/engine/montecarlo'
import { extraSavingNeeded, retirementAgeChange, sustainableSpending } from '@/engine/solvers'
import type { Plan } from '@/engine/types'
import { ireland } from '@/jurisdictions/ie'

export interface SolverResults {
  /** Highest yearly spending the plan can fund, today's money. */
  sustainableSpending: number
  /** Years to move retirement (negative is earlier), or null if no change up to 15 years works. */
  retirementAgeChange: number | null
  /** Extra monthly pension saving needed, or null if no amount is enough. */
  extraSavingNeeded: number | null
}

export interface AnalysisRequest {
  id: number
  plan: Plan
}

export type AnalysisMessage =
  | { id: number; kind: 'solvers'; solvers: SolverResults }
  | { id: number; kind: 'simulation'; simulation: SimulationSummary }

export function runSolvers(plan: Plan): SolverResults {
  return {
    sustainableSpending: sustainableSpending(plan, ireland),
    retirementAgeChange: retirementAgeChange(plan, ireland),
    extraSavingNeeded: extraSavingNeeded(plan, ireland),
  }
}

export function runSimulation(plan: Plan): SimulationSummary {
  return simulate(plan, ireland)
}
