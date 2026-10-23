/**
 * Irish income tax, USC and PRSI for a household in one tax year.
 *
 * Income tax is assessed jointly for married couples and civil partners, otherwise per person.
 * USC and PRSI are always per person. State Pension is liable to income tax only.
 */

import type {
  HouseholdTaxInput,
  HouseholdTaxResult,
  PersonTaxInput,
  PersonTaxResult,
  StandardRateHeadroom,
} from '@/engine/jurisdiction'
import { PRSI_RATE_BY_YEAR, type IeRules, type UscBand } from './rules'

export function prsiRate(year: number): number {
  const years = Object.keys(PRSI_RATE_BY_YEAR).map(Number)
  const first = Math.min(...years)
  const last = Math.max(...years)
  const key = Math.min(Math.max(year, first), last)
  return PRSI_RATE_BY_YEAR[key] ?? 0
}

/** Income liable to income tax, after pension contribution relief. */
export function taxableIncome(p: PersonTaxInput): number {
  const earnings = p.employment + p.selfEmployment
  const relief = Math.min(p.relievableContributions, earnings)
  return earnings - relief + p.occupationalPension + p.drawdown + p.statePension + p.lumpSumExcess
}

/** Income taxed under PAYE, which earns the employee tax credit. */
function payeIncome(p: PersonTaxInput): number {
  return p.employment + p.occupationalPension + p.drawdown + p.statePension
}

/** Income liable to USC. DSP payments are exempt and pension contributions are not relieved. */
export function uscIncome(p: PersonTaxInput): number {
  return p.employment + p.selfEmployment + p.occupationalPension + p.drawdown + p.lumpSumExcess
}

function taxOnBands(income: number, bands: readonly UscBand[]): number {
  let tax = 0
  let lower = 0
  for (const band of bands) {
    const upper = band.upTo ?? Infinity
    if (income <= lower) break
    tax += (Math.min(income, upper) - lower) * band.rate
    lower = upper
  }
  return tax
}

/** Income tax for one assessment unit: a single person, or a jointly assessed couple. */
function unitIncomeTax(rules: IeRules, people: PersonTaxInput[], joint: boolean, widowed: boolean) {
  const it = rules.incomeTax
  const taxable = people.map(taxableIncome)
  const total = taxable.reduce((a, b) => a + b, 0)
  if (total <= 0) return 0

  const band =
    joint && people.length === 2
      ? it.band.marriedOneIncome + Math.min(it.band.marriedSecondIncomeMax, Math.min(...taxable))
      : it.band.single
  const grossTax =
    it.standardRate * Math.min(total, band) + it.higherRate * Math.max(0, total - band)

  let credits = joint
    ? it.credits.personalMarried
    : widowed
      ? it.credits.personalWidowed
      : it.credits.personalSingle
  for (const p of people) {
    const employee = Math.min(
      it.credits.employee,
      it.employeeCreditMaxShareOfIncome * payeIncome(p),
    )
    const earned = Math.min(
      it.credits.earnedIncome,
      it.employeeCreditMaxShareOfIncome * p.selfEmployment,
    )
    // The employee and earned income credits together cannot exceed the employee credit.
    credits += Math.min(it.credits.employee, employee + earned)
  }
  const oldest = Math.max(...people.map((p) => p.age))
  if (oldest >= it.ageCreditFromAge) credits += joint ? it.credits.ageMarried : it.credits.ageSingle

  const normal = Math.max(0, grossTax - credits)

  // Exemption and marginal relief for people 65 and over (the elder spouse's age counts).
  if (oldest >= it.exemption.fromAge) {
    const limit = joint ? it.exemption.married : it.exemption.single
    if (total <= limit) return 0
    if (total < 2 * limit)
      return Math.min(normal, it.exemption.marginalReliefRate * (total - limit))
  }
  return normal
}

function usc(rules: IeRules, p: PersonTaxInput): number {
  const income = uscIncome(p)
  if (income <= rules.usc.exemptionThreshold) return 0
  const { reduced } = rules.usc
  const bands =
    p.age >= reduced.fromAge && income <= reduced.maxIncome ? reduced.bands : rules.usc.bands
  let tax = taxOnBands(income, bands)
  if (p.selfEmployment > rules.usc.surcharge.threshold) {
    tax += rules.usc.surcharge.rate * (p.selfEmployment - rules.usc.surcharge.threshold)
  }
  return tax
}

function prsi(rules: IeRules, p: PersonTaxInput): number {
  const rate = prsiRate(rules.year)
  const { prsi: r } = rules
  // Since 2024 people born from 1958 pay PRSI on earnings until they claim State Pension
  // (Contributory) or reach 70.
  const liableOnEarnings =
    p.age < rules.statePension.pensionAge || (p.age < r.upperAge && !p.receivingStatePension)

  let total = 0
  if (liableOnEarnings && p.employment > r.weeklyThreshold * 52) total += rate * p.employment

  // Class S covers self-employment and, under 66, ARF and vested PRSA withdrawals.
  const selfEmployment = liableOnEarnings ? p.selfEmployment : 0
  const classS = selfEmployment + (p.age < r.arfPrsiUntilAge ? p.drawdown : 0)
  if (classS >= r.selfEmployed.annualThreshold) {
    const due = rate * classS
    total += selfEmployment > 0 ? Math.max(due, r.selfEmployed.minimum) : due
  }
  return total
}

function grossIncome(p: PersonTaxInput): number {
  return (
    p.employment +
    p.selfEmployment +
    p.occupationalPension +
    p.drawdown +
    p.statePension +
    p.lumpSumExcess
  )
}

export function householdTax(rules: IeRules, input: HouseholdTaxInput): HouseholdTaxResult {
  const { people } = input
  const joint = input.assessment === 'joint' && people.length === 2

  // Joint income tax is shared out in proportion to each person's taxable income, for display.
  const incomeTax: number[] = []
  if (joint) {
    const tax = unitIncomeTax(rules, people, true, false)
    const taxable = people.map(taxableIncome)
    const total = taxable.reduce((a, b) => a + b, 0)
    for (const t of taxable) incomeTax.push(total > 0 ? (tax * t) / total : 0)
  } else {
    for (const p of people) {
      incomeTax.push(unitIncomeTax(rules, [p], false, input.assessment === 'widowed'))
    }
  }

  const results: PersonTaxResult[] = people.map((p, i) => {
    const it = incomeTax[i] ?? 0
    const u = usc(rules, p)
    const pr = prsi(rules, p)
    const gross = grossIncome(p)
    return { incomeTax: it, usc: u, prsi: pr, gross, net: gross - it - u - pr }
  })

  const total = results.reduce((s, r) => s + r.incomeTax + r.usc + r.prsi, 0)
  const gross = results.reduce((s, r) => s + r.gross, 0)
  return { people: results, total, gross, net: gross - total }
}

export function standardRateHeadroom(
  rules: IeRules,
  input: HouseholdTaxInput,
): StandardRateHeadroom {
  const { band } = rules.incomeTax
  const taxable = input.people.map(taxableIncome)

  if (input.assessment === 'joint' && taxable.length === 2) {
    const [a = 0, b = 0] = taxable
    const lowerIsA = a <= b
    const lo = lowerIsA ? a : b
    const hi = lowerIsA ? b : a
    if (lo >= band.marriedSecondIncomeMax) {
      // The full joint band is in play and either spouse can use what is left of it.
      const total = Math.max(0, band.marriedOneIncome + band.marriedSecondIncomeMax - lo - hi)
      return { perPerson: [total, total], total }
    }
    // The lower earner's extra band grows euro for euro with their income up to the cap.
    const roomLo = band.marriedSecondIncomeMax - lo
    const roomHi = Math.max(0, band.marriedOneIncome - hi)
    return {
      perPerson: lowerIsA ? [roomLo, roomHi] : [roomHi, roomLo],
      total: roomLo + roomHi,
    }
  }

  const perPerson = taxable.map((t) => Math.max(0, band.single - t))
  return { perPerson, total: perPerson.reduce((s, x) => s + x, 0) }
}
