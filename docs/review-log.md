# Review log

Append only. One row per repeated finding class, and one row per eval run.

## Finding classes

A class is what repeats, not the line. "Screen-reader labels missing on new
controls" is a class. "Missing label on line 42" is not.

| Date       | Class                                                                                                                                            | Where the check now lives                                                                                                                                                     | Evidence                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 2026-12-17 | Governance and test-script parity drift across protected files (`CODEOWNERS`, `tier-map.json`, `CLAUDE.md`, `package.json`)                      | `src/test/invariants.governance.test.ts` (PR #17), `src/test/invariants.suppression.test.ts` (PR #5 `S2`)                                                                     | PR #1, PR #2, PR #4 `F1`, PR #5 `F2`/`S2`, PR #6 `N1`, PR #17 `P1` |
| 2026-12-17 | Subtle UI hook and viewport edge regressions missed by baseline unit/E2E suites (bare `/start` redirect focus, narrow-desktop chart annotations) | `src/app/pages/WizardPage.test.tsx` & `e2e/app.spec.ts` (PR #19), `review-evals/E2-wizard-redirect-focus.md`                                                                  | PR #4 `F2`, PR #5 `F1`                                             |
| 2026-12-17 | Hardcoded Irish statutory figures or unchecked test claims outside `src/jurisdictions/ie/rules.ts`                                               | `CLAUDE.md`, `REVIEW.md`, `review-evals/E1-hardcoded-statutory-thresholds.md`                                                                                                 | PR #5 `C1`                                                         |
| 2026-12-17 | Partial CI/gate hardening backports leaving filename-quoting, fallback, or regex bypasses                                                        | `.github/workflows/cstack-tier.yml` & `.github/cstack/tier-floor.py` (PR #7), `.github/workflows/cstack-holdout.yml` (PR #15), `review-evals/E3-tier-floor-hardening-gaps.md` | PR #6 `S1`, PR #7 `F1`                                             |

A class with two rows and an empty "where the check now lives" column is a check
that was written down and never built. That is an audit finding, not a note.

## Eval runs

| Date       | Set size               | Recall     | False positives | Change tested                                                                                                                                | Result |
| ---------- | ---------------------- | ---------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 2026-12-17 | 5 (3 planted, 2 clean) | 3/3 (100%) | 0/2 (0%)        | Baseline: `cstack-review` + `REVIEW.md` on `hf:deepseek-ai/DeepSeek-V4.1-Flash-1214` (`claudeAgent` / Synthetic, isolated bundles `E1`–`E5`) | keep   |

Keep the run history. A reviewer that looks fine today and was better last month is
a regression, and this table is the only place it shows.
