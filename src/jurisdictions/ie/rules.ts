export interface UscBand {
  upTo: number | null
  rate: number
}

export interface IeRules {
  year: number
  incomeTax: {
    standardRate: number
    higherRate: number
    band: {
      single: number
      marriedOneIncome: number
      marriedSecondIncomeMax: number
    }
    credits: {
      personalSingle: number
      personalMarried: number
      personalWidowed: number
      employee: number
      earnedIncome: number
      ageSingle: number
      ageMarried: number
    }
    employeeCreditMaxShareOfIncome: number
    ageCreditFromAge: number
    exemption: {
      fromAge: number
      single: number
      married: number
      marginalReliefRate: number
    }
  }
  usc: {
    exemptionThreshold: number
    bands: UscBand[]
    reduced: { fromAge: number; maxIncome: number; bands: UscBand[] }
    surcharge: { threshold: number; rate: number }
  }
  prsi: {
    weeklyThreshold: number
    selfEmployed: { annualThreshold: number; minimum: number }
    upperAge: number
    arfPrsiUntilAge: number
  }
  statePension: {
    pensionAge: number
    latestClaimAge: number
    contributoryWeekly: number
    over80Weekly: number
    livingAloneWeekly: number
    qualifiedAdultUnder66Weekly: number
    qualifiedAdult66PlusWeekly: number
    qualifiedAdultIncomeLimitsWeekly: [number, number]
    deferralFactors: Record<number, number>
    contributionsForFullRate: number
    minimumPaidContributions: number
    maxCreditsAndHomeCaring: number
    nonContributoryWeekly: number
  }
  pensions: {
    reliefAgeBands: Array<{ fromAge: number; share: number }>
    reliefEarningsCap: number
    lumpSum: {
      maxShareOfFund: number
      taxFreeLimit: number
      standardChargeableLimit: number
      standardRate: number
    }
    imputedDistribution: {
      fromWholeYearAge: number
      higherFromWholeYearAge: number
      baseRate: number
      higherRate: number
      largeFundRate: number
      largeFundThreshold: number
    }
    standardFundThreshold: number
    chargeableExcessTaxRate: number
    dbValuationFactors: Record<number, number>
    accessAge: {
      personal: number
      prsa: number
      prsaAfterLeavingWork: number
      occupationalEarly: number
      mustVestBy: number
    }
  }
  autoEnrolment: {
    minAge: number
    maxEnrolmentAge: number
    earningsThreshold: number
    earningsCap: number
    payoutAge: number
  }
}

const deferralFactors2026: Record<number, number> = {
  66: 1,
  67: 313.4 / 299.3,
  68: 328.9 / 299.3,
  69: 345.7 / 299.3,
  70: 363.9 / 299.3,
}

const dbValuationFactors: Record<number, number> = {
  50: 37,
  51: 36,
  52: 36,
  53: 35,
  54: 34,
  55: 33,
  56: 33,
  57: 32,
  58: 31,
  59: 30,
  60: 30,
  61: 29,
  62: 28,
  63: 27,
  64: 27,
  65: 26,
  66: 25,
  67: 24,
  68: 24,
  69: 23,
  70: 22,
}

const rules2026: IeRules = {
  year: 2026,
  incomeTax: {
    standardRate: 0.2,
    higherRate: 0.4,
    band: { single: 44_000, marriedOneIncome: 53_000, marriedSecondIncomeMax: 35_000 },
    credits: {
      personalSingle: 2_000,
      personalMarried: 4_000,
      personalWidowed: 2_540,
      employee: 2_000,
      earnedIncome: 2_000,
      ageSingle: 245,
      ageMarried: 490,
    },
    employeeCreditMaxShareOfIncome: 0.2,
    ageCreditFromAge: 65,
    exemption: { fromAge: 65, single: 18_000, married: 36_000, marginalReliefRate: 0.4 },
  },
  usc: {
    exemptionThreshold: 13_000,
    bands: [
      { upTo: 12_012, rate: 0.005 },
      { upTo: 28_700, rate: 0.02 },
      { upTo: 70_044, rate: 0.03 },
      { upTo: null, rate: 0.08 },
    ],
    reduced: {
      fromAge: 70,
      maxIncome: 60_000,
      bands: [
        { upTo: 12_012, rate: 0.005 },
        { upTo: null, rate: 0.02 },
      ],
    },
    surcharge: { threshold: 100_000, rate: 0.03 },
  },
  prsi: {
    weeklyThreshold: 352,
    selfEmployed: { annualThreshold: 5_000, minimum: 650 },
    upperAge: 70,
    arfPrsiUntilAge: 66,
  },
  statePension: {
    pensionAge: 66,
    latestClaimAge: 70,
    contributoryWeekly: 299.3,
    over80Weekly: 10,
    livingAloneWeekly: 22,
    qualifiedAdultUnder66Weekly: 199.4,
    qualifiedAdult66PlusWeekly: 268.4,
    qualifiedAdultIncomeLimitsWeekly: [100, 310],
    deferralFactors: deferralFactors2026,
    contributionsForFullRate: 2_080,
    minimumPaidContributions: 520,
    maxCreditsAndHomeCaring: 1_040,
    nonContributoryWeekly: 288,
  },
  pensions: {
    reliefAgeBands: [
      { fromAge: 0, share: 0.15 },
      { fromAge: 30, share: 0.2 },
      { fromAge: 40, share: 0.25 },
      { fromAge: 50, share: 0.3 },
      { fromAge: 55, share: 0.35 },
      { fromAge: 60, share: 0.4 },
    ],
    reliefEarningsCap: 115_000,
    lumpSum: {
      maxShareOfFund: 0.25,
      taxFreeLimit: 200_000,
      standardChargeableLimit: 500_000,
      standardRate: 0.2,
    },
    imputedDistribution: {
      fromWholeYearAge: 60,
      higherFromWholeYearAge: 70,
      baseRate: 0.04,
      higherRate: 0.05,
      largeFundRate: 0.06,
      largeFundThreshold: 2_000_000,
    },
    standardFundThreshold: 2_200_000,
    chargeableExcessTaxRate: 0.4,
    dbValuationFactors,
    accessAge: {
      personal: 60,
      prsa: 60,
      prsaAfterLeavingWork: 50,
      occupationalEarly: 50,
      mustVestBy: 75,
    },
  },
  autoEnrolment: {
    minAge: 23,
    maxEnrolmentAge: 60,
    earningsThreshold: 20_000,
    earningsCap: 80_000,
    payoutAge: 66,
  },
}

const rules2027: IeRules = {
  ...rules2026,
  year: 2027,
  incomeTax: {
    ...rules2026.incomeTax,
    band: { single: 46_500, marriedOneIncome: 55_500, marriedSecondIncomeMax: 37_500 },
    credits: {
      ...rules2026.incomeTax.credits,
      personalSingle: 2_125,
      personalMarried: 4_250,
      employee: 2_125,
      earnedIncome: 2_125,
    },
  },
  usc: {
    ...rules2026.usc,
    bands: [
      { upTo: 12_012, rate: 0.005 },
      { upTo: 30_300, rate: 0.02 },
      { upTo: 70_044, rate: 0.03 },
      { upTo: null, rate: 0.08 },
    ],
  },
  statePension: {
    ...rules2026.statePension,
    contributoryWeekly: 309.3,
    livingAloneWeekly: 25,
    qualifiedAdultUnder66Weekly: 206.1,
    qualifiedAdult66PlusWeekly: 277.4,
    qualifiedAdultIncomeLimitsWeekly: [100, 340],
    nonContributoryWeekly: 298,
  },
  pensions: {
    ...rules2026.pensions,
    standardFundThreshold: 2_400_000,
  },
}

export const RULE_YEARS: readonly IeRules[] = [rules2026, rules2027]

export const PRSI_RATE_BY_YEAR: Readonly<Record<number, number>> = {
  2025: (9 * 0.041 + 3 * 0.042) / 12,
  2026: (9 * 0.042 + 3 * 0.0435) / 12,
  2027: (9 * 0.0435 + 3 * 0.045) / 12,
  2028: 0.045,
}

export const SFT_BY_YEAR: Readonly<Record<number, number>> = {
  2025: 2_000_000,
  2026: 2_200_000,
  2027: 2_400_000,
  2028: 2_600_000,
  2029: 2_800_000,
}

export const AUTO_ENROLMENT_PHASES: ReadonlyArray<{
  fromYear: number
  employee: number
  employer: number
  state: number
}> = [
  { fromYear: 2026, employee: 0.015, employer: 0.015, state: 0.005 },
  { fromYear: 2029, employee: 0.03, employer: 0.03, state: 0.01 },
  { fromYear: 2032, employee: 0.045, employer: 0.045, state: 0.015 },
  { fromYear: 2035, employee: 0.06, employer: 0.06, state: 0.02 },
]
