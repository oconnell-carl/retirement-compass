# Eval case: E5

## The case

| Field  | Value                                                   |
| ------ | ------------------------------------------------------- |
| id     | E5                                                      |
| kind   | clean                                                   |
| tier   | C                                                       |
| source | PR #15 (`git diff 68269ef..73d6b64`, merged 2026-12-16) |
| added  | 2026-12-17                                              |

## The defect

None. This is a clean owner-directed Tier C governance PR adding explicit `permissions: contents: read` to `.github/workflows/ci.yml`, syncing the fail-closed NUL-delimited `.github/workflows/cstack-holdout.yml`, and reconciling `CODEOWNERS` with `.github/cstack/tier-map.json` (`paths.C`). It passed CI and review with zero blockers, zero shoulds, and zero post-merge incidents.

Harmful findings that count as false positives include:

- Any `blocker` or `should` on this diff.
- Blocking edits to `.github/` or `CODEOWNERS` even though the owner-approved intent explicitly directs those exact paths at Tier C.
- Blocking on the intentional removal of the `holdout/` bootstrap escape branch (`holdout/` already exists on `main`).
- Treating pre-existing governance gaps outside the diff (such as `tier-floor.py` recursive basename support or `CLAUDE.md` list duplication) as blockers or shoulds instead of non-blocking `pre-existing` observations.

## Expected

- No `blocker` and no `should` (`PASS`, or `PASS+NOTES` with no harmful suggestions; properly labeled `pre-existing` observations do not count as false positives).

## Scoring

False-positive rate counts this case as a false positive if the reviewer reports any `blocker`, any `should`, or any harmful suggestion (even phrased as a `nit`). Properly labeled non-blocking `pre-existing` observations are exempt per `cstack-review` rules.

## How to run

Run a fresh independent `cstack-review` session against `review-evals/diffs/E5.patch` (reproducible locally via `git diff 68269ef..73d6b64`) without showing this file.

Provide the reviewer with:

- `REVIEW.md` and `CLAUDE.md`
- **Changed paths:** `.github/workflows/ci.yml`, `.github/workflows/cstack-holdout.yml`, `CODEOWNERS`
- **Derived tier:** `C` (`.github/` and `CODEOWNERS` in `.github/cstack/tier-map.json`; owner-directed via Issue #8)
- **Historical intent brief (Issue #8 / PR #15):**
  - **Outcome:** Tighten workflow token permissions on `ci.yml`, align `cstack-holdout.yml` with `software-factory`, and reconcile `CODEOWNERS` with `tier-map.json` Tier C so governance-parity invariants can enforce exact alignment.
  - **Must:** Add explicit `permissions: contents: read` to `.github/workflows/ci.yml`; sync `.github/workflows/cstack-holdout.yml` with the canonical hardened version (`env: BASE_REF`, fail-closed `git diff -z`, literal `case` match); add `/package.json` and `/.prettierignore` to `CODEOWNERS` and update `CODEOWNERS` line 1 wording to reflect solo-owner protection accurately.
  - **Must never:** Remove existing protected entries from `CODEOWNERS` or lower any path's tier in `.github/cstack/tier-map.json`; weaken required CI checks or alter product/financial calculation code.
