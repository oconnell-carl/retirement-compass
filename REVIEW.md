# Reviewing this repository

The reviewer reads this before the diff. `CLAUDE.md` says how to write code here.
This file says how to judge it. Keep it short: every line is read on every review.

## What failure looks like

**A figure disagrees with its source, or a saved plan changes without the user
asking.** This is a retirement calculator whose whole value is that its numbers are
right and its history is not rewritten. Everything below serves those two.

## Check these first

- `src/jurisdictions/ie/rules.ts`: every band, rate, threshold and credit, with its
  source and the date it was checked. A changed figure with no citation is a
  blocker. A figure that is right for the wrong year is a blocker.
- `src/engine/projection.ts`: the yearly loop, nominal versus today's money, and
  the per-row `deflator`. A change that mixes the two bases is a blocker.
- `src/app/lib/schema.ts` and `src/app/state/store.ts`: a new or changed plan field
  that does not bump `schemaVersion` and migrate saved plans is a blocker. Saved
  plans are the user's work; losing or silently altering one is the worst outcome
  this app can produce.
- The engine boundary: `src/engine` and `src/jurisdictions` must not import React,
  zustand, Radix or anything in `src/app`. Lint enforces it; a diff that works
  around the lint is a blocker.
- `holdout/`: the published worked examples. Touching this path is a blocker unless
  the card says the owner directed it.

## Skip

- Generated files, `package-lock.json` beyond a sanity read, and vendored code.
- Style and formatting the linter already checks.
- Visual tokens and spacing, unless the diff changes contrast or the colour-blind
  series order (`src/app/charts/series.ts`).
- `docs/walkthroughs/`: the owner's model of the system, not a code artefact.

## Nits

Report at most two. A third is a follow-up, not a finding, and it costs the writer a
commit and another round.

## Evidence

Every finding names a file and a line, the inputs or state, and the wrong output.
"This could be a problem" is not a finding. "At `rules.ts:142` the 2027 USC band
uses the 2026 threshold, so a €70,000 salary pays €180 too little" is a finding.

For a figure, name the source and what it says. A finding on a number without a
citation is a should, not a blocker, unless the number contradicts a holdout case.

## Document drift

Flag any change that makes a claim in `CLAUDE.md`, this file, or
`.github/cstack/tier-map.json` false. A stale instruction is read as true by the
next review.

## The summary

Start with the count: "3 findings, 1 blocker." When there is nothing to fix, say so
plainly and name what you checked: "No findings. I checked the criteria, the
protected paths, and the test changes."

## When this file is wrong

If the same comment comes back twice and a line here could have prevented it, add
the line. That is how the reviewer learns this project without a prompt rewrite.
