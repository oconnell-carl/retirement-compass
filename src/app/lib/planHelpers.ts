import type { PersonTaxInput } from '@/engine/jurisdiction'
import { indexationOf } from '@/engine/projection'
import type { Person, PersonId, Plan } from '@/engine/types'
import { ireland } from '@/jurisdictions/ie'

const DEFAULT_NAMES: Record<PersonId, string> = { p1: 'You', p2: 'Your partner' }

export function ageNow(plan: Plan, person: Person): number {
  return plan.startYear - person.birthYear
}

export function isCouple(plan: Plan): boolean {
  return plan.household.people.length === 2
}

/** "You" or the person's first name. */
export function nameOf(person: Person): string {
  const name = person.name.trim()
  return name && name !== DEFAULT_NAMES[person.id] ? name : DEFAULT_NAMES[person.id]
}

/** "your" or "Aoife's". */
export function possessive(person: Person): string {
  const name = nameOf(person)
  if (name === 'You') return 'your'
  if (name === 'Your partner') return "your partner's"
  return name.endsWith('s') ? `${name}'` : `${name}'s`
}

export function personById(plan: Plan, id: PersonId): Person | undefined {
  return plan.household.people.find((p) => p.id === id)
}

/** Household take-home pay this year after income tax, USC, PRSI and pension contributions. */
export function takeHomeNow(plan: Plan): number {
  const rules = ireland.rulesForYear(plan.startYear, indexationOf(plan))
  const working = plan.household.people.filter((p) => p.work.kind !== 'notWorking')
  if (working.length === 0) return 0
  const contributions = (p: Person) =>
    plan.pensions.reduce((sum, pen) => {
      if (pen.owner !== p.id) return sum
      if (pen.type === 'personal') return sum + pen.monthlyContribution * 12
      if (pen.type === 'workplace')
        return sum + pen.employeeShare * p.work.salary + pen.avcMonthly * 12
      return sum
    }, 0)
  const people: PersonTaxInput[] = working.map((p) => ({
    age: ageNow(plan, p),
    employment: p.work.kind === 'employee' ? p.work.salary : 0,
    selfEmployment: p.work.kind === 'selfEmployed' ? p.work.salary : 0,
    relievableContributions: Math.min(
      contributions(p),
      ireland.contributionReliefLimit(rules, ageNow(plan, p), p.work.salary),
    ),
    occupationalPension: 0,
    drawdown: 0,
    statePension: 0,
    lumpSumExcess: 0,
    receivingStatePension: false,
  }))
  const assessment = plan.household.married && people.length === 2 ? 'joint' : 'single'
  const tax = ireland.householdTax(rules, { assessment, people })
  return tax.net - working.reduce((sum, p) => sum + contributions(p), 0)
}

export function statePensionWeeklyToday(
  plan: Plan,
  person: Person,
): { weekly: number; share: number } {
  const rules = ireland.rulesForYear(plan.startYear, indexationOf(plan))
  const yearsLeftWorking =
    person.work.kind === 'notWorking'
      ? 0
      : Math.max(
          0,
          Math.min(person.retirementAge, person.statePension.claimAge) - ageNow(plan, person),
        )
  const share = ireland.statePensionEntitlement(rules, {
    paidYears: person.statePension.paidYears + yearsLeftWorking,
    creditedYears: person.statePension.creditedYears,
  })
  const factor = rules.statePension.deferralFactors[person.statePension.claimAge] ?? 1
  return { weekly: rules.statePension.contributoryWeekly * factor * share, share }
}
