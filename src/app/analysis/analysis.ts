import { simulate, type SimulationSummary } from '@/engine/montecarlo'
import { extraSavingNeeded, retirementAgeChange, sustainableSpending } from '@/engine/solvers'
import type { Plan } from '@/engine/types'
import { ireland } from '@/jurisdictions/ie'

export interface SolverResults {
  sustainableSpending: number
  retirementAgeChange: number | null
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
