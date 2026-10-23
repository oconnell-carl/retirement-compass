/**
 * Validation for plans that arrive from outside the running app: browser storage and shared
 * links. Anything that fails is rejected rather than half-loaded.
 */

import { z } from 'zod'
import type { Plan } from '@/engine/types'

const money = z.number().finite().min(0).max(100_000_000)
const share = z.number().finite().min(-1).max(1)
const age = z.number().int().min(0).max(110)
const year = z.number().int().min(1900).max(2200)
const riskProfileId = z.enum(['cash', 'cautious', 'balanced', 'growth', 'adventurous'])
const investment = z.union([z.literal('default'), riskProfileId])
const personId = z.enum(['p1', 'p2'])
const text = z.string().max(80)

const person = z.object({
  id: personId,
  name: text,
  birthYear: year,
  sex: z.enum(['female', 'male']).nullable(),
  retirementAge: age,
  planToAge: age,
  work: z.object({
    kind: z.enum(['employee', 'selfEmployed', 'notWorking']),
    salary: money,
    realGrowth: share,
  }),
  partTime: z.object({ income: money, untilAge: age }).nullable(),
  statePension: z.object({
    entitlement: z.enum(['own', 'qualifiedAdult', 'none']),
    paidYears: z.number().min(0).max(60),
    creditedYears: z.number().min(0).max(60),
    claimAge: z.number().int().min(66).max(70),
  }),
})

const base = { id: z.string().max(64), owner: personId, name: text }
const dcFields = {
  value: money,
  annualCharge: z.number().min(0).max(0.05),
  investment,
  takeLumpSum: z.boolean(),
  drawFromAge: age.nullable(),
}

const pension = z.discriminatedUnion('type', [
  z.object({
    ...base,
    ...dcFields,
    type: z.literal('personal'),
    product: z.enum(['prsa', 'rac']),
    monthlyContribution: money,
    employerMonthly: money,
  }),
  z.object({
    ...base,
    ...dcFields,
    type: z.literal('workplace'),
    employeeShare: share,
    employerShare: share,
    avcMonthly: money,
  }),
  z.object({
    ...base,
    ...dcFields,
    type: z.literal('autoEnrolment'),
    contributing: z.boolean(),
    payout: z.enum(['lumpSum', 'drawdown']),
  }),
  z.object({
    ...base,
    type: z.literal('definedBenefit'),
    method: z.enum(['statement', 'singleScheme', 'finalSalary']),
    statementPension: money,
    statementLumpSum: money,
    accruedPension: money,
    accruedLumpSum: money,
    serviceYears: z.number().min(0).max(60),
    pensionFraction: z.number().min(0).max(0.1),
    lumpSumFraction: z.number().min(0).max(0.1),
    coordinated: z.boolean(),
    stillAccruing: z.boolean(),
    normalPensionAge: age,
    startAge: age.nullable(),
    earlyReductionPerYear: z.number().min(0).max(0.2),
    indexation: z.enum(['cpi', 'fixed', 'none']),
    fixedIndexation: z.number().min(0).max(0.1),
    spouseShare: z.number().min(0).max(1),
  }),
  z.object({ ...base, type: z.literal('drawdown'), value: money }),
])

const riskProfile = z.object({
  return: z.number().min(-0.2).max(0.3),
  volatility: z.number().min(0).max(0.6),
})

export const planSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdiction: z.literal('IE'),
  startYear: year,
  household: z.object({
    people: z.array(person).min(1).max(2),
    married: z.boolean(),
  }),
  pensions: z.array(pension).max(30),
  savings: z.object({
    value: money,
    monthly: money,
    investment: riskProfileId,
    taxOnGrowth: z.number().min(0).max(1),
  }),
  events: z
    .array(
      z.object({
        id: z.string().max(64),
        name: text,
        year,
        amount: money,
        kind: z.enum(['windfall', 'expense', 'pensionTopUp']),
        pensionId: z.string().max(64).nullable(),
      }),
    )
    .max(50),
  spending: z.object({
    annual: money,
    laterLife: z.object({ fromAge: age, change: share }).nullable(),
    survivorShare: z.number().min(0).max(1),
  }),
  assumptions: z.object({
    inflation: z.number().min(-0.05).max(0.2),
    earningsGrowth: z.number().min(-0.05).max(0.1),
    statePensionRealGrowth: z.number().min(-0.05).max(0.1),
    indexTaxBands: z.boolean(),
    investment: z.object({
      beforeRetirement: riskProfileId,
      inRetirement: riskProfileId,
      glideYears: z.number().int().min(0).max(30),
    }),
    riskProfiles: z.object({
      cash: riskProfile,
      cautious: riskProfile,
      balanced: riskProfile,
      growth: riskProfile,
      adventurous: riskProfile,
    }),
    drawdownCharge: z.number().min(0).max(0.05),
    simulations: z.number().int().min(100).max(10_000),
  }),
}) satisfies z.ZodType<Plan>

export function parsePlan(value: unknown): Plan | null {
  const result = planSchema.safeParse(value)
  return result.success ? (result.data as Plan) : null
}
