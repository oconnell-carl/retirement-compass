import type { IndexationAssumptions, Jurisdiction } from '@/engine/jurisdiction'
import { survivalProbability } from './lifeExpectancy'
import {
  autoEnrolmentEligible,
  autoEnrolmentRates,
  careerAverageAccrual,
  contributionReliefLimit,
  dbCoordinationOffset,
  dbValuationFactor,
  lumpSumTax,
  minimumDrawdownRate,
  pensionAccessAge,
} from './pensions'
import { RULE_YEARS, SFT_BY_YEAR, type IeRules, type UscBand } from './rules'
import { statePensionAnnual, statePensionEntitlement } from './statePension'
import { householdTax, standardRateHeadroom } from './tax'

export type { IeRules } from './rules'

function latestSnapshot(year: number): IeRules {
  let snapshot = RULE_YEARS[0]!
  for (const r of RULE_YEARS) if (r.year <= year) snapshot = r
  return snapshot
}

function standardFundThreshold(year: number, a: IndexationAssumptions): number {
  const years = Object.keys(SFT_BY_YEAR).map(Number)
  const last = Math.max(...years)
  if (year <= last) return SFT_BY_YEAR[Math.max(year, Math.min(...years))] ?? 2_000_000
  // From 2030 the SFT follows average weekly earnings and never falls.
  const growth = Math.max(1, (1 + a.inflation) * (1 + a.earningsGrowth))
  return (SFT_BY_YEAR[last] ?? 2_800_000) * growth ** (year - last)
}

const scaleBands = (bands: UscBand[], f: number): UscBand[] =>
  bands.map((b) => ({ ...b, upTo: b.upTo === null ? null : b.upTo * f }))

/**
 * Rules for any year. Years after the latest Budget start from its figures and move with the
 * plan's assumptions: tax bands, credits and thresholds with inflation (if indexation is on),
 * State Pension rates with inflation plus any real growth. Lump sum limits, the €2m ARF
 * threshold and the €115,000 relief cap stay fixed, as they have since 2011 to 2015.
 */
export function rulesForYear(year: number, a: IndexationAssumptions): IeRules {
  const base = latestSnapshot(year)
  const n = Math.max(0, year - base.year)
  const taxF = a.indexTaxBands ? (1 + a.inflation) ** n : 1
  const spF = ((1 + a.inflation) * (1 + a.statePensionRealGrowth)) ** n
  const sft = standardFundThreshold(year, a)
  if (n === 0) {
    return { ...base, year, pensions: { ...base.pensions, standardFundThreshold: sft } }
  }

  const it = base.incomeTax
  const sp = base.statePension
  return {
    ...base,
    year,
    incomeTax: {
      ...it,
      band: {
        single: it.band.single * taxF,
        marriedOneIncome: it.band.marriedOneIncome * taxF,
        marriedSecondIncomeMax: it.band.marriedSecondIncomeMax * taxF,
      },
      credits: Object.fromEntries(
        Object.entries(it.credits).map(([k, v]) => [k, v * taxF]),
      ) as IeRules['incomeTax']['credits'],
      exemption: {
        ...it.exemption,
        single: it.exemption.single * taxF,
        married: it.exemption.married * taxF,
      },
    },
    usc: {
      exemptionThreshold: base.usc.exemptionThreshold * taxF,
      bands: scaleBands(base.usc.bands, taxF),
      reduced: {
        ...base.usc.reduced,
        maxIncome: base.usc.reduced.maxIncome * taxF,
        bands: scaleBands(base.usc.reduced.bands, taxF),
      },
      surcharge: { ...base.usc.surcharge, threshold: base.usc.surcharge.threshold * taxF },
    },
    prsi: {
      ...base.prsi,
      weeklyThreshold: base.prsi.weeklyThreshold * taxF,
      selfEmployed: {
        annualThreshold: base.prsi.selfEmployed.annualThreshold * taxF,
        minimum: base.prsi.selfEmployed.minimum * taxF,
      },
    },
    statePension: {
      ...sp,
      contributoryWeekly: sp.contributoryWeekly * spF,
      over80Weekly: sp.over80Weekly * spF,
      livingAloneWeekly: sp.livingAloneWeekly * spF,
      qualifiedAdultUnder66Weekly: sp.qualifiedAdultUnder66Weekly * spF,
      qualifiedAdult66PlusWeekly: sp.qualifiedAdult66PlusWeekly * spF,
      qualifiedAdultIncomeLimitsWeekly: [
        sp.qualifiedAdultIncomeLimitsWeekly[0] * spF,
        sp.qualifiedAdultIncomeLimitsWeekly[1] * spF,
      ],
      nonContributoryWeekly: sp.nonContributoryWeekly * spF,
    },
    pensions: { ...base.pensions, standardFundThreshold: sft },
    autoEnrolment: {
      ...base.autoEnrolment,
      earningsThreshold: base.autoEnrolment.earningsThreshold * taxF,
      earningsCap: base.autoEnrolment.earningsCap * taxF,
    },
  }
}

export const ireland: Jurisdiction<IeRules> = {
  code: 'IE',
  name: 'Ireland',
  currency: 'EUR',
  locale: 'en-IE',
  statePensionAge: 66,

  rulesForYear,
  householdTax,
  standardRateHeadroom,
  statePensionEntitlement,
  statePensionAnnual,
  contributionReliefLimit,
  autoEnrolmentRates,
  autoEnrolmentEligible,
  autoEnrolmentPayoutAge: (rules) => rules.autoEnrolment.payoutAge,
  autoEnrolmentEarningsCap: (rules) => rules.autoEnrolment.earningsCap,
  pensionAccessAge,
  latestVestingAge: (rules) => rules.pensions.accessAge.mustVestBy,
  maxLumpSumShare: (rules) => rules.pensions.lumpSum.maxShareOfFund,
  lumpSumTax,
  minimumDrawdownRate,
  standardFundThreshold: (rules) => rules.pensions.standardFundThreshold,
  chargeableExcessTaxRate: (rules) => rules.pensions.chargeableExcessTaxRate,
  dbValuationFactor,
  careerAverageAccrual,
  dbCoordinationOffset,
  survivalProbability,
}
