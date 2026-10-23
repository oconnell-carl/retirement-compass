/** Builders for plans, people and pensions with sensible starting values. */

import { DEFAULT_RISK_PROFILES } from './returns'
import type {
  Assumptions,
  AutoEnrolmentPension,
  DefinedBenefitPension,
  DrawdownFund,
  Pension,
  PensionType,
  Person,
  PersonalPension,
  PersonId,
  Plan,
  WorkplacePension,
} from './types'

export function defaultAssumptions(): Assumptions {
  return {
    inflation: 0.02,
    earningsGrowth: 0.01,
    statePensionRealGrowth: 0,
    indexTaxBands: true,
    investment: { beforeRetirement: 'growth', inRetirement: 'balanced', glideYears: 10 },
    riskProfiles: structuredClone(DEFAULT_RISK_PROFILES),
    drawdownCharge: 0.01,
    simulations: 1000,
  }
}

export function newPerson(
  id: PersonId,
  startYear: number,
  overrides: Partial<Person> = {},
): Person {
  const age = 40
  return {
    id,
    name: id === 'p1' ? 'You' : 'Your partner',
    birthYear: startYear - age,
    sex: null,
    retirementAge: 65,
    planToAge: 95,
    work: { kind: 'employee', salary: 50_000, realGrowth: 0.01 },
    partTime: null,
    statePension: {
      entitlement: 'own',
      paidYears: Math.max(0, age - 22),
      creditedYears: 0,
      claimAge: 66,
    },
    ...overrides,
  }
}

let idCounter = 0
export function newId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`
}

export function newPension(type: PensionType, owner: PersonId, id = newId('pension')): Pension {
  const dc = {
    value: 0,
    annualCharge: 0.01,
    investment: 'default' as const,
    takeLumpSum: true,
    drawFromAge: null,
  }
  switch (type) {
    case 'personal':
      return {
        id,
        owner,
        name: 'PRSA',
        type,
        product: 'prsa',
        ...dc,
        monthlyContribution: 200,
        employerMonthly: 0,
      } satisfies PersonalPension
    case 'workplace':
      return {
        id,
        owner,
        name: 'Pension through work',
        type,
        ...dc,
        annualCharge: 0.0075,
        employeeShare: 0.05,
        employerShare: 0.05,
        avcMonthly: 0,
      } satisfies WorkplacePension
    case 'autoEnrolment':
      return {
        id,
        owner,
        name: 'My Future Fund',
        type,
        ...dc,
        annualCharge: 0.005,
        contributing: true,
        payout: 'drawdown',
      } satisfies AutoEnrolmentPension
    case 'definedBenefit':
      return {
        id,
        owner,
        name: 'Defined benefit pension',
        type,
        method: 'statement',
        statementPension: 20_000,
        statementLumpSum: 60_000,
        accruedPension: 0,
        accruedLumpSum: 0,
        serviceYears: 10,
        pensionFraction: 1 / 80,
        lumpSumFraction: 3 / 80,
        coordinated: true,
        stillAccruing: true,
        normalPensionAge: 66,
        startAge: null,
        earlyReductionPerYear: 0.04,
        indexation: 'cpi',
        fixedIndexation: 0,
        spouseShare: 0.5,
      } satisfies DefinedBenefitPension
    case 'drawdown':
      return { id, owner, name: 'ARF', type, value: 0 } satisfies DrawdownFund
  }
}

export function emptyPlan(startYear: number): Plan {
  return {
    schemaVersion: 1,
    jurisdiction: 'IE',
    startYear,
    household: { people: [newPerson('p1', startYear)], married: false },
    pensions: [],
    savings: { value: 0, monthly: 0, investment: 'cash', taxOnGrowth: 0.33 },
    events: [],
    spending: { annual: 36_000, laterLife: null, survivorShare: 0.7 },
    assumptions: defaultAssumptions(),
  }
}
