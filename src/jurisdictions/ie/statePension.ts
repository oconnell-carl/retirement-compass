import type { ContributionRecord, StatePensionInput } from '@/engine/jurisdiction'
import type { IeRules } from './rules'

const WEEKS_PER_YEAR = 52

export function statePensionEntitlement(rules: IeRules, record: ContributionRecord): number {
  const sp = rules.statePension
  const paid = Math.max(0, record.paidYears) * WEEKS_PER_YEAR
  if (paid < sp.minimumPaidContributions) return 0
  const credits = Math.min(
    Math.max(0, record.creditedYears) * WEEKS_PER_YEAR,
    sp.maxCreditsAndHomeCaring,
  )
  const total = Math.min(sp.contributionsForFullRate, paid + credits)
  return Math.floor((total / sp.contributionsForFullRate) * 10_000 + 1e-9) / 10_000
}

function deferralFactor(rules: IeRules, claimAge: number): number {
  const sp = rules.statePension
  const age = Math.min(Math.max(Math.round(claimAge), sp.pensionAge), sp.latestClaimAge)
  return sp.deferralFactors[age] ?? 1
}

export function statePensionAnnual(rules: IeRules, input: StatePensionInput): number {
  const sp = rules.statePension
  const claimAge = Math.max(input.claimAge, sp.pensionAge)
  if (input.age < claimAge || input.entitlement <= 0) return 0

  const factor = deferralFactor(rules, claimAge)
  let weekly = sp.contributoryWeekly * factor * input.entitlement
  if (input.age >= 80) weekly += sp.over80Weekly
  if (input.livingAlone) weekly += sp.livingAloneWeekly

  if (input.qualifiedAdult) {
    const full =
      (input.qualifiedAdult.age >= sp.pensionAge
        ? sp.qualifiedAdult66PlusWeekly
        : sp.qualifiedAdultUnder66Weekly) *
      factor *
      input.entitlement
    const [lower, upper] = sp.qualifiedAdultIncomeLimitsWeekly
    const income = input.qualifiedAdult.weeklyIncome
    const share = income <= lower ? 1 : income >= upper ? 0 : (upper - income) / (upper - lower)
    weekly += full * share
  }

  return weekly * WEEKS_PER_YEAR
}
