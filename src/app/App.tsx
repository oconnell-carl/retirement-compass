import { Route, Switch } from 'wouter'
import { Layout } from './Layout'
import { ComparePage } from './pages/ComparePage'
import { HomePage } from './pages/HomePage'
import { HowItWorksPage } from './pages/HowItWorksPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PrintPage } from './pages/PrintPage'
import { WizardPage } from './pages/WizardPage'
import { PlanPage } from './plan/PlanPage'

export function App() {
  return (
    <Layout>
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
    </Layout>
  )
}
