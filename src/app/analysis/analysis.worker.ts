import { runSimulation, runSolvers, type AnalysisMessage, type AnalysisRequest } from './analysis'

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.addEventListener('message', (event: MessageEvent<AnalysisRequest>) => {
  const { id, plan } = event.data
  const solvers: AnalysisMessage = { id, kind: 'solvers', solvers: runSolvers(plan) }
  scope.postMessage(solvers)
  const simulation: AnalysisMessage = { id, kind: 'simulation', simulation: runSimulation(plan) }
  scope.postMessage(simulation)
})
