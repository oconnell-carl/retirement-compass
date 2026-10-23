import { useEffect, useMemo, useRef, useState } from 'react'
import type { SimulationSummary } from '@/engine/montecarlo'
import { project, type Projection } from '@/engine/projection'
import type { Plan } from '@/engine/types'
import { ireland } from '@/jurisdictions/ie'
import {
  runSimulation,
  runSolvers,
  type AnalysisMessage,
  type AnalysisRequest,
  type SolverResults,
} from './analysis'

type Listener = (message: AnalysisMessage) => void

let worker: Worker | null = null
const listeners = new Set<Listener>()
let nextId = 1

function send(plan: Plan): number {
  const id = nextId++
  if (typeof Worker === 'undefined') {
    // No workers (tests, very old browsers): compute on the main thread after a tick.
    setTimeout(() => {
      const solvers: AnalysisMessage = { id, kind: 'solvers', solvers: runSolvers(plan) }
      listeners.forEach((l) => l(solvers))
      const simulation: AnalysisMessage = {
        id,
        kind: 'simulation',
        simulation: runSimulation(plan),
      }
      listeners.forEach((l) => l(simulation))
    }, 0)
    return id
  }
  if (!worker) {
    worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' })
    worker.addEventListener('message', (event: MessageEvent<AnalysisMessage>) =>
      listeners.forEach((l) => l(event.data)),
    )
  }
  worker.postMessage({ id, plan } satisfies AnalysisRequest)
  return id
}

export interface PlanAnalysis {
  projection: Projection
  simulation: SimulationSummary | null
  solvers: SolverResults | null
  /** True while results for the latest plan are still being worked out. */
  pending: boolean
}

interface Results {
  simulation: SimulationSummary | null
  simulationFor: Plan | null
  solvers: SolverResults | null
  solversFor: Plan | null
}

const EMPTY: Results = { simulation: null, simulationFor: null, solvers: null, solversFor: null }

/**
 * The steady projection is computed immediately. The simulation and solvers run in a worker,
 * a moment after the plan stops changing; until they arrive the previous results stay up.
 */
export function usePlanAnalysis(
  plan: Plan,
  { delay = 250, enabled = true }: { delay?: number; enabled?: boolean } = {},
): PlanAnalysis {
  const projection = useMemo(() => project(plan, ireland), [plan])
  const [results, setResults] = useState<Results>(EMPTY)
  const latest = useRef<{ id: number; plan: Plan } | null>(null)

  useEffect(() => {
    const listener: Listener = (message) => {
      const request = latest.current
      if (!request || message.id !== request.id) return
      setResults((prev) =>
        message.kind === 'solvers'
          ? { ...prev, solvers: message.solvers, solversFor: request.plan }
          : { ...prev, simulation: message.simulation, simulationFor: request.plan },
      )
    }
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    const timer = setTimeout(() => {
      latest.current = { id: send(plan), plan }
    }, delay)
    return () => clearTimeout(timer)
  }, [plan, delay, enabled])

  return {
    projection,
    simulation: results.simulation,
    solvers: results.solvers,
    pending: enabled && results.simulationFor !== plan,
  }
}
