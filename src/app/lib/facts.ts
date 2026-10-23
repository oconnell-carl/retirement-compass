/** The handful of facts the plan page leads with, derived from a projection. */

import type { Projection } from '@/engine/projection'
import type { Person, Plan } from '@/engine/types'
import { survivalProbability } from '@/jurisdictions/ie/lifeExpectancy'
import { dbStartAge } from '@/engine/projection'

export interface PlanFacts {
  success: boolean
  endYear: number
  /** The person whose plan-to age ends the plan. */
  endPerson: Person
  shortfall: { year: number; person: Person; age: number; yearsEarly: number } | null
  endWealthReal: number
  retirementYear: number | null
  wealthAtRetirementReal: number
  /** Share of spending covered by State Pension and DB pensions once they have all started. */
  guaranteed: { share: number; year: number; person: Person } | null
  /** Chance that at least one person is alive at their plan-to age. */
  survival: number
}

const endOf = (p: Person) => p.birthYear + p.planToAge

export function planFacts(plan: Plan, projection: Projection): PlanFacts {
  const people = plan.household.people
  const endPerson = people.reduce((a, b) => (endOf(b) > endOf(a) ? b : a))
  const endYear = endOf(endPerson)
  const aliveIn = (year: number) => people.filter((p) => year <= endOf(p))

  const s = projection.summary
  let shortfall: PlanFacts['shortfall'] = null
  if (s.firstShortfallYear !== null) {
    const year = s.firstShortfallYear
    const person = aliveIn(year)[0] ?? people[0]!
    shortfall = { year, person, age: year - person.birthYear, yearsEarly: endYear - year + 1 }
  }

  // The year every State Pension and defined benefit pension has started.
  const starts: number[] = []
  for (const p of people) {
    if (p.statePension.entitlement === 'own')
      starts.push(p.birthYear + Math.max(66, p.statePension.claimAge))
  }
  for (const pen of plan.pensions) {
    if (pen.type !== 'definedBenefit') continue
    const owner = people.find((p) => p.id === pen.owner)
    if (owner) starts.push(owner.birthYear + dbStartAge(pen, owner))
  }
  const spendingStart = s.spendingStartYear
  let guaranteed: PlanFacts['guaranteed'] = null
  if (spendingStart !== null && starts.length) {
    const year = Math.max(spendingStart, ...starts)
    const row = projection.years.find((y) => y.year === year)
    if (row && row.spendingTarget > 0) {
      const share = (row.net.statePension + row.net.dbPension) / row.spendingTarget
      const person = aliveIn(year)[0] ?? people[0]!
      guaranteed = { share, year, person }
    }
  }

  const survivals = people.map((p) =>
    survivalProbability(p.sex, plan.startYear - p.birthYear, p.planToAge, plan.startYear),
  )
  const survival = 1 - survivals.reduce((acc, x) => acc * (1 - x), 1)

  return {
    success: s.success,
    endYear,
    endPerson,
    shortfall,
    endWealthReal: s.endWealthReal,
    retirementYear: spendingStart,
    wealthAtRetirementReal: s.wealthAtSpendingStartReal,
    guaranteed,
    survival,
  }
}
