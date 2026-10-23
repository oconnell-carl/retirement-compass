/**
 * Year-by-year projection of a household's pensions, savings, income, tax and spending.
 *
 * Steps are annual. Amounts are nominal inside the loop and converted to today's money for
 * results using the inflation assumption. Contributions and withdrawals are treated as
 * happening mid-year, so they get half a year of growth.
 *
 * Market returns come from one shock per year shared by every pot (a shock of 0 gives the
 * typical return). The steady projection uses no shocks; the Monte Carlo simulation feeds
 * random ones through the same code.
 */

import type {
  HouseholdTaxInput,
  HouseholdTaxResult,
  IndexationAssumptions,
  Jurisdiction,
  PersonTaxInput,
  TaxAssessment,
} from './jurisdiction'
import { autoEnrolmentLifecycleProfile, glidePathProfile, yearReturn } from './returns'
import type { DcPension, DefinedBenefitPension, Person, PersonId, Plan, RiskProfile } from './types'

/** Shortfalls smaller than this share of the year's spending are treated as rounding. */
const SHORTFALL_TOLERANCE = 0.005
/** A non-spouse inheriting an ARF or pension pot: taxed as the deceased's income, roughly 40%. */
const NON_SPOUSE_INHERITANCE_SHARE = 0.6

const zeros = (length: number): number[] => Array.from({ length }, () => 0)
const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0)
const incomeTaxOf = (r: HouseholdTaxResult): number =>
  r.people.reduce((total, p) => total + p.incomeTax, 0)

export type Phase = 'working' | 'partlyRetired' | 'retired'

export interface PersonYear {
  id: PersonId
  age: number
  alive: boolean
  working: boolean
  earnings: number
  statePension: number
  dbPension: number
  drawdown: number
  tax: number
  ownContributions: number
  employerContributions: number
  stateContributions: number
  drawdownBalance: number
}

export interface IncomeSources {
  earnings: number
  statePension: number
  dbPension: number
  drawdown: number
  savings: number
}

export interface YearRow {
  year: number
  /** Divide a nominal amount by this to get today's money. */
  deflator: number
  phase: Phase
  people: PersonYear[]
  spendingTarget: number
  spent: number
  shortfall: number
  gross: IncomeSources
  /** Spending money by source after tax. Tax is shared across taxable sources pro rata. */
  net: IncomeSources
  tax: number
  lumpSums: number
  lumpSumTax: number
  chargeableExcessTax: number
  toSavings: number
  balances: { pensions: number; drawdown: number; savings: number; total: number }
}

export type MilestoneKind =
  | 'retire'
  | 'drawPension'
  | 'dbPension'
  | 'statePension'
  | 'arfMinimumRises'
  | 'savingsRunOut'
  | 'pensionsRunOut'
  | 'firstShortfall'
  | 'death'

export interface Milestone {
  year: number
  kind: MilestoneKind
  personId: PersonId | null
  pensionId: string | null
  amount: number | null
}

export type WarningCode =
  | 'contributionsAboveReliefLimit'
  | 'noStatePensionEntitlement'
  | 'standardFundThresholdExceeded'
  | 'lumpSumTaxed'
  | 'autoEnrolmentLumpSum'
  | 'pensionNotAccessible'
  | 'unfundedExpense'

export interface PlanWarning {
  code: WarningCode
  personId: PersonId | null
  pensionId: string | null
  year: number | null
  amount: number | null
  limit: number | null
}

export interface ContributionSummary {
  personId: PersonId
  own: number
  taxRelief: number
  employer: number
  state: number
  reliefLimit: number
}

export interface ProjectionSummary {
  /** Spending is met every year to the end of the plan. */
  success: boolean
  firstShortfallYear: number | null
  /** Unmet spending over the whole plan, today's money. */
  shortfallReal: number
  spendingStartYear: number | null
  /** Pension pots and savings when spending starts, today's money. */
  wealthAtSpendingStartReal: number
  endWealthReal: number
  lifetimeTaxReal: number
}

export interface Projection {
  startYear: number
  years: YearRow[]
  /** Pots and savings at the end of each year, today's money. */
  wealthReal: number[]
  shortfallReal: number[]
  milestones: Milestone[]
  warnings: PlanWarning[]
  contributions: ContributionSummary[]
  summary: ProjectionSummary
}

export interface ProjectOptions<R> {
  /** One standard normal shock per year. Missing or zero means typical returns. */
  shocks?: ArrayLike<number>
  /** Record full year rows (off for Monte Carlo runs). */
  detail?: boolean
  /** Rules per projection year, from `rulesByYear`, to avoid rebuilding them for every run. */
  rules?: R[]
}

interface PersonState {
  person: Person
  index: number
  alive: boolean
  claimingStatePension: boolean
  entitlement: number
  paidYears: number
  previousLumpSums: number
  sftUsed: number
  drawdown: number
  lastMinimumRate: number
}

interface DcState {
  pension: DcPension
  owner: PersonState
  balance: number
  vested: boolean
  warnedAccess: boolean
}

interface DbState {
  pension: DefinedBenefitPension
  owner: PersonState
  payee: PersonState
  amount: number
  lumpSum: number
  serviceYears: number
  leftScheme: boolean
  startedYear: number | null
}

export function projectionYears(plan: Plan): number {
  let n = 1
  for (const p of plan.household.people) {
    n = Math.max(n, p.planToAge - (plan.startYear - p.birthYear) + 1)
  }
  return n
}

export function indexationOf(plan: Plan): IndexationAssumptions {
  const a = plan.assumptions
  return {
    inflation: a.inflation,
    earningsGrowth: a.earningsGrowth,
    statePensionRealGrowth: a.statePensionRealGrowth,
    indexTaxBands: a.indexTaxBands,
  }
}

export function rulesByYear<R>(plan: Plan, jurisdiction: Jurisdiction<R>): R[] {
  const ix = indexationOf(plan)
  return Array.from({ length: projectionYears(plan) }, (_, i) =>
    jurisdiction.rulesForYear(plan.startYear + i, ix),
  )
}

/** Age at which a DC pot is drawn, after applying access rules. */
export function dcDrawAge<R>(
  pension: DcPension,
  owner: Person,
  rules: R,
  j: Jurisdiction<R>,
): number {
  if (pension.type === 'autoEnrolment') return j.autoEnrolmentPayoutAge(rules)
  const wanted = pension.drawFromAge ?? owner.retirementAge
  const leftWork = owner.work.kind === 'notWorking' || wanted >= owner.retirementAge
  const access = j.pensionAccessAge(
    rules,
    pension.type,
    pension.type === 'personal' ? pension.product : null,
    leftWork,
  )
  return Math.min(Math.max(wanted, access), j.latestVestingAge(rules))
}

export function dbStartAge(pension: DefinedBenefitPension, owner: Person): number {
  return pension.startAge ?? Math.max(pension.normalPensionAge, owner.retirementAge)
}

/**
 * Smallest extra gross amount whose net value reaches `target`, up to `cap`. The net value
 * is piecewise linear in the gross amount, so regula falsi converges in a few steps.
 */
function solveGross(target: number, cap: number, gain: (gross: number) => number): number {
  if (target <= 0 || cap <= 0) return 0
  const atCap = gain(cap)
  if (atCap <= target) return cap
  let lo = 0
  let fLo = 0
  let hi = cap
  let fHi = atCap
  let x = cap
  for (let k = 0; k < 12; k++) {
    x = lo + ((target - fLo) * (hi - lo)) / (fHi - fLo)
    const fx = gain(x)
    if (Math.abs(fx - target) < 0.5) return x
    if (fx < target) {
      lo = x
      fLo = fx
    } else {
      hi = x
      fHi = fx
    }
  }
  return hi
}

export function project<R>(
  plan: Plan,
  j: Jurisdiction<R>,
  options: ProjectOptions<R> = {},
): Projection {
  const a = plan.assumptions
  const detail = options.detail ?? true
  const shocks = options.shocks
  const n = projectionYears(plan)
  const rulesArr = options.rules ?? rulesByYear(plan, j)
  const infl = a.inflation

  const people: PersonState[] = plan.household.people.map((person, index) => ({
    person,
    index,
    alive: true,
    claimingStatePension: false,
    entitlement: 0,
    paidYears: person.statePension.paidYears,
    previousLumpSums: 0,
    sftUsed: 0,
    drawdown: 0,
    lastMinimumRate: 0,
  }))
  const byId = new Map(people.map((s) => [s.person.id, s]))
  const originallyCouple = people.length === 2
  const married = plan.household.married && originallyCouple

  const dcs: DcState[] = []
  const dbs: DbState[] = []
  for (const pension of plan.pensions) {
    const owner = byId.get(pension.owner)
    if (!owner) continue
    if (pension.type === 'drawdown') {
      owner.drawdown += pension.value
    } else if (pension.type === 'definedBenefit') {
      const fromStatement = pension.method === 'statement'
      dbs.push({
        pension,
        owner,
        payee: owner,
        amount: fromStatement ? pension.statementPension : pension.accruedPension,
        lumpSum: fromStatement ? pension.statementLumpSum : pension.accruedLumpSum,
        serviceYears: pension.serviceYears,
        leftScheme: !pension.stillAccruing,
        startedYear: null,
      })
    } else {
      dcs.push({ pension, owner, balance: pension.value, vested: false, warnedAccess: false })
    }
  }
  let savings = plan.savings.value

  const years: YearRow[] = []
  const wealthReal: number[] = []
  const shortfallReal: number[] = []
  const milestones: Milestone[] = []
  const warnings: PlanWarning[] = []
  const contributions: ContributionSummary[] = []

  let firstShortfallYear: number | null = null
  let spendingStartYear: number | null = null
  let wealthAtSpendingStartReal = 0
  let totalShortfallReal = 0
  let lifetimeTaxReal = 0
  let hadSavings = savings > 0
  let hadDrawdown = false

  const milestone = (
    year: number,
    kind: MilestoneKind,
    personId: PersonId | null = null,
    pensionId: string | null = null,
    amount: number | null = null,
  ) => milestones.push({ year, kind, personId, pensionId, amount })
  const warn = (w: Partial<PlanWarning> & { code: WarningCode }) =>
    warnings.push({ personId: null, pensionId: null, year: null, amount: null, limit: null, ...w })

  const revaluation = (p: DefinedBenefitPension) =>
    p.indexation === 'cpi' ? 1 + infl : p.indexation === 'fixed' ? 1 + p.fixedIndexation : 1

  for (let i = 0; i < n; i++) {
    const year = plan.startYear + i
    const rules = rulesArr[i]!
    const deflator = (1 + infl) ** i
    const shock = shocks ? (shocks[i] ?? 0) : 0
    const ageOf = (s: PersonState) => year - s.person.birthYear

    // Deaths happen at the end of the year a person reaches their plan-to age.
    for (const s of people) {
      if (!s.alive || ageOf(s) <= s.person.planToAge) continue
      s.alive = false
      milestone(year - 1, 'death', s.person.id)
      const survivor = people.find((o) => o !== s && o.alive && ageOf(o) <= o.person.planToAge)
      if (!survivor) continue
      const inherit = (amount: number) => {
        if (married) survivor.drawdown += amount
        else savings += amount * NON_SPOUSE_INHERITANCE_SHARE
      }
      inherit(s.drawdown)
      s.drawdown = 0
      for (const dc of dcs) {
        if (dc.owner === s && !dc.vested) {
          inherit(dc.balance)
          dc.balance = 0
          dc.vested = true
        }
      }
      for (const db of dbs) {
        if (db.payee !== s) continue
        db.amount *= db.pension.spouseShare
        db.lumpSum = 0
        db.payee = survivor
        if (db.startedYear === null) db.startedYear = year
      }
    }

    const alive = people.filter((s) => s.alive)
    if (alive.length === 0) break

    const isEarner = (s: PersonState) => s.person.work.kind !== 'notWorking'
    const isRetired = (s: PersonState) => ageOf(s) >= s.person.retirementAge
    const isWorking = (s: PersonState) => s.alive && isEarner(s) && !isRetired(s)
    const earners = alive.filter(isEarner)
    const spendingActive = earners.length === 0 || earners.some(isRetired)
    const someoneWorking = alive.some(isWorking)
    const phase: Phase = !spendingActive ? 'working' : someoneWorking ? 'partlyRetired' : 'retired'

    for (const s of earners) {
      if (ageOf(s) === s.person.retirementAge) milestone(year, 'retire', s.person.id)
    }

    // Per-person figures for the year, indexed like `people`.
    const k = people.length
    const earnings = zeros(k)
    const selfEmployment = zeros(k)
    const relievable = zeros(k)
    const ownContrib = zeros(k)
    const employerContrib = zeros(k)
    const stateContrib = zeros(k)
    const statePension = zeros(k)
    const dbIncome = zeros(k)
    const minDraw = zeros(k)
    const capitalIncome = zeros(k)
    const lumpExcess = zeros(k)

    let savingsIn = 0
    let savingsOut = 0
    let expenses = 0
    let lumpSums = 0
    let lumpSumTax = 0
    let cet = 0

    // Pay.
    for (const s of alive) {
      const p = s.person
      const age = ageOf(s)
      let pay = 0
      if (isWorking(s)) pay = p.work.salary * deflator * (1 + p.work.realGrowth) ** i
      else if (isRetired(s) && p.partTime && age <= p.partTime.untilAge) {
        pay = p.partTime.income * deflator
      }
      if (pay > 0) {
        if (p.work.kind === 'selfEmployed') selfEmployment[s.index] = pay
        else earnings[s.index] = pay
        if (!s.claimingStatePension) s.paidYears += 1
      }
    }

    // One-off events.
    const topUps = new Map<string, number>()
    for (const e of plan.events) {
      if (e.year !== year) continue
      const amount = e.amount * deflator
      if (e.kind === 'windfall') savingsIn += amount
      else if (e.kind === 'expense') expenses += amount
      else if (e.pensionId) topUps.set(e.pensionId, (topUps.get(e.pensionId) ?? 0) + amount)
    }

    // Contributions into pots that are still building up.
    const dcContrib = new Map<DcState, number>()
    for (const dc of dcs) {
      if (dc.vested || !dc.owner.alive) continue
      const s = dc.owner
      const p = s.person
      const payIndex = deflator * (1 + p.work.realGrowth) ** i
      const salary = isWorking(s) ? p.work.salary * payIndex : 0
      let own = 0
      let employer = 0
      let state = 0
      if (salary > 0) {
        const pen = dc.pension
        if (pen.type === 'personal') {
          own = pen.monthlyContribution * 12 * payIndex
          employer = pen.employerMonthly * 12 * payIndex
        } else if (pen.type === 'workplace') {
          own = pen.employeeShare * salary + pen.avcMonthly * 12 * payIndex
          employer = pen.employerShare * salary
        } else if (
          pen.contributing &&
          p.work.kind === 'employee' &&
          ageOf(s) < j.autoEnrolmentPayoutAge(rules)
        ) {
          const rates = j.autoEnrolmentRates(year)
          const base = Math.min(salary, j.autoEnrolmentEarningsCap(rules))
          own = rates.employee * base
          employer = rates.employer * base
          state = rates.state * base
        }
      }
      const topUp = topUps.get(dc.pension.id) ?? 0
      ownContrib[s.index]! += own
      employerContrib[s.index]! += employer
      stateContrib[s.index]! += state
      // Auto-enrolment gets a State top-up instead of tax relief.
      if (dc.pension.type !== 'autoEnrolment') relievable[s.index]! += own + topUp
      dcContrib.set(dc, own + employer + state + topUp)
      topUps.delete(dc.pension.id)
    }
    // Top-ups into pots already being drawn go to savings instead.
    for (const amount of topUps.values()) savingsIn += amount

    const reliefLimits = people.map((s) =>
      j.contributionReliefLimit(rules, ageOf(s), earnings[s.index]! + selfEmployment[s.index]!),
    )
    const relieved = people.map((s) => Math.min(relievable[s.index]!, reliefLimits[s.index]!))
    if (i === 0) {
      for (const s of alive) {
        if (relievable[s.index]! > reliefLimits[s.index]! + 1) {
          warn({
            code: 'contributionsAboveReliefLimit',
            personId: s.person.id,
            year,
            amount: relievable[s.index]!,
            limit: reliefLimits[s.index]!,
          })
        }
      }
    }

    // Defined benefit: revalue, build up, and start paying.
    for (const db of dbs) {
      const pen = db.pension
      const s = db.owner
      if (db.startedYear !== null) {
        if (year > db.startedYear) db.amount *= revaluation(pen)
        if (db.payee.alive) dbIncome[db.payee.index]! += db.amount
        continue
      }
      if (!s.alive) continue
      if (i > 0 && !(pen.method === 'finalSalary' && !db.leftScheme)) {
        const f = revaluation(pen)
        db.amount *= f
        db.lumpSum *= f
      }
      if (!db.leftScheme) {
        if (isWorking(s)) {
          const pay = s.person.work.salary * deflator * (1 + s.person.work.realGrowth) ** i
          if (pen.method === 'singleScheme') {
            const accrual = j.careerAverageAccrual(rules, pay)
            db.amount += accrual.pension
            db.lumpSum += accrual.lumpSum
          } else if (pen.method === 'finalSalary') {
            if (i > 0) db.serviceYears += 1
            const offset = pen.coordinated ? j.dbCoordinationOffset(rules) : 0
            db.amount = pen.pensionFraction * db.serviceYears * Math.max(0, pay - offset)
            db.lumpSum = pen.lumpSumFraction * db.serviceYears * pay
          }
        } else {
          db.leftScheme = true
        }
      }
      const startAge = dbStartAge(pen, s.person)
      if (ageOf(s) < startAge) continue
      if (i === 0 && ageOf(s) > startAge) {
        // Already in payment when the plan starts: no lump sum or threshold test now.
        db.lumpSum = 0
        db.startedYear = year
        dbIncome[s.index]! += db.amount
        continue
      }

      const early = Math.max(0, pen.normalPensionAge - startAge)
      const reduction = (1 - pen.earlyReductionPerYear) ** early
      let pension = db.amount * reduction
      let lump = db.lumpSum * reduction
      // Benefit crystallisation against the Standard Fund Threshold.
      const value = pension * j.dbValuationFactor(rules, ageOf(s)) + lump
      const excess = Math.max(0, s.sftUsed + value - j.standardFundThreshold(rules))
      s.sftUsed += value
      if (excess > 0) {
        const charge = excess * j.chargeableExcessTaxRate(rules)
        cet += charge
        const fromLump = Math.min(lump, charge)
        lump -= fromLump
        pension -= (charge - fromLump) / j.dbValuationFactor(rules, ageOf(s))
        warn({
          code: 'standardFundThresholdExceeded',
          personId: s.person.id,
          pensionId: pen.id,
          year,
          amount: excess,
        })
      }
      if (lump > 0) {
        const lt = j.lumpSumTax(rules, lump, s.previousLumpSums)
        s.previousLumpSums += lump
        lumpSums += lump
        lumpSumTax += lt.tax
        savingsIn += lump - lt.tax - lt.excessAsIncome
        lumpExcess[s.index]! += lt.excessAsIncome
        if (lt.tax + lt.excessAsIncome > 0) {
          warn({
            code: 'lumpSumTaxed',
            personId: s.person.id,
            pensionId: pen.id,
            year,
            amount: lump,
          })
        }
      }
      db.amount = Math.max(0, pension)
      db.lumpSum = 0
      db.startedYear = year
      dbIncome[s.index]! += db.amount
      milestone(year, 'dbPension', s.person.id, pen.id, db.amount)
    }

    // Defined contribution pots: take the lump sum and move the rest into drawdown.
    for (const dc of dcs) {
      if (dc.vested || !dc.owner.alive) continue
      const s = dc.owner
      const drawAge = dcDrawAge(dc.pension, s.person, rules, j)
      if (spendingActive && !dc.warnedAccess && isRetired(s) && ageOf(s) < drawAge) {
        dc.warnedAccess = true
        warn({
          code: 'pensionNotAccessible',
          personId: s.person.id,
          pensionId: dc.pension.id,
          year,
          amount: drawAge,
        })
      }
      if (ageOf(s) < drawAge) continue

      let value = dc.balance
      const excess = Math.max(0, s.sftUsed + value - j.standardFundThreshold(rules))
      s.sftUsed += value
      if (excess > 0) {
        const charge = excess * j.chargeableExcessTaxRate(rules)
        cet += charge
        value -= charge
        warn({
          code: 'standardFundThresholdExceeded',
          personId: s.person.id,
          pensionId: dc.pension.id,
          year,
          amount: excess,
        })
      }
      const lump = dc.pension.takeLumpSum ? value * j.maxLumpSumShare(rules) : 0
      if (lump > 0) {
        const lt = j.lumpSumTax(rules, lump, s.previousLumpSums)
        s.previousLumpSums += lump
        lumpSums += lump
        lumpSumTax += lt.tax
        savingsIn += lump - lt.tax - lt.excessAsIncome
        lumpExcess[s.index]! += lt.excessAsIncome
        if (lt.tax + lt.excessAsIncome > 0) {
          warn({
            code: 'lumpSumTaxed',
            personId: s.person.id,
            pensionId: dc.pension.id,
            year,
            amount: lump,
          })
        }
      }
      const rest = value - lump
      if (dc.pension.type === 'autoEnrolment' && dc.pension.payout === 'lumpSum') {
        capitalIncome[s.index]! += rest
        warn({
          code: 'autoEnrolmentLumpSum',
          personId: s.person.id,
          pensionId: dc.pension.id,
          year,
          amount: rest,
        })
      } else {
        s.drawdown += rest
      }
      dc.balance = 0
      dc.vested = true
      milestone(year, 'drawPension', s.person.id, dc.pension.id, value)
    }

    // State Pension.
    for (const s of alive) {
      const sp = s.person.statePension
      const age = ageOf(s)
      if (sp.entitlement !== 'own' || age < Math.max(sp.claimAge, j.statePensionAge)) continue
      if (!s.claimingStatePension) {
        s.claimingStatePension = true
        s.entitlement = j.statePensionEntitlement(rules, {
          paidYears: s.paidYears,
          creditedYears: sp.creditedYears,
        })
        if (s.entitlement === 0)
          warn({ code: 'noStatePensionEntitlement', personId: s.person.id, year })
        else milestone(year, 'statePension', s.person.id)
      }
      const partner = alive.find((o) => o !== s)
      const qualifiedAdult =
        partner && partner.person.statePension.entitlement === 'qualifiedAdult'
          ? {
              age: ageOf(partner),
              weeklyIncome:
                (earnings[partner.index]! +
                  selfEmployment[partner.index]! +
                  dbIncome[partner.index]!) /
                52,
            }
          : null
      statePension[s.index] = j.statePensionAnnual(rules, {
        age,
        claimAge: sp.claimAge,
        entitlement: s.entitlement,
        livingAlone: alive.length === 1,
        qualifiedAdult,
      })
    }

    // Minimum drawdown from ARFs (the imputed distribution).
    for (const s of alive) {
      if (s.drawdown <= 0) continue
      hadDrawdown = true
      const rate = j.minimumDrawdownRate(rules, ageOf(s), s.drawdown)
      if (rate > s.lastMinimumRate && s.lastMinimumRate > 0) {
        milestone(year, 'arfMinimumRises', s.person.id, null, rate)
      }
      s.lastMinimumRate = rate
      minDraw[s.index] = s.drawdown * rate
    }

    // Tax for the year, with extra drawdown solved for below.
    const assessment: TaxAssessment =
      married && alive.length === 2 ? 'joint' : married && alive.length === 1 ? 'widowed' : 'single'
    const taxPeople: PersonTaxInput[] = alive.map((s) => ({
      age: ageOf(s),
      employment: earnings[s.index]!,
      selfEmployment: selfEmployment[s.index]!,
      relievableContributions: relieved[s.index]!,
      occupationalPension: dbIncome[s.index]!,
      drawdown: minDraw[s.index]! + capitalIncome[s.index]!,
      statePension: statePension[s.index]!,
      lumpSumExcess: lumpExcess[s.index]!,
      receivingStatePension: s.claimingStatePension,
    }))
    const taxInput: HouseholdTaxInput = { assessment, people: taxPeople }
    const baseDraw = taxPeople.map((t) => t.drawdown)
    const extra = zeros(alive.length)
    const netWith = (add: number[]): number => {
      for (let m = 0; m < taxPeople.length; m++) taxPeople[m]!.drawdown = baseDraw[m]! + add[m]!
      return j.householdTax(rules, taxInput).net
    }

    const baseNet = netWith(extra)
    // Lump sum excess and auto-enrolment payouts are capital: their after-tax value is saved.
    let capitalNet = 0
    if (capitalIncome.some((x) => x > 0) || lumpExcess.some((x) => x > 0)) {
      const withCapital = baseDraw.slice()
      const excess = taxPeople.map((t) => t.lumpSumExcess)
      alive.forEach((s, m) => {
        baseDraw[m] = minDraw[s.index]!
        taxPeople[m]!.lumpSumExcess = 0
      })
      const netWithoutCapital = netWith(extra)
      alive.forEach((_, m) => {
        baseDraw[m] = withCapital[m]!
        taxPeople[m]!.lumpSumExcess = excess[m]!
      })
      capitalNet = baseNet - netWithoutCapital
      savingsIn += capitalNet
    }

    const ownTotal = sum(ownContrib)
    const spendable = baseNet - capitalNet - ownTotal
    const multiplierLater = (() => {
      const later = plan.spending.laterLife
      if (!later) return 1
      const oldest = Math.max(...alive.map(ageOf))
      return oldest >= later.fromAge ? 1 + later.change : 1
    })()
    const survivorFactor = originallyCouple && alive.length === 1 ? plan.spending.survivorShare : 1
    const spendingTarget = spendingActive
      ? plan.spending.annual * deflator * multiplierLater * survivorFactor
      : 0

    let fromSavings = 0
    let shortfall = 0
    let spent = 0
    const minDrawTotal = sum(minDraw)

    if (!spendingActive) {
      // Still working: monthly saving continues and any non-pay income is saved.
      savingsIn += plan.savings.monthly * 12 * deflator
      const gross = taxPeople.reduce((total, t) => total + t.employment + t.selfEmployment, 0)
      const otherGross = sum(statePension) + sum(dbIncome) + minDrawTotal
      const totalGross = gross + otherGross
      const avgTax = totalGross > 0 ? (totalGross - baseNet) / totalGross : 0
      savingsIn += otherGross * (1 - avgTax)
      const available = savings + savingsIn - savingsOut
      const paid = Math.min(expenses, Math.max(0, available))
      savingsOut += paid
      if (expenses - paid > 1) warn({ code: 'unfundedExpense', year, amount: expenses - paid })
    } else {
      const need = spendingTarget + expenses
      let remaining = need - spendable
      if (remaining <= 0) {
        // Spending is covered. Surplus from a working partner's pay is assumed to be spent.
        const surplus = -remaining
        savingsIn += someoneWorking ? Math.min(surplus, minDrawTotal) : surplus
        spent = need
      } else {
        const available = alive.map((s) => Math.max(0, s.drawdown - minDraw[s.index]!))
        let currentNet = baseNet

        // 1. Drawdown up to the top of the standard rate band.
        const head = j.standardRateHeadroom(rules, taxInput)
        const caps = available.map((av, m) => Math.min(av, head.perPerson[m] ?? 0))
        const capSum = sum(caps)
        const capTotal = Math.min(head.total, capSum)
        if (capTotal > 0) {
          const alloc = (g: number) => caps.map((c, m) => extra[m]! + (g * c) / capSum)
          const g = solveGross(remaining, capTotal, (x) => netWith(alloc(x)) - currentNet)
          alloc(g).forEach((v, m) => (extra[m] = v))
          const next = netWith(extra)
          remaining -= next - currentNet
          currentNet = next
        }

        // 2. Savings, which are already taxed.
        if (remaining > 0) {
          fromSavings = Math.min(remaining, Math.max(0, savings + savingsIn - savingsOut))
          remaining -= fromSavings
        }

        // 3. More drawdown at the higher rate.
        if (remaining > 0) {
          const left = available.map((av, m) => Math.max(0, av - extra[m]!))
          const leftSum = sum(left)
          if (leftSum > 0) {
            const alloc = (g: number) => left.map((l, m) => extra[m]! + (g * l) / leftSum)
            const g = solveGross(remaining, leftSum, (x) => netWith(alloc(x)) - currentNet)
            alloc(g).forEach((v, m) => (extra[m] = v))
            const next = netWith(extra)
            remaining -= next - currentNet
            currentNet = next
          }
        }

        shortfall = Math.max(0, remaining)
        spent = need - shortfall
      }
    }

    netWith(extra)
    const taxResult: HouseholdTaxResult = j.householdTax(rules, taxInput)
    const taxTotal = taxResult.total

    // Growth and withdrawals.
    for (const dc of dcs) {
      if (dc.vested) continue
      const s = dc.owner
      const pen = dc.pension
      let profile: RiskProfile
      if (pen.investment !== 'default') profile = a.riskProfiles[pen.investment]
      else if (pen.type === 'autoEnrolment') {
        profile = autoEnrolmentLifecycleProfile(a, j.autoEnrolmentPayoutAge(rules) - ageOf(s))
      } else profile = glidePathProfile(a, dcDrawAge(pen, s.person, rules, j) - ageOf(s))
      const r = yearReturn(profile, shock) - pen.annualCharge
      dc.balance = Math.max(0, dc.balance * (1 + r) + (dcContrib.get(dc) ?? 0) * (1 + r / 2))
    }

    const drawdownReturn =
      yearReturn(a.riskProfiles[a.investment.inRetirement], shock) - a.drawdownCharge
    const draws = zeros(k)
    alive.forEach((s, m) => {
      const draw = Math.min(s.drawdown, minDraw[s.index]! + extra[m]!)
      draws[s.index] = draw
      s.drawdown = Math.max(0, s.drawdown * (1 + drawdownReturn) - draw * (1 + drawdownReturn / 2))
    })

    const savingsGrowth = yearReturn(a.riskProfiles[plan.savings.investment], shock)
    const savingsReturn =
      savingsGrowth > 0 ? savingsGrowth * (1 - plan.savings.taxOnGrowth) : savingsGrowth
    const savingsFlow = savingsIn - savingsOut - fromSavings
    savings = Math.max(0, savings * (1 + savingsReturn) + savingsFlow * (1 + savingsReturn / 2))

    const pensionsTotal = dcs.reduce((total, dc) => total + (dc.vested ? 0 : dc.balance), 0)
    const drawdownTotal = people.reduce((total, s) => total + (s.alive ? s.drawdown : 0), 0)
    const total = pensionsTotal + drawdownTotal + savings

    if (spendingActive && spendingStartYear === null) {
      spendingStartYear = year
      wealthAtSpendingStartReal = total / deflator
    }
    if (hadSavings && savings < 1 && spendingActive) {
      milestone(year, 'savingsRunOut')
      hadSavings = false
    } else if (savings >= 1) hadSavings = true
    if (hadDrawdown && drawdownTotal < 1 && pensionsTotal < 1) {
      milestone(year, 'pensionsRunOut')
      hadDrawdown = false
    }

    const need = spendingTarget + (spendingActive ? expenses : 0)
    const counted = shortfall > SHORTFALL_TOLERANCE * need ? shortfall : 0
    if (counted > 0 && firstShortfallYear === null) {
      firstShortfallYear = year
      milestone(year, 'firstShortfall', null, null, counted)
    }
    totalShortfallReal += counted / deflator
    lifetimeTaxReal += (taxTotal + lumpSumTax + cet) / deflator
    wealthReal.push(total / deflator)
    shortfallReal.push(counted / deflator)

    if (i === 0) {
      const withRelief = incomeTaxOf(taxResult)
      for (const s of alive) {
        const m = alive.indexOf(s)
        const own = ownContrib[s.index]!
        if (own <= 0 && employerContrib[s.index]! <= 0) continue
        const t = taxPeople[m]!
        const keep = t.relievableContributions
        t.relievableContributions = 0
        const withoutRelief = incomeTaxOf(j.householdTax(rules, taxInput))
        t.relievableContributions = keep
        contributions.push({
          personId: s.person.id,
          own,
          taxRelief: Math.max(0, withoutRelief - withRelief),
          employer: employerContrib[s.index]!,
          state: stateContrib[s.index]!,
          reliefLimit: reliefLimits[s.index]!,
        })
      }
    }

    if (detail) {
      const grossSources: IncomeSources = {
        earnings: sum(earnings) + sum(selfEmployment),
        statePension: sum(statePension),
        dbPension: sum(dbIncome),
        drawdown: sum(draws),
        savings: fromSavings,
      }
      // Share income tax, USC and PRSI across taxable sources so the parts add up to net income.
      const taxable =
        grossSources.earnings +
        grossSources.statePension +
        grossSources.dbPension +
        grossSources.drawdown
      const keepShare = taxable > 0 ? Math.max(0, 1 - (taxTotal + ownTotal) / taxable) : 0
      const net: IncomeSources = {
        earnings: grossSources.earnings * keepShare,
        statePension: grossSources.statePension * keepShare,
        dbPension: grossSources.dbPension * keepShare,
        drawdown: grossSources.drawdown * keepShare,
        savings: fromSavings,
      }
      years.push({
        year,
        deflator,
        phase,
        people: people.map((s) => {
          const m = alive.indexOf(s)
          return {
            id: s.person.id,
            age: ageOf(s),
            alive: s.alive,
            working: isWorking(s),
            earnings: earnings[s.index]! + selfEmployment[s.index]!,
            statePension: statePension[s.index]!,
            dbPension: dbIncome[s.index]!,
            drawdown: draws[s.index]!,
            tax:
              m >= 0
                ? taxResult.people[m]!.incomeTax +
                  taxResult.people[m]!.usc +
                  taxResult.people[m]!.prsi
                : 0,
            ownContributions: ownContrib[s.index]!,
            employerContributions: employerContrib[s.index]!,
            stateContributions: stateContrib[s.index]!,
            drawdownBalance: s.drawdown,
          }
        }),
        spendingTarget: spendingTarget + (spendingActive ? expenses : 0),
        spent,
        shortfall: counted,
        gross: grossSources,
        net,
        tax: taxTotal,
        lumpSums,
        lumpSumTax,
        chargeableExcessTax: cet,
        toSavings: savingsIn,
        balances: { pensions: pensionsTotal, drawdown: drawdownTotal, savings, total },
      })
    }
  }

  return {
    startYear: plan.startYear,
    years,
    wealthReal,
    shortfallReal,
    milestones,
    warnings,
    contributions,
    summary: {
      success: firstShortfallYear === null,
      firstShortfallYear,
      shortfallReal: totalShortfallReal,
      spendingStartYear,
      wealthAtSpendingStartReal,
      endWealthReal: wealthReal.at(-1) ?? 0,
      lifetimeTaxReal,
    },
  }
}
