/**
 * What the projection engine needs from a country's rules. The engine handles cash flows,
 * pots and returns; a jurisdiction prices those flows in tax, State Pension and pension
 * product rules. Ireland is in `src/jurisdictions/ie`.
 */

import type { PensionType, PersonalProduct, Sex } from './types'

export interface IndexationAssumptions {
  inflation: number
  /** Growth of average earnings above inflation. */
  earningsGrowth: number
  /** Growth of State Pension rates above inflation. */
  statePensionRealGrowth: number
  /** Whether tax bands, credits and thresholds rise with inflation after the latest Budget. */
  indexTaxBands: boolean
}

/** One person's income for a tax year, grouped by how it is taxed. All amounts gross. */
export interface PersonTaxInput {
  age: number
  employment: number
  selfEmployment: number
  /** Personal pension contributions that qualify for income tax relief. */
  relievableContributions: number
  /** Defined benefit pensions and annuities. */
  occupationalPension: number
  /** Withdrawals from ARFs, vested PRSAs and other drawdown pots. */
  drawdown: number
  statePension: number
  /** Retirement lump sum above the reduced-rate limit, taxed as income. */
  lumpSumExcess: number
  receivingStatePension: boolean
}

export type TaxAssessment = 'single' | 'joint' | 'widowed'

export interface HouseholdTaxInput {
  assessment: TaxAssessment
  people: PersonTaxInput[]
}

export interface PersonTaxResult {
  incomeTax: number
  usc: number
  prsi: number
  gross: number
  net: number
}

export interface HouseholdTaxResult {
  people: PersonTaxResult[]
  total: number
  gross: number
  net: number
}

export interface StandardRateHeadroom {
  perPerson: number[]
  total: number
}

export interface StatePensionInput {
  age: number
  claimAge: number
  /** Share of the maximum rate the person's contribution record earns, 0 to 1. */
  entitlement: number
  livingAlone: boolean
  /** A dependent partner claimed as a qualified adult on this pension, if any. */
  qualifiedAdult: { age: number; weeklyIncome: number } | null
}

export interface ContributionRecord {
  paidYears: number
  creditedYears: number
}

export interface LumpSumTaxResult {
  taxFree: number
  taxedAtStandardRate: number
  tax: number
  /** Part of the lump sum taxed as ordinary income at the person's marginal rate. */
  excessAsIncome: number
}

export interface AutoEnrolmentRates {
  employee: number
  employer: number
  state: number
}

export interface Jurisdiction<Rules> {
  code: string
  name: string
  currency: string
  locale: string
  statePensionAge: number

  rulesForYear(year: number, assumptions: IndexationAssumptions): Rules

  householdTax(rules: Rules, input: HouseholdTaxInput): HouseholdTaxResult
  /**
   * How much more taxable income each person could take before reaching the higher rate of
   * income tax, and the household total (smaller than the sum when a band is shared).
   * Used to draw pensions tax-efficiently before dipping into savings.
   */
  standardRateHeadroom(rules: Rules, input: HouseholdTaxInput): StandardRateHeadroom

  statePensionEntitlement(rules: Rules, record: ContributionRecord): number
  statePensionAnnual(rules: Rules, input: StatePensionInput): number

  contributionReliefLimit(rules: Rules, age: number, earnings: number): number
  autoEnrolmentRates(year: number): AutoEnrolmentRates
  autoEnrolmentEligible(rules: Rules, age: number, salary: number): boolean
  autoEnrolmentPayoutAge(rules: Rules): number
  autoEnrolmentEarningsCap(rules: Rules): number

  /** Earliest age benefits can be drawn from a pension of this type. */
  pensionAccessAge(
    rules: Rules,
    type: PensionType,
    product: PersonalProduct | null,
    leftWork: boolean,
  ): number
  latestVestingAge(rules: Rules): number
  maxLumpSumShare(rules: Rules): number
  /** Tax on a retirement lump sum, given the lump sums the person has already taken. */
  lumpSumTax(rules: Rules, lumpSum: number, previousLumpSums: number): LumpSumTaxResult
  /** Minimum share of a drawdown fund that must be withdrawn (or is taxed as if withdrawn). */
  minimumDrawdownRate(rules: Rules, ageAtYearEnd: number, totalDrawdownFunds: number): number

  standardFundThreshold(rules: Rules): number
  chargeableExcessTaxRate(rules: Rules): number
  dbValuationFactor(rules: Rules, age: number): number
  /** One year's accrual in a career-average public service scheme for this pay. */
  careerAverageAccrual(rules: Rules, pay: number): { pension: number; lumpSum: number }
  /** Pay deducted before a final salary pension is worked out, for schemes integrated with the State Pension. */
  dbCoordinationOffset(rules: Rules): number

  /** Probability that a person alive at `age` in `year` is still alive at `toAge`. */
  survivalProbability(sex: Sex | null, age: number, toAge: number, year: number): number
}
