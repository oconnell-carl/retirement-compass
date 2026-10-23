import { describe, expect, it } from 'vitest'
import type { PersonTaxInput } from '@/engine/jurisdiction'
import { rulesForYear } from './index'
import { mortality, survivalProbability } from './lifeExpectancy'
import {
  autoEnrolmentRates,
  contributionReliefLimit,
  lumpSumTax,
  minimumDrawdownRate,
} from './pensions'
import { RULE_YEARS } from './rules'
import { statePensionAnnual, statePensionEntitlement } from './statePension'
import { householdTax, standardRateHeadroom } from './tax'

const noIndex = {
  inflation: 0.02,
  earningsGrowth: 0.01,
  statePensionRealGrowth: 0,
  indexTaxBands: true,
}
const r2026 = RULE_YEARS[0]!
const r2027 = RULE_YEARS[1]!

function person(overrides: Partial<PersonTaxInput>): PersonTaxInput {
  return {
    age: 45,
    employment: 0,
    selfEmployment: 0,
    relievableContributions: 0,
    occupationalPension: 0,
    drawdown: 0,
    statePension: 0,
    lumpSumExcess: 0,
    receivingStatePension: false,
    ...overrides,
  }
}

describe('income tax and USC', () => {
  it('matches Dept of Finance Budget 2027 worked example 10 (single, 77, pensioner)', () => {
    // Occupational pension 22,000 plus State Pension and Living Alone Increase.
    const y2026 = householdTax(r2026, {
      assessment: 'single',
      people: [
        person({
          age: 77,
          occupationalPension: 22_000,
          statePension: 15_564 + 1_144,
          receivingStatePension: true,
        }),
      ],
    })
    expect(Math.round(y2026.people[0]!.incomeTax)).toBe(3_497)
    expect(Math.round(y2026.people[0]!.usc)).toBe(260)
    expect(y2026.people[0]!.prsi).toBe(0)

    const y2027 = householdTax(r2027, {
      assessment: 'single',
      people: [
        person({
          age: 77,
          occupationalPension: 22_000,
          statePension: 16_084 + 1_300,
          receivingStatePension: true,
        }),
      ],
    })
    expect(Math.round(y2027.people[0]!.incomeTax)).toBe(3_382)
    expect(Math.round(y2027.people[0]!.usc)).toBe(260)
  })

  it('exempts a couple over 65 under the joint exemption limit (Revenue example)', () => {
    const result = householdTax(r2026, {
      assessment: 'joint',
      people: [
        person({ age: 64, occupationalPension: 20_000 }),
        person({ age: 66, statePension: 15_000, receivingStatePension: true }),
      ],
    })
    expect(result.people[0]!.incomeTax + result.people[1]!.incomeTax).toBe(0)
  })

  it('applies marginal relief when it beats the normal calculation', () => {
    const result = householdTax(r2026, {
      assessment: 'joint',
      people: [person({ age: 67, occupationalPension: 37_000 }), person({ age: 60 })],
    })
    // Normal: 20% of 37,000 less 4,000 + 2,000 + 490 credits = 910. Marginal relief: 40% of 1,000.
    expect(result.people[0]!.incomeTax).toBeCloseTo(400, 6)
  })

  it('extends the married band by the lower income, up to the cap', () => {
    const oneIncome = householdTax(r2027, {
      assessment: 'joint',
      people: [person({ employment: 60_000 }), person({})],
    })
    // 20% of 55,500 + 40% of 4,500, less 4,250 married and 2,125 employee credits.
    expect(oneIncome.people[0]!.incomeTax).toBeCloseTo(6_525, 6)

    const twoIncomes = householdTax(r2027, {
      assessment: 'joint',
      people: [person({ employment: 50_000 }), person({ employment: 40_000 })],
    })
    // Band 93,000 covers all 90,000 at 20%, less 4,250 + 2 x 2,125.
    const total = twoIncomes.people[0]!.incomeTax + twoIncomes.people[1]!.incomeTax
    expect(total).toBeCloseTo(9_500, 6)
  })

  it('charges USC on the whole income once it passes the exemption threshold', () => {
    const under = householdTax(r2027, {
      assessment: 'single',
      people: [person({ employment: 12_999 })],
    })
    expect(under.people[0]!.usc).toBe(0)
    const over = householdTax(r2027, {
      assessment: 'single',
      people: [person({ employment: 13_500 })],
    })
    expect(over.people[0]!.usc).toBeCloseTo(0.005 * 12_012 + 0.02 * (13_500 - 12_012), 6)
    const fifty = householdTax(r2027, {
      assessment: 'single',
      people: [person({ employment: 50_000 })],
    })
    expect(fifty.people[0]!.usc).toBeCloseTo(60.06 + 365.76 + 591, 2)
  })

  it('does not charge USC or PRSI on the State Pension', () => {
    const result = householdTax(r2027, {
      assessment: 'single',
      people: [person({ age: 67, statePension: 16_084, receivingStatePension: true })],
    })
    expect(result.people[0]!.usc).toBe(0)
    expect(result.people[0]!.prsi).toBe(0)
    expect(result.people[0]!.incomeTax).toBe(0)
  })

  it('relieves pension contributions from income tax but not USC', () => {
    const without = householdTax(r2027, {
      assessment: 'single',
      people: [person({ employment: 60_000 })],
    })
    const withRelief = householdTax(r2027, {
      assessment: 'single',
      people: [person({ employment: 60_000, relievableContributions: 6_000 })],
    })
    // Taxpayer is in the 40% band, so 6,000 saves 2,400 of income tax.
    expect(without.people[0]!.incomeTax - withRelief.people[0]!.incomeTax).toBeCloseTo(2_400, 6)
    expect(withRelief.people[0]!.usc).toBeCloseTo(without.people[0]!.usc, 6)
  })
})

describe('PRSI', () => {
  it('uses the blended 2027 employee rate above the weekly threshold', () => {
    const result = householdTax(r2027, {
      assessment: 'single',
      people: [person({ employment: 60_000 })],
    })
    expect(result.people[0]!.prsi).toBeCloseTo(60_000 * ((9 * 0.0435 + 3 * 0.045) / 12), 6)
    const low = householdTax(r2027, {
      assessment: 'single',
      people: [person({ employment: 18_000 })],
    })
    expect(low.people[0]!.prsi).toBe(0)
  })

  it('charges Class S on ARF withdrawals under 66 only', () => {
    const at63 = householdTax(r2027, {
      assessment: 'single',
      people: [person({ age: 63, drawdown: 20_000 })],
    })
    expect(at63.people[0]!.prsi).toBeCloseTo(20_000 * ((9 * 0.0435 + 3 * 0.045) / 12), 6)
    const at66 = householdTax(r2027, {
      assessment: 'single',
      people: [person({ age: 66, drawdown: 20_000 })],
    })
    expect(at66.people[0]!.prsi).toBe(0)
  })

  it('continues on earnings from 66 to 70 until State Pension is claimed', () => {
    const deferring = householdTax(r2027, {
      assessment: 'single',
      people: [person({ age: 67, employment: 40_000, receivingStatePension: false })],
    })
    expect(deferring.people[0]!.prsi).toBeGreaterThan(0)
    const claiming = householdTax(r2027, {
      assessment: 'single',
      people: [person({ age: 67, employment: 40_000, receivingStatePension: true })],
    })
    expect(claiming.people[0]!.prsi).toBe(0)
  })
})

describe('standard rate headroom', () => {
  it('is the unused single band', () => {
    const h = standardRateHeadroom(r2027, {
      assessment: 'single',
      people: [person({ drawdown: 40_000 })],
    })
    expect(h.total).toBe(6_500)
  })

  it('accounts for the married band growing with the lower income', () => {
    const h = standardRateHeadroom(r2027, {
      assessment: 'joint',
      people: [person({ drawdown: 30_000 }), person({ drawdown: 35_000 })],
    })
    expect(h.perPerson).toEqual([7_500, 20_500])
    expect(h.total).toBe(28_000)
  })
})

describe('State Pension', () => {
  it('pro-rates by total contributions like the DSP worked example', () => {
    // DSP: 1,817 contributions gives 87.35% of the maximum rate.
    expect(statePensionEntitlement(r2026, { paidYears: 1_817 / 52, creditedYears: 0 })).toBe(0.8735)
    // Citizens Information: 1,469 gives 70.62%.
    expect(statePensionEntitlement(r2026, { paidYears: 1_469 / 52, creditedYears: 0 })).toBe(0.7062)
  })

  it('needs ten years of paid contributions and caps credits at twenty years', () => {
    expect(statePensionEntitlement(r2026, { paidYears: 9, creditedYears: 30 })).toBe(0)
    expect(statePensionEntitlement(r2026, { paidYears: 15, creditedYears: 30 })).toBe(0.875)
    expect(statePensionEntitlement(r2026, { paidYears: 45, creditedYears: 0 })).toBe(1)
  })

  it('pays the deferred rates published for 2026', () => {
    const base = { entitlement: 1, livingAlone: false, qualifiedAdult: null }
    const at68 = statePensionAnnual(r2026, { ...base, age: 68, claimAge: 68 })
    expect(at68 / 52).toBeCloseTo(328.9, 6)
    const at70 = statePensionAnnual(r2026, { ...base, age: 70, claimAge: 70 })
    expect(at70 / 52).toBeCloseTo(363.9, 6)
    expect(statePensionAnnual(r2026, { ...base, age: 67, claimAge: 68 })).toBe(0)
  })

  it('adds the living alone and over-80 increases and a qualified adult', () => {
    const alone = statePensionAnnual(r2027, {
      age: 81,
      claimAge: 66,
      entitlement: 1,
      livingAlone: true,
      qualifiedAdult: null,
    })
    expect(alone / 52).toBeCloseTo(309.3 + 10 + 25, 6)
    const couple = statePensionAnnual(r2027, {
      age: 67,
      claimAge: 66,
      entitlement: 1,
      livingAlone: false,
      qualifiedAdult: { age: 66, weeklyIncome: 0 },
    })
    expect(couple / 52).toBeCloseTo(309.3 + 277.4, 6)
  })
})

describe('pension rules', () => {
  it('taxes lump sums on the lifetime bands', () => {
    expect(lumpSumTax(r2027, 300_000, 0)).toEqual({
      taxFree: 200_000,
      taxedAtStandardRate: 100_000,
      tax: 20_000,
      excessAsIncome: 0,
    })
    const second = lumpSumTax(r2027, 400_000, 150_000)
    expect(second.taxFree).toBe(50_000)
    expect(second.taxedAtStandardRate).toBe(300_000)
    expect(second.excessAsIncome).toBe(50_000)
  })

  it('sets the ARF minimum withdrawal by whole-year age and fund size', () => {
    expect(minimumDrawdownRate(r2027, 60, 500_000)).toBe(0)
    expect(minimumDrawdownRate(r2027, 61, 500_000)).toBe(0.04)
    expect(minimumDrawdownRate(r2027, 70, 500_000)).toBe(0.04)
    expect(minimumDrawdownRate(r2027, 71, 500_000)).toBe(0.05)
    expect(minimumDrawdownRate(r2027, 65, 2_500_000)).toBe(0.06)
  })

  it('limits relief by age band and the earnings cap', () => {
    expect(contributionReliefLimit(r2027, 45, 150_000)).toBe(28_750)
    expect(contributionReliefLimit(r2027, 29, 40_000)).toBe(6_000)
    expect(contributionReliefLimit(r2027, 61, 50_000)).toBe(20_000)
  })

  it('steps auto-enrolment rates up every three years', () => {
    expect(autoEnrolmentRates(2026)).toEqual({ employee: 0.015, employer: 0.015, state: 0.005 })
    expect(autoEnrolmentRates(2031)).toEqual({ employee: 0.03, employer: 0.03, state: 0.01 })
    expect(autoEnrolmentRates(2040)).toEqual({ employee: 0.06, employer: 0.06, state: 0.02 })
  })
})

describe('rules for future years', () => {
  it('indexes bands with inflation from the latest Budget', () => {
    const r2030 = rulesForYear(2030, noIndex)
    expect(r2030.incomeTax.band.single).toBeCloseTo(46_500 * 1.02 ** 3, 6)
    expect(r2030.statePension.contributoryWeekly).toBeCloseTo(309.3 * 1.02 ** 3, 6)
    expect(r2030.pensions.lumpSum.taxFreeLimit).toBe(200_000)
  })

  it('freezes bands when indexation is off', () => {
    const r2030 = rulesForYear(2030, { ...noIndex, indexTaxBands: false })
    expect(r2030.incomeTax.band.single).toBe(46_500)
  })

  it('follows the statutory SFT schedule, then earnings', () => {
    expect(rulesForYear(2028, noIndex).pensions.standardFundThreshold).toBe(2_600_000)
    expect(rulesForYear(2031, noIndex).pensions.standardFundThreshold).toBeCloseTo(
      2_800_000 * (1.02 * 1.01) ** 2,
      2,
    )
  })
})

describe('life expectancy', () => {
  it('reproduces CSO period life expectancy at 65 in the base year', () => {
    // Curtate expectation plus half a year, using 2016 mortality throughout.
    const expectation = (sex: 'male' | 'female') => {
      let p = 1
      let e = 0
      for (let a = 65; a < 106; a++) {
        p *= 1 - mortality(sex, a, 2016)
        e += p
      }
      return e + 0.5
    }
    expect(expectation('male')).toBeCloseTo(18.28, 1)
    expect(expectation('female')).toBeCloseTo(20.97, 1)
  })

  it('improves survival for later cohorts', () => {
    const now = survivalProbability('female', 40, 95, 2026)
    expect(now).toBeGreaterThan(0.25)
    expect(now).toBeLessThan(0.45)
    expect(survivalProbability('female', 40, 95, 2040)).toBeGreaterThan(now)
  })
})
