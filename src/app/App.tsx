import { lazy, Suspense } from 'react'
import { Route, Switch } from 'wouter'
import { Layout } from './Layout'
import { HomePage } from './pages/HomePage'

// The home page loads straight away; everything else loads when first visited.
const WizardPage = lazy(() => import('./pages/WizardPage').then((m) => ({ default: m.WizardPage })))
const PlanPage = lazy(() => import('./plan/PlanPage').then((m) => ({ default: m.PlanPage })))
const ComparePage = lazy(() =>
  import('./pages/ComparePage').then((m) => ({ default: m.ComparePage })),
)
const PrintPage = lazy(() => import('./pages/PrintPage').then((m) => ({ default: m.PrintPage })))
const HowItWorksPage = lazy(() =>
  import('./pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage })),
)
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)

export function App() {
  return (
    <Layout>
      <Suspense fallback={null}>
        <Switch>
          <Route path="/" component={HomePage} />
          <Route path="/start" component={WizardPage} />
          <Route path="/start/:step" component={WizardPage} />
          <Route path="/plan" component={PlanPage} />
          <Route path="/compare" component={ComparePage} />
          <Route path="/print" component={PrintPage} />
          <Route path="/how-it-works" component={HowItWorksPage} />
          <Route component={NotFoundPage} />
        </Switch>
      </Suspense>
    </Layout>
  )
}
