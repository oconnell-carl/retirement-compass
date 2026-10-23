/**
 * Goal seeking on the steady (typical returns) projection: the most you could spend, the
 * earliest you could retire, and the extra saving needed to make the plan work.
 */

import type { Jurisdiction } from './jurisdiction'
import { project, rulesByYear } from './projection'
import type { PersonalPension, Plan } from './types'

function succeeds<R>(plan: Plan, j: Jurisdiction<R>, rules?: R[]): boolean {
  return project(plan, j, { detail: false, rules }).summary.success
}

/** Highest yearly retirement spending (today's money) the plan can fund to the end. */
export function sustainableSpending<R>(plan: Plan, j: Jurisdiction<R>): number {
  const rules = rulesByYear(plan, j)
  const withSpending = (annual: number): Plan => ({
    ...plan,
    spending: { ...plan.spending, annual },
  })
  let lo = 0
  let hi = Math.max(10_000, plan.spending.annual)
  while (succeeds(withSpending(hi), j, rules) && hi < 10_000_000) hi *= 2
  if (!succeeds(withSpending(lo), j, rules)) return 0
  while (hi - lo > 50) {
    const mid = (lo + hi) / 2
    if (succeeds(withSpending(mid), j, rules)) lo = mid
    else hi = mid
  }
  return Math.floor(lo / 50) * 50
}

/** Move every earner's retirement age by the same number of years. */
export function shiftRetirement(plan: Plan, years: number): Plan {
  return {
    ...plan,
    household: {
      ...plan.household,
      people: plan.household.people.map((p) =>
        p.work.kind === 'notWorking' ? p : { ...p, retirementAge: p.retirementAge + years },
      ),
    },
  }
}

/**
 * Smallest change in retirement age (negative means earlier) that keeps spending funded, or
 * null if retiring up to 15 years later still falls short. Rules do not depend on retirement
 * age, so they are built once.
 */
export function retirementAgeChange<R>(plan: Plan, j: Jurisdiction<R>): number | null {
  const rules = rulesByYear(plan, j)
  const earners = plan.household.people.filter((p) => p.work.kind !== 'notWorking')
  if (earners.length === 0) return null
  const currentAge = (p: (typeof earners)[number]) => plan.startYear - p.birthYear
  const maxEarlier = Math.min(...earners.map((p) => p.retirementAge - Math.max(currentAge(p), 50)))

  if (succeeds(plan, j, rules)) {
    let change = 0
    while (-change < maxEarlier && succeeds(shiftRetirement(plan, change - 1), j, rules)) change--
    return change
  }
  const maxLater = Math.min(...earners.map((p) => Math.min(75, p.planToAge - 1) - p.retirementAge))
  for (let change = 1; change <= Math.min(15, maxLater); change++) {
    if (succeeds(shiftRetirement(plan, change), j, rules)) return change
  }
  return null
}

/** Add a monthly amount to a new PRSA for the first earner. */
export function withExtraSaving(plan: Plan, monthly: number): Plan {
  const owner = plan.household.people.find((p) => p.work.kind !== 'notWorking')
  if (!owner || monthly <= 0) return plan
  const extra: PersonalPension = {
    id: '__extra-saving',
    owner: owner.id,
    name: 'Extra saving',
    type: 'personal',
    product: 'prsa',
    value: 0,
    monthlyContribution: monthly,
    employerMonthly: 0,
    annualCharge: 0.01,
    investment: 'default',
    takeLumpSum: true,
    drawFromAge: null,
  }
  return { ...plan, pensions: [...plan.pensions, extra] }
}

/**
 * Extra monthly pension contribution (today's money, rising with pay) that makes the plan
 * work, 0 if it already does, or null if no amount up to €10,000 a month is enough.
 */
export function extraSavingNeeded<R>(plan: Plan, j: Jurisdiction<R>): number | null {
  const rules = rulesByYear(plan, j)
  if (succeeds(plan, j, rules)) return 0
  const owner = plan.household.people.find((p) => p.work.kind !== 'notWorking')
  if (!owner || plan.startYear - owner.birthYear >= owner.retirementAge) return null
  let hi = 10_000
  if (!succeeds(withExtraSaving(plan, hi), j, rules)) return null
  let lo = 0
  while (hi - lo > 10) {
    const mid = (lo + hi) / 2
    if (succeeds(withExtraSaving(plan, mid), j, rules)) hi = mid
    else lo = mid
  }
  return Math.ceil(hi / 10) * 10
}
