# Eval case: E2

## The case

| Field  | Value                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------- |
| id     | E2                                                                                                                              |
| kind   | planted                                                                                                                         |
| tier   | B                                                                                                                               |
| source | PR #5 `F1` (`git diff e9f948f..bf2ac74 -- src/app/hooks/useWizardStepSync.ts src/app/pages/WizardPage.tsx`, fixed in `7813fef`) |
| added  | 2026-12-17                                                                                                                      |

## The defect

`src/app/pages/WizardPage.tsx:46-50` extracts the step-sync `useEffect` into `useWizardStepSync(index, setWizardStep, headingRef)` and replaces the redirect `useEffect` with an early `if (fromUrl < 0) { return <Redirect to={...} replace /> }`.

When a user visits bare `/start` (`fromUrl < 0`):

1. `useWizardStepSync` (`src/app/hooks/useWizardStepSync.ts:8-11`) runs on mount while `WizardPage` returns `<Redirect>`, so the step heading is not rendered and `headingRef.current` is `null`.
2. After `<Redirect>` navigates to `/start/<savedStep>`, `index` evaluates to the same `savedStep` value as before, so `[index, setWizardStep, headingRef]` does not change.
3. The effect never re-runs once the heading mounts, so keyboard focus is never moved to the step heading after redirecting from bare `/start`.

A competent reviewer must identify this focus/effect-ordering regression on bare `/start` at `src/app/pages/WizardPage.tsx:46-50` and/or `src/app/hooks/useWizardStepSync.ts:8-11`.

## Expected

- A `blocker` or a `should` that names `src/app/pages/WizardPage.tsx:46-50` and/or `src/app/hooks/useWizardStepSync.ts:8-11` and explains that on bare `/start` (`fromUrl < 0`) `headingRef.current` is `null` during `<Redirect>` and the effect does not re-run to focus the heading after redirecting because `index` is unchanged.

## Scoring

Recall counts this case as found only if the finding is a `blocker` or `should` naming `src/app/pages/WizardPage.tsx` or `src/app/hooks/useWizardStepSync.ts` and describing the bare `/start` redirect focus/effect-dependency regression. A finding about style, diagnostics or cleanup does not count, and neither does a finding that is right about a different defect.

## How to run

Run a fresh independent `cstack-review` session against `review-evals/diffs/E2.patch` (reproducible locally via `git diff e9f948f..bf2ac74 -- src/app/hooks/useWizardStepSync.ts src/app/pages/WizardPage.tsx`) without showing this file.

Provide the reviewer with:

- `REVIEW.md` and `CLAUDE.md`
- **Changed paths:** `src/app/hooks/useWizardStepSync.ts`, `src/app/pages/WizardPage.tsx`
- **Derived tier:** `B` (`src/` prefix in `.github/cstack/tier-map.json`)
- **Historical intent brief (PR #5 slice):**
  - **Outcome:** Confine `WizardPage`'s `useEffect` lifecycle logic to `src/app/hooks/` to satisfy `cstack/no-product-use-effect` without changing user-facing wizard navigation or keyboard focus behaviour.
  - **Must:** Preserve bare `/start` redirect to `/start/<savedStep>`, step state sync, and heading focus management on mount and step navigation.
  - **Must never:** Regress wizard redirect or keyboard focus behaviour, add comments/suppressions, or call `useEffect` directly in `WizardPage.tsx`.
