/**
 * The plan a user builds. Money is in today's euros unless a field says otherwise; the
 * engine converts to nominal amounts year by year using the inflation assumption.
 * Rates and percentages are decimals (0.05 means 5%).
 */

export type PersonId = 'p1' | 'p2'
export type Sex = 'female' | 'male'
export type RiskProfileId = 'cash' | 'cautious' | 'balanced' | 'growth' | 'adventurous'
/** 'default' follows the household investment assumptions (or the auto-enrolment lifecycle). */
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
    /** Gross annual pay. */
    salary: number
    /** Yearly pay growth above inflation. */
    realGrowth: number
  }
  /** Earnings after retirement, such as consulting or part-time work. */
  partTime: { income: number; untilAge: number } | null
  statePension: {
    /** 'qualifiedAdult' claims an increase on the partner's pension instead of an own pension. */
    entitlement: 'own' | 'qualifiedAdult' | 'none'
    /** Years of full-rate PRSI paid so far. */
    paidYears: number
    /** Years of credits and HomeCaring periods, counted up to 20. */
    creditedYears: number
    claimAge: number
  }
}

export interface Household {
  people: Person[]
  /** Married or in a civil partnership: joint tax assessment and spouse's pension rights. */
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
  /** Current value, nominal today. */
  value: number
  annualCharge: number
  investment: InvestmentChoice
  takeLumpSum: boolean
  /** Age to start drawing benefits; null means when the owner retires. */
  drawFromAge: number | null
}

/** A PRSA, personal pension (RAC) or PEPP that you pay into yourself. */
export interface PersonalPension extends PensionBase, DcFields {
  type: 'personal'
  product: PersonalProduct
  /** Your own monthly contribution. Rises in line with your pay. */
  monthlyContribution: number
  /** Employer contributions into a PRSA, per month. */
  employerMonthly: number
}

/** A defined contribution pension through work. */
export interface WorkplacePension extends PensionBase, DcFields {
  type: 'workplace'
  employeeShare: number
  employerShare: number
  avcMonthly: number
}

/** My Future Fund. Contribution rates follow the statutory schedule. */
export interface AutoEnrolmentPension extends PensionBase, DcFields {
  type: 'autoEnrolment'
  contributing: boolean
  /**
   * The AE Act currently pays benefits as a lump sum at pension age. Regulations may allow
   * transfer to an ARF; 'drawdown' models that.
   */
  payout: 'lumpSum' | 'drawdown'
}

export type DbMethod = 'statement' | 'singleScheme' | 'finalSalary'

/** A pension that pays a set income, such as public service or final salary schemes. */
export interface DefinedBenefitPension extends PensionBase {
  type: 'definedBenefit'
  method: DbMethod
  /** 'statement': yearly pension and lump sum expected at normal pension age. */
  statementPension: number
  statementLumpSum: number
  /** 'singleScheme': amounts built up so far, from the annual benefit statement. */
  accruedPension: number
  accruedLumpSum: number
  /** 'finalSalary': service so far and accrual fractions. */
  serviceYears: number
  pensionFraction: number
  lumpSumFraction: number
  /** Integrated with the State Pension (public servants who joined from April 1995). */
  coordinated: boolean
  stillAccruing: boolean
  normalPensionAge: number
  /** Age the pension starts; null means the later of normal pension age and retirement. */
  startAge: number | null
  earlyReductionPerYear: number
  indexation: 'cpi' | 'fixed' | 'none'
  fixedIndexation: number
  /** Share of the pension paid to a surviving spouse or partner. */
  spouseShare: number
}

/** An ARF or vested PRSA you are already drawing from. */
export interface DrawdownFund extends PensionBase {
  type: 'drawdown'
  value: number
}

export type DcPension = PersonalPension | WorkplacePension | AutoEnrolmentPension
export type Pension = DcPension | DefinedBenefitPension | DrawdownFund

export interface Savings {
  value: number
  /** Saved each month until the first of you retires. Rises with inflation. */
  monthly: number
  investment: RiskProfileId
  /** Tax on growth each year: 33% DIRT on deposits, 38% exit tax on funds. */
  taxOnGrowth: number
}

export interface LifeEvent {
  id: string
  name: string
  year: number
  /** Today's money. */
  amount: number
  /** Windfalls go into savings, expenses come out of the plan, top-ups go into a pension. */
  kind: 'windfall' | 'expense' | 'pensionTopUp'
  pensionId: string | null
}

export interface Spending {
  /** Household spending each year in retirement, today's money. */
  annual: number
  /** Spend more or less from an age of the older person, e.g. -15% from 75. */
  laterLife: { fromAge: number; change: number } | null
  /** Share of spending a surviving partner needs. */
  survivorShare: number
}

export interface RiskProfile {
  /** Typical (median) yearly return before charges. */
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
    /** Years before retirement over which pots move to the in-retirement profile. */
    glideYears: number
  }
  riskProfiles: Record<RiskProfileId, RiskProfile>
  /** Yearly charge on ARFs and other drawdown funds. */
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
