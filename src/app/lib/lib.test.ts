import { describe, expect, it } from 'vitest'
import { emptyPlan } from '@/engine/factories'
import { project } from '@/engine/projection'
import { ireland } from '@/jurisdictions/ie'
import { rollForward } from '@/app/state/store'
import { milestoneItems } from './describe'
import { examplePlan } from './examples'
import { planFacts } from './facts'
import { euroCompact, euroRounded, oddsInWords } from './format'
import { parsePlan } from './schema'
import { readSharedPlan, shareUrl } from './share'
import { applyWhatIf, hasChanges, NO_CHANGES } from './whatIf'

const YEAR = 2026

describe('plan validation', () => {
  it('accepts the plans the app creates', () => {
    expect(parsePlan(emptyPlan(YEAR))).not.toBeNull()
    expect(parsePlan(examplePlan(YEAR))).not.toBeNull()
  })

  it('rejects anything malformed or out of range', () => {
    expect(parsePlan(null)).toBeNull()
    expect(parsePlan({ schemaVersion: 1 })).toBeNull()
    const plan = examplePlan(YEAR)
    expect(parsePlan({ ...plan, savings: { ...plan.savings, value: -5 } })).toBeNull()
    expect(parsePlan({ ...plan, household: { ...plan.household, people: [] } })).toBeNull()
    const badPension = { ...plan, pensions: [{ ...plan.pensions[0], type: 'crypto' }] }
    expect(parsePlan(badPension)).toBeNull()
  })
})

describe('share links', () => {
  it('round-trips a plan through the URL fragment', () => {
    const plan = examplePlan(YEAR)
    const url = shareUrl(plan, 'https://example.ie')
    expect(url.startsWith('https://example.ie/plan#plan=')).toBe(true)
    expect(readSharedPlan(new URL(url).hash)).toEqual(plan)
  })

  it('ignores fragments that are not valid plans', () => {
    expect(readSharedPlan('#plan=not-a-plan')).toBeNull()
    expect(readSharedPlan('#section-2')).toBeNull()
  })
})

describe('formatting', () => {
  it('rounds projected totals to three significant figures', () => {
    expect(euroRounded(584_378)).toBe('€584,000')
    expect(euroRounded(12_345)).toBe('€12,300')
    expect(euroRounded(1_234_567)).toBe('€1,230,000')
    expect(euroRounded(943)).toBe('€940')
  })

  it('compacts axis values', () => {
    expect(euroCompact(850)).toBe('€850')
    expect(euroCompact(12_400)).toBe('€12k')
    expect(euroCompact(1_200_000)).toBe('€1.2m')
    expect(euroCompact(2_000_000)).toBe('€2m')
  })

  it('puts probabilities in words', () => {
    expect(oddsInWords(0.25)).toBe('1 in 4')
    expect(oddsInWords(0.72)).toBe('7 in 10')
    expect(oddsInWords(0.99)).toBe('almost certain')
  })
})

describe('what-if changes', () => {
  it('shifts retirement, sets spending and adds a PRSA', () => {
    const plan = examplePlan(YEAR)
    const w = { retirementShift: 2, spending: 40_000, extraMonthly: 300 }
    expect(hasChanges(w)).toBe(true)
    const changed = applyWhatIf(plan, w)
    expect(changed.household.people.map((p) => p.retirementAge)).toEqual([65, 67])
    expect(changed.spending.annual).toBe(40_000)
    expect(changed.pensions).toHaveLength(3)
    expect(plan.pensions).toHaveLength(2)
  })

  it('turns the placeholder pot into a normal pension when kept', () => {
    const kept = applyWhatIf(examplePlan(YEAR), { ...NO_CHANGES, extraMonthly: 200 }, true)
    const extra = kept.pensions.at(-1)!
    expect(extra.id).not.toBe('__extra-saving')
    expect(extra.name).toBe('Extra PRSA saving')
    expect(parsePlan(kept)).not.toBeNull()
  })
})

describe('plan facts and milestones', () => {
  it('summarises the example plan', () => {
    const plan = examplePlan(YEAR)
    const facts = planFacts(plan, project(plan, ireland))
    expect(facts.endPerson.name).toBe('Aoife')
    expect(facts.survival).toBeGreaterThan(0)
    expect(facts.survival).toBeLessThan(1)
    expect(facts.guaranteed?.share).toBeGreaterThan(0)
  })

  it('merges a couple retiring in the same year', () => {
    const plan = examplePlan(YEAR)
    const items = milestoneItems(plan, project(plan, ireland))
    expect(items.find((i) => i.year === 2048)?.label).toMatch(/^Both retire/)
  })

  it('rolls an old plan forward to the current year', () => {
    const plan = examplePlan(2024)
    expect(rollForward(plan, 2026).startYear).toBe(2026)
    expect(rollForward(plan, 2026).household.people[0]!.birthYear).toBe(
      plan.household.people[0]!.birthYear,
    )
    const current = examplePlan(2026)
    expect(rollForward(current, 2026)).toBe(current)
  })
})
