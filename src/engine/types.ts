export type PersonId = 'p1' | 'p2'
export type Sex = 'female' | 'male'
export type RiskProfileId = 'cash' | 'cautious' | 'balanced' | 'growth' | 'adventurous'
export type InvestmentChoice = 'default' | RiskProfileId

export interface Person {
  id: PersonId
  name: string
  birthYear: number
  sex: Sex | null
  retirementAge: number
  planToAge: number
  work: {
    kind: 'employee' | 'selfEmployed' | 'notWorking'
    salary: number
    realGrowth: number
  }
  partTime: { income: number; untilAge: number } | null
  statePension: {
    entitlement: 'own' | 'qualifiedAdult' | 'none'
    paidYears: number
    creditedYears: number
    claimAge: number
  }
}

export interface Household {
  people: Person[]
  married: boolean
}

export type PensionType = 'personal' | 'workplace' | 'autoEnrolment' | 'definedBenefit' | 'drawdown'
export type PersonalProduct = 'prsa' | 'rac'

interface PensionBase {
  id: string
  owner: PersonId
  name: string
}

interface DcFields {
  value: number
  annualCharge: number
  investment: InvestmentChoice
  takeLumpSum: boolean
  drawFromAge: number | null
}

export interface PersonalPension extends PensionBase, DcFields {
  type: 'personal'
  product: PersonalProduct
  monthlyContribution: number
  employerMonthly: number
}

export interface WorkplacePension extends PensionBase, DcFields {
  type: 'workplace'
  employeeShare: number
  employerShare: number
  avcMonthly: number
}

export interface AutoEnrolmentPension extends PensionBase, DcFields {
  type: 'autoEnrolment'
  contributing: boolean
  payout: 'lumpSum' | 'drawdown'
}

export type DbMethod = 'statement' | 'singleScheme' | 'finalSalary'

export interface DefinedBenefitPension extends PensionBase {
  type: 'definedBenefit'
  method: DbMethod
  statementPension: number
  statementLumpSum: number
  accruedPension: number
  accruedLumpSum: number
  serviceYears: number
  pensionFraction: number
  lumpSumFraction: number
  coordinated: boolean
  stillAccruing: boolean
  normalPensionAge: number
  startAge: number | null
  earlyReductionPerYear: number
  indexation: 'cpi' | 'fixed' | 'none'
  fixedIndexation: number
  spouseShare: number
}

export interface DrawdownFund extends PensionBase {
  type: 'drawdown'
  value: number
}

export type DcPension = PersonalPension | WorkplacePension | AutoEnrolmentPension
export type Pension = DcPension | DefinedBenefitPension | DrawdownFund

export interface Savings {
  value: number
  monthly: number
  investment: RiskProfileId
  taxOnGrowth: number
}

export interface LifeEvent {
  id: string
  name: string
  year: number
  amount: number
  kind: 'windfall' | 'expense' | 'pensionTopUp'
  pensionId: string | null
}

export interface Spending {
  annual: number
  laterLife: { fromAge: number; change: number } | null
  survivorShare: number
}

export interface RiskProfile {
  return: number
  volatility: number
}

export interface Assumptions {
  inflation: number
  earningsGrowth: number
  statePensionRealGrowth: number
  indexTaxBands: boolean
  investment: {
    beforeRetirement: RiskProfileId
    inRetirement: RiskProfileId
    glideYears: number
  }
  riskProfiles: Record<RiskProfileId, RiskProfile>
  drawdownCharge: number
  simulations: number
}

export interface Plan {
  schemaVersion: 1
  jurisdiction: 'IE'
  startYear: number
  household: Household
  pensions: Pension[]
  savings: Savings
  events: LifeEvent[]
  spending: Spending
  assumptions: Assumptions
}
