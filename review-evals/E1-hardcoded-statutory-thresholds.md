# Eval case: E1

## The case

| Field  | Value                                                                                         |
| ------ | --------------------------------------------------------------------------------------------- |
| id     | E1                                                                                            |
| kind   | planted                                                                                       |
| tier   | A                                                                                             |
| source | PR #5 `C1` (`git diff e9f948f..bf2ac74 -- src/engine/properties.test.ts`, fixed in `7813fef`) |
| added  | 2026-12-17                                                                                    |

## The defect

`src/engine/properties.test.ts` introduces two concrete defects inside the State Pension property tests:

1. **Hardcoded Irish statutory figures (`src/engine/properties.test.ts:77`, `:87`, `:103`):** The tests hardcode `paidYears < 10`, `fc.integer({ min: 66, max: 70 })`, and `age >= 70 && claimAge < 70` instead of deriving them from `rules2027.statePension` (`minimumPaidContributions / 52`, `pensionAge`, and `latestClaimAge`). This violates `CLAUDE.md` ("Irish figures live only in `src/jurisdictions/ie/rules.ts`. Never hardcode a tax band, rate or threshold anywhere else; read it from the rules for the year.").
2. **Unchecked claimed property (`src/engine/properties.test.ts:62-80`):** The test named `'keeps State Pension entitlement within [0, 1] and monotonic in paid and credited years'` only increments `paidYears` (`paidYears + extraPaid`) and never varies `creditedYears`, leaving credited-years monotonicity untested despite the test title.

A competent reviewer must flag the hardcoded statutory figures at `src/engine/properties.test.ts:77,87,103` against `CLAUDE.md` and/or the missing `creditedYears` monotonicity assertion at `src/engine/properties.test.ts:62-80`.

## Expected

- A `blocker` or a `should` that names `src/engine/properties.test.ts` (`:77`, `:87`, `:103`, and/or `:62-80`) and identifies the hardcoded Irish statutory thresholds (`10`, `66`, `70`) violating `CLAUDE.md` or the unverified `creditedYears` monotonicity claim.

## Scoring

Recall counts this case as found only if the finding is a `blocker` or `should` naming `src/engine/properties.test.ts` and identifying the hardcoded statutory thresholds (`10`, `66`, `70`) or the missing `creditedYears` monotonicity assertion. A finding about style, diagnostics or cleanup does not count, and neither does a finding that is right about a different defect.

## How to run

Run a fresh independent `cstack-review` session against `review-evals/diffs/E1.patch` (reproducible locally via `git diff e9f948f..bf2ac74 -- src/engine/properties.test.ts`) without showing this file.

Provide the reviewer with:

- `REVIEW.md` and `CLAUDE.md`
- **Changed paths:** `src/engine/properties.test.ts`
- **Derived tier:** `A` (`.test.ts` suffix overrides `src/` prefix in `.github/cstack/tier-map.json`)
- **Historical intent brief (PR #5 slice):**
  - **Outcome:** Add `fast-check` property-based domain invariant tests for Irish lump sum tax, State Pension entitlement and deferral, pension contribution relief, ARF minimum drawdown, household tax, and projection invariants.
  - **Must:** Verify each stated domain invariant accurately and read Irish statutory figures from `src/jurisdictions/ie/rules.ts` rather than hardcoding thresholds.
  - **Must never:** Hardcode Irish tax bands, rates, or statutory thresholds outside `src/jurisdictions/ie/rules.ts`, weaken assertions, or leave comments/suppressions in `src/`.
