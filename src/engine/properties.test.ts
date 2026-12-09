import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { emptyPlan } from './factories'
import { project } from './projection'
import { ireland } from '@/jurisdictions/ie'
import {
  contributionReliefLimit,
  lumpSumTax,
  minimumDrawdownRate,
} from '@/jurisdictions/ie/pensions'
import { RULE_YEARS } from '@/jurisdictions/ie/rules'
import { statePensionAnnual, statePensionEntitlement } from '@/jurisdictions/ie/statePension'
import { householdTax } from '@/jurisdictions/ie/tax'

const rules2027 = RULE_YEARS[RULE_YEARS.length - 1]!

describe('Property-based domain invariants', () => {
  it('conserves lump sum amounts across tax bands and respects statutory caps', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 5_000_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (lumpSum, previous) => {
          const res = lumpSumTax(rules2027, lumpSum, previous)
          expect(res.taxFree).toBeGreaterThanOrEqual(0)
          expect(res.taxedAtStandardRate).toBeGreaterThanOrEqual(0)
          expect(res.excessAsIncome).toBeGreaterThanOrEqual(0)
          expect(res.tax).toBeGreaterThanOrEqual(0)
          expect(res.taxFree).toBeLessThanOrEqual(rules2027.pensions.lumpSum.taxFreeLimit + 1e-6)
          expect(res.taxedAtStandardRate).toBeLessThanOrEqual(
            rules2027.pensions.lumpSum.standardChargeableLimit -
              rules2027.pensions.lumpSum.taxFreeLimit +
              1e-6,
          )
          expect(res.taxFree + res.taxedAtStandardRate + res.excessAsIncome).toBeCloseTo(lumpSum, 5)
        },
      ),
    )
  })

  it('preserves lifetime lump sum additivity when splitting a draw into two parts', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 500_000, noNaN: true, noDefaultInfinity: true }),
        (first, second, prior) => {
          const combined = lumpSumTax(rules2027, first + second, prior)
          const a = lumpSumTax(rules2027, first, prior)
          const b = lumpSumTax(rules2027, second, prior + first)
          expect(a.taxFree + b.taxFree).toBeCloseTo(combined.taxFree, 4)
          expect(a.taxedAtStandardRate + b.taxedAtStandardRate).toBeCloseTo(
            combined.taxedAtStandardRate,
            4,
          )
          expect(a.tax + b.tax).toBeCloseTo(combined.tax, 4)
        },
      ),
    )
  })

  it('keeps State Pension entitlement within [0, 1] and monotonic in paid and credited years', () => {
    const minPaidYears = rules2027.statePension.minimumPaidContributions / 52
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 50 }),
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 20 }),
        fc.integer({ min: 0, max: 20 }),
        (paidYears, creditedYears, extraPaid, extraCredited) => {
          const base = statePensionEntitlement(rules2027, { paidYears, creditedYears })
          const morePaid = statePensionEntitlement(rules2027, {
            paidYears: paidYears + extraPaid,
            creditedYears,
          })
          const moreCredited = statePensionEntitlement(rules2027, {
            paidYears,
            creditedYears: creditedYears + extraCredited,
          })
          expect(base).toBeGreaterThanOrEqual(0)
          expect(base).toBeLessThanOrEqual(1)
          expect(morePaid).toBeGreaterThanOrEqual(base)
          expect(moreCredited).toBeGreaterThanOrEqual(base)
          if (paidYears < minPaidYears) expect(base).toBe(0)
        },
      ),
    )
  })

  it('keeps annual State Pension non-negative, zero before claim age, and monotonic in deferral', () => {
    const { pensionAge, latestClaimAge } = rules2027.statePension
    fc.assert(
      fc.property(
        fc.integer({ min: 60, max: 95 }),
        fc.integer({ min: pensionAge, max: latestClaimAge }),
        fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true }),
        fc.boolean(),
        (age, claimAge, entitlement, livingAlone) => {
          const annual = statePensionAnnual(rules2027, {
            age,
            claimAge,
            entitlement,
            livingAlone,
            qualifiedAdult: null,
          })
          expect(Number.isFinite(annual)).toBe(true)
          expect(annual).toBeGreaterThanOrEqual(0)
          if (age < claimAge || entitlement <= 0) {
            expect(annual).toBe(0)
          }
          if (age >= latestClaimAge && claimAge < latestClaimAge && entitlement > 0) {
            const deferred = statePensionAnnual(rules2027, {
              age,
              claimAge: claimAge + 1,
              entitlement,
              livingAlone,
              qualifiedAdult: null,
            })
            expect(deferred).toBeGreaterThanOrEqual(annual)
          }
        },
      ),
    )
  })

  it('keeps pension contribution relief limit monotonic in age and capped at the statutory earnings ceiling', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 18, max: 75 }),
        fc.integer({ min: 0, max: 25 }),
        fc.double({ min: 0, max: 500_000, noNaN: true, noDefaultInfinity: true }),
        (age, deltaAge, earnings) => {
          const base = contributionReliefLimit(rules2027, age, earnings)
          const older = contributionReliefLimit(rules2027, age + deltaAge, earnings)
          const atCap = contributionReliefLimit(
            rules2027,
            age,
            rules2027.pensions.reliefEarningsCap,
          )
          expect(base).toBeGreaterThanOrEqual(0)
          expect(older).toBeGreaterThanOrEqual(base)
          expect(base).toBeLessThanOrEqual(atCap + 1e-6)
        },
      ),
    )
  })

  it('keeps minimum ARF drawdown rate zero below age 61 and monotonic in age and fund size', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 50, max: 95 }),
        fc.double({ min: 0, max: 5_000_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (age, fund, extraFund) => {
          const rate = minimumDrawdownRate(rules2027, age, fund)
          const largerFundRate = minimumDrawdownRate(rules2027, age, fund + extraFund)
          const olderRate = minimumDrawdownRate(rules2027, age + 1, fund)
          expect(rate).toBeGreaterThanOrEqual(0)
          if (age - 1 < rules2027.pensions.imputedDistribution.fromWholeYearAge) {
            expect(rate).toBe(0)
          }
          expect(largerFundRate).toBeGreaterThanOrEqual(rate)
          expect(olderRate).toBeGreaterThanOrEqual(rate)
        },
      ),
    )
  })

  it('keeps household tax non-negative, bounded by gross income, and monotonic in employment income', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 22, max: 85 }),
        fc.double({ min: 0, max: 300_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 100_000, noNaN: true, noDefaultInfinity: true }),
        (age, salary, raise) => {
          const makeInput = (employment: number) => ({
            assessment: 'single' as const,
            people: [
              {
                age,
                employment,
                selfEmployment: 0,
                occupationalPension: 0,
                drawdown: 0,
                statePension: 0,
                lumpSumExcess: 0,
                relievableContributions: 0,
                receivingStatePension: false,
              },
            ],
          })
          const base = householdTax(rules2027, makeInput(salary))
          const higher = householdTax(rules2027, makeInput(salary + raise))
          const baseTotal = base.people.reduce((sum, p) => sum + p.incomeTax + p.usc + p.prsi, 0)
          const higherTotal = higher.people.reduce(
            (sum, p) => sum + p.incomeTax + p.usc + p.prsi,
            0,
          )
          for (const p of base.people) {
            expect(p.incomeTax).toBeGreaterThanOrEqual(0)
            expect(p.usc).toBeGreaterThanOrEqual(0)
            expect(p.prsi).toBeGreaterThanOrEqual(0)
          }
          expect(baseTotal).toBeLessThanOrEqual(salary + 1e-6)
          expect(higherTotal).toBeGreaterThanOrEqual(baseTotal - 1e-6)
        },
      ),
    )
  })

  it('produces finite, non-negative balances and monotonic deflators across randomized plans', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1965, max: 1998 }),
        fc.integer({ min: 55, max: 70 }),
        fc.integer({ min: 20_000, max: 180_000 }),
        fc.integer({ min: 15_000, max: 80_000 }),
        fc.integer({ min: 0, max: 400_000 }),
        (birthYear, retirementAge, salary, annualSpending, initialSavings) => {
          const plan = emptyPlan(2026)
          const person = plan.household.people[0]!
          person.birthYear = birthYear
          person.retirementAge = Math.max(retirementAge, plan.startYear - birthYear + 1)
          person.planToAge = Math.max(person.retirementAge + 10, 88)
          if (person.work.kind !== 'notWorking') {
            person.work.salary = salary
          }
          plan.spending.annual = annualSpending
          plan.savings.value = initialSavings

          const out = project(plan, ireland)
          expect(out.years.length).toBeGreaterThan(0)
          let prevDeflator = 0
          for (const row of out.years) {
            expect(Number.isFinite(row.deflator)).toBe(true)
            expect(row.deflator).toBeGreaterThanOrEqual(prevDeflator)
            prevDeflator = row.deflator
            expect(Number.isFinite(row.balances.savings)).toBe(true)
            expect(Number.isFinite(row.balances.pensions)).toBe(true)
            expect(row.balances.savings).toBeGreaterThanOrEqual(-1e-6)
            expect(row.balances.pensions).toBeGreaterThanOrEqual(-1e-6)
          }
        },
      ),
      { numRuns: 40 },
    )
  })
})
