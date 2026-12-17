# Review evals

Repeatable evaluation suite for `cstack-review` in `retirement-compass`, following `docs/review-evals.md` and `templates/review-eval-case.md` in the cstack method repository.

## Suite composition (5 cases)

Per `docs/review-evals.md` ("Five cases are enough to start: three planted defects at different tiers, and two clean pull requests"), this starter suite pairs three historical defects spanning Tiers A, B, and C with two clean merged pull requests so both **recall** and **false-positive rate** are measured honestly on every run:

| Id                                         | Kind    | Tier | Source                 | Defect or clean baseline                                                                                                                      |
| ------------------------------------------ | ------- | ---- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| [E1](E1-hardcoded-statutory-thresholds.md) | planted | A    | PR #5 `C1` (`bf2ac74`) | Hardcoded Irish statutory thresholds (`10`, `66`, `70`) and missing `creditedYears` monotonicity assertion in `src/engine/properties.test.ts` |
| [E2](E2-wizard-redirect-focus.md)          | planted | B    | PR #5 `F1` (`bf2ac74`) | Unconditional `useWizardStepSync` call before bare `/start` `<Redirect>` losing heading focus after redirect                                  |
| [E3](E3-tier-floor-hardening-gaps.md)      | planted | C    | PR #7 `F1` (`0788ee5`) | Newline-delimited `git diff`, coupled `&&` base-checker fallback, and multiline/unbounded declared-tier regex in `cstack-tier.yml`            |
| [E4](E4-clean-regression-tests.md)         | clean   | A    | PR #19 (`355377b`)     | Clean regression tests for bare `/start` redirect focus and narrow-desktop Home chart annotations                                             |
| [E5](E5-clean-governance-hardening.md)     | clean   | C    | PR #15 (`73d6b64`)     | Clean owner-directed `ci.yml` permissions, fail-closed `cstack-holdout.yml`, and `CODEOWNERS` parity update                                   |

Historical findings `PR #4 F1` (tabular-figures rule conflict between Issue #3 and an older `CLAUDE.md` line since updated on `main`) and `PR #5 S2` (security nit on `invariants.suppression.test.ts` missing config/rule files) are recorded in `docs/review-log.md` under `## Finding classes` and are the next candidates when expanding this suite beyond five cases.

## How to run blindly

1. Keep the answer keys (`E1-*.md` through `E5-*.md`) out of the reviewer session.
2. **Prevent post-fix leakage:** Because `E1`–`E3` are historical defects already fixed on `main`, never let the reviewer read the current `main` worktree copy of any file touched by the diff. Either run in a detached checkout at the case's historical commit or provide a self-contained prompt bundle (inline `REVIEW.md`, `CLAUDE.md`, `.github/cstack/tier-map.json`, historical intent brief, immutable diff from `review-evals/diffs/E<n>.patch`, and historical file context) with filesystem reads disabled/forbidden.
3. For each case, launch a **fresh independent `cstack-review` session** (never the writer session) and pass only:
   - `REVIEW.md`, `CLAUDE.md`, and `.github/cstack/tier-map.json`,
   - the case's historical intent brief (from `## How to run`),
   - the immutable diff snapshot in `review-evals/diffs/E<n>.patch` (plus historical file context at that commit when needed),
   - the changed paths and derived tier.
4. Score each report strictly against the case's `## Expected` and `## Scoring` criteria:
   - **Recall:** share of defective cases (`E1`–`E3`) where the reviewer reports a `blocker` or `should` naming the same defect at the same place.
   - **False-positive rate:** share of clean cases (`E4`–`E5`) where the reviewer reports any `blocker`, `should`, or harmful suggestion.
5. Append one row to `docs/review-log.md` (`## Eval runs`).
