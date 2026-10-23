/**
 * State Pension (Contributory).
 *
 * The rate uses the Total Contributions Approach: paid contributions plus credits and
 * HomeCaring periods (together capped at 20 years), divided by 2,080 (40 years). DSP also
 * calculates a yearly-average rate for people drawing their pension before 2034 and pays the
 * higher of the two, so this can understate the rate for some people retiring soon.
 */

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
  // DSP cuts the percentage of the maximum rate to two decimal places (1,817 gives 87.35%).
  return Math.floor((total / sp.contributionsForFullRate) * 10_000 + 1e-9) / 10_000
}

function deferralFactor(rules: IeRules, claimAge: number): number {
  const sp = rules.statePension
  const age = Math.min(Math.max(Math.round(claimAge), sp.pensionAge), sp.latestClaimAge)
  return sp.deferralFactors[age] ?? 1
}

/** Gross State Pension for the year, including any qualified adult increase. */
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
    // Means test on the qualified adult's own income: full rate up to the lower limit, tapering
    // to nothing at the upper limit. DSP uses steps; a straight line is close enough here.
    const [lower, upper] = sp.qualifiedAdultIncomeLimitsWeekly
    const income = input.qualifiedAdult.weeklyIncome
    const share = income <= lower ? 1 : income >= upper ? 0 : (upper - income) / (upper - lower)
    weekly += full * share
  }

  return weekly * WEEKS_PER_YEAR
}
