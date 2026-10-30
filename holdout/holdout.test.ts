/**
 * Holdout acceptance cases.
 *
 * Each JSON file in ./cases is a published worked example: an input household,
 * the figures the app must produce, and the source. This file only applies them.
 * Adding a case is a data change, not a code change.
 *
 * This directory is outside the writer's scope. A pull request that touches it is
 * failed by .github/workflows/cstack-holdout.yml (D4, D17).
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { PersonTaxInput } from '@/engine/jurisdiction'
import { RULE_YEARS } from '@/jurisdictions/ie/rules'
import { householdTax } from '@/jurisdictions/ie/tax'

interface HoldoutCase {
  id: string
  source: string
  why?: string
  year: number
  input: { assessment: string; people: Partial<PersonTaxInput>[] }
  expect: Record<string, number>
}

const casesDir = fileURLToPath(new URL('./cases', import.meta.url))

function withDefaults(p: Partial<PersonTaxInput>): PersonTaxInput {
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
    ...p,
  }
}

const cases = readdirSync(casesDir)
  .filter((f) => f.endsWith('.json'))
  .toSorted()
  .map((f) => JSON.parse(readFileSync(join(casesDir, f), 'utf8')) as HoldoutCase)

describe('holdout: published worked examples', () => {
  it('has cases', () => {
    expect(cases.length).toBeGreaterThan(0)
  })

  for (const c of cases) {
    it(`${c.id}: ${c.source}`, () => {
      const rules = RULE_YEARS.find((r) => r.year === c.year)
      expect(rules, `no rule snapshot for ${c.year}`).toBeTruthy()

      const result = householdTax(rules!, {
        assessment: c.input.assessment,
        people: c.input.people.map(withDefaults),
      } as Parameters<typeof householdTax>[1])

      const person = result.people[0] as unknown as Record<string, number>
      for (const [key, want] of Object.entries(c.expect)) {
        expect(Math.round(person[key]!), `${c.id}: ${key}`).toBe(want)
      }
    })
  }
})
