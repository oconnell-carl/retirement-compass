import { emptyPlan, newPension, newPerson } from '@/engine/factories'
import type { Plan } from '@/engine/types'

/** A fictional couple for "Try an example". */
export function examplePlan(startYear: number): Plan {
  const plan = emptyPlan(startYear)
  plan.household.married = true
  plan.household.people = [
    newPerson('p1', startYear, {
      name: 'Aoife',
      birthYear: startYear - 41,
      sex: 'female',
      retirementAge: 63,
      planToAge: 95,
      work: { kind: 'employee', salary: 62_000, realGrowth: 0.01 },
      statePension: { entitlement: 'own', paidYears: 19, creditedYears: 2, claimAge: 66 },
    }),
    newPerson('p2', startYear, {
      name: 'Ciarán',
      birthYear: startYear - 43,
      sex: 'male',
      retirementAge: 65,
      planToAge: 92,
      work: { kind: 'selfEmployed', salary: 48_000, realGrowth: 0.005 },
      statePension: { entitlement: 'own', paidYears: 21, creditedYears: 0, claimAge: 66 },
    }),
  ]

  const work = newPension('workplace', 'p1', 'example-work')
  if (work.type === 'workplace') {
    work.name = 'Pension through work'
    work.value = 78_000
    work.employeeShare = 0.05
    work.employerShare = 0.06
  }
  const prsa = newPension('personal', 'p2', 'example-prsa')
  if (prsa.type === 'personal') {
    prsa.name = 'PRSA'
    prsa.value = 35_000
    prsa.monthlyContribution = 300
  }
  plan.pensions = [work, prsa]
  plan.savings = { value: 25_000, monthly: 200, investment: 'cash', taxOnGrowth: 0.33 }
  plan.spending = { annual: 48_000, laterLife: { fromAge: 78, change: -0.1 }, survivorShare: 0.7 }
  return plan
}
