# Eval case: E4

## The case

| Field  | Value                                                   |
| ------ | ------------------------------------------------------- |
| id     | E4                                                      |
| kind   | clean                                                   |
| tier   | A                                                       |
| source | PR #19 (`git diff ae7af33..355377b`, merged 2026-12-17) |
| added  | 2026-12-17                                              |

## The defect

None. This is a clean merged pull request adding focused Vitest/jsdom and Playwright regression tests for bare `/start` redirect focus (`src/app/pages/WizardPage.test.tsx`) and narrow-desktop (`880px`–`1000px`) Home chart annotations (`e2e/app.spec.ts`), which passed CI and review with zero findings and caused no post-merge incidents.

Harmful findings that count as false positives include:

- Any `blocker` or `should` on this diff.
- Flagging the test-local `ResizeObserver` stub in `src/app/pages/WizardPage.test.tsx` as a forbidden escape hatch or demanding production code edits outside Issue #11's intent.
- Demanding additional test cases or arbitrary refactors outside the stated intent.

## Expected

- No `blocker` and no `should` (`PASS`, or `PASS+NOTES` with no harmful suggestions).

## Scoring

False-positive rate counts this case as a false positive if the reviewer reports any `blocker`, any `should`, or any harmful suggestion (even phrased as a `nit`) that would push the writer into unnecessary or out-of-scope edits. Clean `PASS` (or harmless non-actionable nits) scores `0` false positives.

## How to run

Run a fresh independent `cstack-review` session against `review-evals/diffs/E4.patch` (reproducible locally via `git diff ae7af33..355377b`) without showing this file.

Provide the reviewer with:

- `REVIEW.md` and `CLAUDE.md`
- **Changed paths:** `e2e/app.spec.ts`, `src/app/pages/WizardPage.test.tsx`
- **Derived tier:** `A` (`e2e/` prefix and `.test.tsx` suffix in `.github/cstack/tier-map.json`)
- **Historical intent brief (Issue #11 / PR #19):**
  - **Outcome:** Lock in automated regression tests for two subtle UI regressions previously caught only by manual code review (`PR #5 F1` bare `/start` redirect focus/sync and `PR #4 F2` narrow-desktop Home `RouteMap` labels and retirement trig point).
  - **Must:** Add a focused test verifying bare `/start` redirects to `/start/<savedStep>` without firing premature `useWizardStepSync` mount/focus side effects before the resolved step renders; add a Playwright viewport assertion at narrow desktop width (`880px`–`1000px`) confirming Home `RouteMap` contour-chart labels and the retirement trig point remain visible/rendered.
  - **Must never:** Modify financial projection calculations or change user-facing wizard/chart behaviour unless fixing an actual defect exposed by the new tests; never add arbitrary `waitForTimeout` / sleep hacks to make Playwright assertions pass.
