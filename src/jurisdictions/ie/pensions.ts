/** Irish rules for private pensions: relief, access ages, lump sums, ARFs and auto-enrolment. */

import type { AutoEnrolmentRates, LumpSumTaxResult } from '@/engine/jurisdiction'
import type { PensionType, PersonalProduct } from '@/engine/types'
import { AUTO_ENROLMENT_PHASES, type IeRules } from './rules'

/** Most a person can pay into pensions with income tax relief this year. */
export function contributionReliefLimit(rules: IeRules, age: number, earnings: number): number {
  const { reliefAgeBands, reliefEarningsCap } = rules.pensions
  let share = 0
  for (const band of reliefAgeBands) if (age >= band.fromAge) share = band.share
  return share * Math.min(Math.max(0, earnings), reliefEarningsCap)
}

export function pensionAccessAge(
  rules: IeRules,
  type: PensionType,
  product: PersonalProduct | null,
  leftWork: boolean,
): number {
  const a = rules.pensions.accessAge
  switch (type) {
    case 'personal':
      return product === 'prsa' && leftWork ? a.prsaAfterLeavingWork : a.personal
    case 'workplace':
      return leftWork ? a.occupationalEarly : a.personal
    case 'autoEnrolment':
      return rules.autoEnrolment.payoutAge
    case 'definedBenefit':
      return a.occupationalEarly
    case 'drawdown':
      return 0
  }
}

function overlap(start: number, end: number, bandStart: number, bandEnd: number): number {
  return Math.max(0, Math.min(end, bandEnd) - Math.max(start, bandStart))
}

/**
 * Lump sums are taxed on a lifetime basis: the first €200,000 is tax-free, the next €300,000
 * is taxed at 20% and anything above €500,000 is taxed as income at the marginal rate.
 */
export function lumpSumTax(
  rules: IeRules,
  lumpSum: number,
  previousLumpSums: number,
): LumpSumTaxResult {
  const ls = rules.pensions.lumpSum
  const start = Math.max(0, previousLumpSums)
  const end = start + Math.max(0, lumpSum)
  const taxFree = overlap(start, end, 0, ls.taxFreeLimit)
  const taxedAtStandardRate = overlap(start, end, ls.taxFreeLimit, ls.standardChargeableLimit)
  const excessAsIncome = Math.max(0, lumpSum - taxFree - taxedAtStandardRate)
  return {
    taxFree,
    taxedAtStandardRate,
    tax: taxedAtStandardRate * ls.standardRate,
    excessAsIncome,
  }
}

/**
 * The imputed distribution: Revenue taxes ARFs and vested PRSAs as if at least this share is
 * withdrawn each year, so in practice it is a minimum withdrawal.
 */
export function minimumDrawdownRate(
  rules: IeRules,
  ageAtYearEnd: number,
  totalDrawdownFunds: number,
): number {
  const r = rules.pensions.imputedDistribution
  // "Aged 60 for the whole tax year" means 60 on 1 January, so 61 by the end of the year.
  const ageAtYearStart = ageAtYearEnd - 1
  if (ageAtYearStart < r.fromWholeYearAge) return 0
  if (totalDrawdownFunds > r.largeFundThreshold) return r.largeFundRate
  return ageAtYearStart >= r.higherFromWholeYearAge ? r.higherRate : r.baseRate
}

export function dbValuationFactor(rules: IeRules, age: number): number {
  const factors = rules.pensions.dbValuationFactors
  const ages = Object.keys(factors).map(Number)
  const clamped = Math.min(Math.max(Math.round(age), Math.min(...ages)), Math.max(...ages))
  return factors[clamped] ?? 20
}

/**
 * Single Public Service Pension Scheme (2012 Act s19): each year adds 0.58% of pay up to 3.74
 * times the yearly State Pension (Contributory), 1.25% of pay above that, and a lump sum of
 * 3.75% of pay. Built-up amounts rise with CPI.
 */
export function careerAverageAccrual(rules: IeRules, pay: number) {
  const threshold = 3.74 * rules.statePension.contributoryWeekly * 52
  return {
    pension: 0.0058 * Math.min(pay, threshold) + 0.0125 * Math.max(0, pay - threshold),
    lumpSum: 0.0375 * pay,
  }
}

/**
 * Public servants who joined from April 1995 have pensions co-ordinated with the State
 * Pension: 1/80th of (pay less twice the yearly State Pension) per year of service. The
 * Local Government scheme states it this way; the teachers' 1/200th-plus-1/80th wording
 * works out the same.
 */
export function dbCoordinationOffset(rules: IeRules): number {
  return 2 * rules.statePension.contributoryWeekly * 52
}

export function autoEnrolmentRates(year: number): AutoEnrolmentRates {
  let rates: AutoEnrolmentRates = { employee: 0, employer: 0, state: 0 }
  for (const phase of AUTO_ENROLMENT_PHASES) {
    if (year >= phase.fromYear) {
      rates = { employee: phase.employee, employer: phase.employer, state: phase.state }
    }
  }
  return rates
}

/** Whether a person would be automatically enrolled (they can opt in from 18 otherwise). */
export function autoEnrolmentEligible(rules: IeRules, age: number, salary: number): boolean {
  const ae = rules.autoEnrolment
  return age >= ae.minAge && age < ae.maxEnrolmentAge && salary >= ae.earningsThreshold
}
