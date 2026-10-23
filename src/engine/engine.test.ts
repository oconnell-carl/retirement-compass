import { describe, expect, it } from 'vitest'
import { ireland } from '@/jurisdictions/ie'
import { emptyPlan, newPension, newPerson } from './factories'
import { simulate } from './montecarlo'
import { project } from './projection'
import { extraSavingNeeded, retirementAgeChange, sustainableSpending } from './solvers'
import type { DefinedBenefitPension, PersonalPension, Plan, RiskProfileId } from './types'

const START = 2027

/** A plan with no inflation and no investment returns, so results are simple arithmetic. */
function flatPlan(edit: (plan: Plan) => void): Plan {
  const plan = emptyPlan(START)
  plan.assumptions.inflation = 0
  plan.assumptions.earningsGrowth = 0
  for (const id of Object.keys(plan.assumptions.riskProfiles) as RiskProfileId[]) {
    plan.assumptions.riskProfiles[id] = { return: 0, volatility: 0 }
  }
  plan.assumptions.drawdownCharge = 0
  plan.savings.taxOnGrowth = 0
  plan.household.people[0]!.work.realGrowth = 0
  plan.household.people[0]!.statePension.entitlement = 'none'
  edit(plan)
  return plan
}

describe('projection basics', () => {
  it('spends savings down year by year', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 65
      me.retirementAge = 65
      me.planToAge = 70
      p.savings.value = 100_000
      p.spending.annual = 10_000
    })
    const result = project(plan, ireland)
    expect(result.years).toHaveLength(6)
    expect(result.summary.success).toBe(true)
    expect(result.summary.endWealthReal).toBeCloseTo(40_000, 6)
  })

  it('reports the first year spending falls short', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 65
      me.retirementAge = 65
      me.planToAge = 70
      p.savings.value = 30_000
      p.spending.annual = 10_000
    })
    const result = project(plan, ireland)
    expect(result.summary.success).toBe(false)
    expect(result.summary.firstShortfallYear).toBe(START + 3)
    expect(result.summary.shortfallReal).toBeCloseTo(30_000, 6)
  })

  it('builds a pot from contributions, takes 25% tax-free and moves the rest to an ARF', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 40
      me.retirementAge = 65
      me.planToAge = 70
      const prsa = newPension('personal', 'p1', 'prsa') as PersonalPension
      prsa.monthlyContribution = 1_000
      prsa.annualCharge = 0
      p.pensions.push(prsa)
      p.spending.annual = 0
    })
    const result = project(plan, ireland)
    const drawn = result.milestones.find((m) => m.kind === 'drawPension')
    expect(drawn?.year).toBe(START + 25)
    expect(drawn?.amount).toBeCloseTo(300_000, 6)
    const at65 = result.years.find((y) => y.year === START + 25)!
    expect(at65.lumpSums).toBeCloseTo(75_000, 6)
    expect(at65.lumpSumTax).toBe(0)
    // 225,000 into the ARF, less the 4% minimum withdrawal once 61 for the whole year.
    expect(at65.people[0]!.drawdown).toBeCloseTo(9_000, 6)
  })

  it('shows the tax relief on contributions', () => {
    const plan = flatPlan((p) => {
      p.household.people[0]!.work.salary = 70_000
      const prsa = newPension('personal', 'p1') as PersonalPension
      prsa.monthlyContribution = 500
      p.pensions.push(prsa)
    })
    const summary = project(plan, ireland).contributions[0]!
    expect(summary.own).toBeCloseTo(6_000, 6)
    // Earnings of 70,000 put the whole contribution in the 40% band.
    expect(summary.taxRelief).toBeCloseTo(2_400, 6)
  })

  it('warns when contributions exceed the age-related relief limit', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 35
      me.work.salary = 40_000
      const prsa = newPension('personal', 'p1') as PersonalPension
      prsa.monthlyContribution = 1_000
      p.pensions.push(prsa)
    })
    const warning = project(plan, ireland).warnings.find(
      (w) => w.code === 'contributionsAboveReliefLimit',
    )
    expect(warning?.limit).toBeCloseTo(8_000, 6)
  })

  it('pays auto-enrolment contributions at the statutory rates', () => {
    const plan = flatPlan((p) => {
      p.household.people[0]!.work.salary = 50_000
      p.pensions.push(newPension('autoEnrolment', 'p1'))
    })
    const year = project(plan, ireland).years[0]!.people[0]!
    expect(year.ownContributions).toBeCloseTo(750, 6)
    expect(year.employerContributions).toBeCloseTo(750, 6)
    expect(year.stateContributions).toBeCloseTo(250, 6)
  })
})

describe('retirement income', () => {
  it('pays the full State Pension at 66 with a full record', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 66
      me.retirementAge = 66
      me.planToAge = 68
      me.statePension = { entitlement: 'own', paidYears: 40, creditedYears: 0, claimAge: 66 }
      p.spending.annual = 10_000
    })
    const year = project(plan, ireland).years[0]!
    // Living alone increase applies to a single person.
    expect(year.people[0]!.statePension).toBeCloseTo((309.3 + 25) * 52, 6)
  })

  it('pays a defined benefit pension and its lump sum at normal pension age', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 64
      me.retirementAge = 66
      me.planToAge = 70
      p.pensions.push(newPension('definedBenefit', 'p1'))
      p.spending.annual = 15_000
    })
    const result = project(plan, ireland)
    const at66 = result.years.find((y) => y.year === START + 2)!
    expect(at66.people[0]!.dbPension).toBeCloseTo(20_000, 6)
    expect(at66.lumpSums).toBeCloseTo(60_000, 6)
    expect(result.summary.success).toBe(true)
  })

  it('reduces a defined benefit pension taken early', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 62
      me.retirementAge = 62
      me.planToAge = 70
      const db = newPension('definedBenefit', 'p1') as DefinedBenefitPension
      db.startAge = 64
      db.statementLumpSum = 0
      p.pensions.push(db)
    })
    const at64 = project(plan, ireland).years.find((y) => y.year === START + 2)!
    expect(at64.people[0]!.dbPension).toBeCloseTo(20_000 * 0.96 ** 2, 6)
  })

  it('draws the ARF up to the 20% band before touching savings', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 67
      me.retirementAge = 65
      me.planToAge = 70
      me.statePension = { entitlement: 'own', paidYears: 40, creditedYears: 0, claimAge: 66 }
      const arf = newPension('drawdown', 'p1')
      if (arf.type === 'drawdown') arf.value = 600_000
      p.pensions.push(arf)
      p.savings.value = 200_000
      p.spending.annual = 60_000
    })
    const year = project(plan, ireland).years[0]!
    const sp = year.people[0]!.statePension
    // ARF draw fills the single band (46,500) after the State Pension.
    expect(year.people[0]!.drawdown).toBeCloseTo(46_500 - sp, 0)
    expect(year.gross.savings).toBeGreaterThan(0)
    expect(year.spent).toBeCloseTo(60_000, 0)
  })

  it('moves an ARF to the surviving spouse and cuts spending to the survivor share', () => {
    const plan = flatPlan((p) => {
      const me = p.household.people[0]!
      me.birthYear = START - 70
      me.retirementAge = 65
      me.planToAge = 72
      const partner = newPerson('p2', START, {
        birthYear: START - 70,
        retirementAge: 65,
        planToAge: 80,
        statePension: { entitlement: 'none', paidYears: 0, creditedYears: 0, claimAge: 66 },
      })
      partner.work.realGrowth = 0
      p.household.people.push(partner)
      p.household.married = true
      const arf = newPension('drawdown', 'p1')
      if (arf.type === 'drawdown') arf.value = 300_000
      p.pensions.push(arf)
      p.spending.annual = 20_000
    })
    const result = project(plan, ireland)
    const beforeDeath = result.years.find((y) => y.year === START + 2)!
    const afterDeath = result.years.find((y) => y.year === START + 3)!
    expect(beforeDeath.people[1]!.drawdownBalance).toBe(0)
    expect(afterDeath.people[0]!.alive).toBe(false)
    expect(afterDeath.people[1]!.drawdown).toBeGreaterThan(0)
    expect(afterDeath.spendingTarget).toBeCloseTo(14_000, 6)
  })
})

describe('simulation and solvers', () => {
  const typical = () => {
    const plan = emptyPlan(START)
    const me = plan.household.people[0]!
    me.birthYear = START - 45
    me.work.salary = 70_000
    me.retirementAge = 65
    const prsa = newPension('personal', 'p1') as PersonalPension
    prsa.value = 120_000
    prsa.monthlyContribution = 600
    plan.pensions.push(prsa)
    plan.spending.annual = 40_000
    return plan
  }

  it('is repeatable for a seed and matches the steady projection with no volatility', () => {
    const plan = typical()
    plan.assumptions.simulations = 200
    const a = simulate(plan, ireland, { seed: 7 })
    const b = simulate(plan, ireland, { seed: 7 })
    expect(a.successRate).toBe(b.successRate)
    expect(a.bands[10]!.p50).toBe(b.bands[10]!.p50)

    for (const id of Object.keys(plan.assumptions.riskProfiles) as RiskProfileId[]) {
      plan.assumptions.riskProfiles[id].volatility = 0
    }
    const steady = project(plan, ireland)
    const sim = simulate(plan, ireland, { runs: 20 })
    expect(sim.successRate).toBe(steady.summary.success ? 1 : 0)
    expect(sim.bands[20]!.p50).toBeCloseTo(steady.wealthReal[20]!, 6)
  })

  it('finds the highest spending the plan can fund', () => {
    const plan = typical()
    const max = sustainableSpending(plan, ireland)
    expect(max).toBeGreaterThan(10_000)
    const at = (annual: number) =>
      project({ ...plan, spending: { ...plan.spending, annual } }, ireland).summary.success
    expect(at(max)).toBe(true)
    expect(at(max + 200)).toBe(false)
  })

  it('finds a retirement age change and an extra saving amount that work', () => {
    const plan = typical()
    plan.spending.annual = sustainableSpending(plan, ireland) + 3_000
    expect(project(plan, ireland).summary.success).toBe(false)
    const change = retirementAgeChange(plan, ireland)
    expect(change).not.toBeNull()
    expect(change!).toBeGreaterThan(0)
    const extra = extraSavingNeeded(plan, ireland)
    expect(extra).not.toBeNull()
    expect(extra!).toBeGreaterThan(0)
  })
})
