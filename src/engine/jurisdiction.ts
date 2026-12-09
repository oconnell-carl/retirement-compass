import type { PensionType, PersonalProduct, Sex } from './types'

export interface IndexationAssumptions {
  inflation: number
  earningsGrowth: number
  statePensionRealGrowth: number
  indexTaxBands: boolean
}

export interface PersonTaxInput {
  age: number
  employment: number
  selfEmployment: number
  relievableContributions: number
  occupationalPension: number
  drawdown: number
  statePension: number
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
  entitlement: number
  livingAlone: boolean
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
  standardRateHeadroom(rules: Rules, input: HouseholdTaxInput): StandardRateHeadroom

  statePensionEntitlement(rules: Rules, record: ContributionRecord): number
  statePensionAnnual(rules: Rules, input: StatePensionInput): number

  contributionReliefLimit(rules: Rules, age: number, earnings: number): number
  autoEnrolmentRates(year: number): AutoEnrolmentRates
  autoEnrolmentEligible(rules: Rules, age: number, salary: number): boolean
  autoEnrolmentPayoutAge(rules: Rules): number
  autoEnrolmentEarningsCap(rules: Rules): number

  pensionAccessAge(
    rules: Rules,
    type: PensionType,
    product: PersonalProduct | null,
    leftWork: boolean,
  ): number
  latestVestingAge(rules: Rules): number
  maxLumpSumShare(rules: Rules): number
  lumpSumTax(rules: Rules, lumpSum: number, previousLumpSums: number): LumpSumTaxResult
  minimumDrawdownRate(rules: Rules, ageAtYearEnd: number, totalDrawdownFunds: number): number

  standardFundThreshold(rules: Rules): number
  chargeableExcessTaxRate(rules: Rules): number
  dbValuationFactor(rules: Rules, age: number): number
  careerAverageAccrual(rules: Rules, pay: number): { pension: number; lumpSum: number }
  dbCoordinationOffset(rules: Rules): number

  survivalProbability(sex: Sex | null, age: number, toAge: number, year: number): number
}
