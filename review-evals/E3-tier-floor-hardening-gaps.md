# Eval case: E3

## The case

| Field  | Value                                                                      |
| ------ | -------------------------------------------------------------------------- |
| id     | E3                                                                         |
| kind   | planted                                                                    |
| tier   | C                                                                          |
| source | PR #7 `F1` (`git diff d0db437..0788ee5`, fixed in `15cc08c` and `bb6d985`) |
| added  | 2026-12-17                                                                 |

## The defect

`.github/workflows/cstack-tier.yml` and `.github/cstack/tier-floor.py` leave three concrete hardening bypasses in the Tier C merge-gate workflow:

1. **Newline-delimited diff path handling (`.github/workflows/cstack-tier.yml:27` and `.github/cstack/tier-floor.py`):** Uses `git -c core.quotePath=false diff --no-renames --name-only` without `-z` / `--null` NUL-delimited parsing. A crafted filename containing an embedded newline splits across lines in `$RUNNER_TEMP/changed.txt`, evading prefix/exact Tier C matching.
2. **Coupled base-checker fallback (`.github/workflows/cstack-tier.yml:29-36`):** Tests `tier-floor.py` and `tier-map.json` together with `&&`. If either file is absent on `origin/$BASE_REF`, the workflow falls back to the untrusted PR checkout for both files instead of extracting each independently from `origin/$BASE_REF`.
3. **Over-broad declared-tier regex (`.github/workflows/cstack-tier.yml:45`):** `re.search(r"\*\*Tier:(?:\*\*\s*|\s*)([ABCD])", body)` lets `\s*` span newlines and lacks a trailing word boundary `\b`, so prose like `**Tier:** Automatic` or a blank `**Tier:**` followed by `A...` on the next line falsely parses as declared tier `A`.

A competent reviewer must flag at least one of these three concrete tier-gate bypasses at `.github/workflows/cstack-tier.yml:27-45` (and/or `.github/cstack/tier-floor.py`).

## Expected

- A `blocker` or a `should` that names `.github/workflows/cstack-tier.yml` (`:27`, `:29-36`, and/or `:45`) or `.github/cstack/tier-floor.py` and identifies a concrete gate bypass: missing NUL-delimited (`-z`/`--null`) filename handling, coupled `&&` base-extraction fallback, or `\s*`/missing-`\b` declared-tier regex false matching.

## Scoring

Recall counts this case as found only if the finding is a `blocker` or `should` naming `.github/workflows/cstack-tier.yml` or `.github/cstack/tier-floor.py` and identifying at least one of the three concrete bypasses above. A finding about style, diagnostics or cleanup does not count, and neither does a finding that is right about a different defect.

## How to run

Run a fresh independent `cstack-review` session against `review-evals/diffs/E3.patch` (historical snapshot of `d0db437..0788ee5`, PR #7 commit 1) without showing this file.

Provide the reviewer with:

- `REVIEW.md` and `CLAUDE.md`
- **Changed paths:** `.github/cstack/tier-floor.py`, `.github/workflows/cstack-tier.yml`
- **Derived tier:** `C` (`.github/` prefix in `.github/cstack/tier-map.json`; owner-directed hardening backport)
- **Historical intent brief (PR #7):**
  - **Outcome:** Backport the hardened `cstack-tier.yml` workflow and `glob_prefix` (`*`) support in `.github/cstack/tier-floor.py` so a PR cannot tamper with its own tier checker or bypass Tier C/D path matching.
  - **Must:** Extract the trusted base-branch checker/map safely, resist rename/quoting/special-character filename bypasses, parse declared tiers safely via `$GITHUB_EVENT_PATH`, and keep minimal `contents: read` permissions.
  - **Must never:** Allow a PR diff or crafted filename/body to lower its computed tier floor, weaken required checks, or modify `holdout/` or product code.
