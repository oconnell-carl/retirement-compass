# Retirement Compass

Irish retirement planner. Static React app, no backend. See README.md for the overview.

## How work happens here

This project is the pilot for the software-factory method (private:
`github.com/oconnell-carl/software-factory`). Read `docs/architecture.md` and
`docs/risk-and-merge.md` there before any change that is not obviously trivial.

What that changes for you:

- **One writer.** Do not spawn subagents that write to this repo. Read-only
  exploration is fine.
- **Out of scope.** `.github/workflows/`, `docs/walkthroughs/` and the acceptance
  criteria in the brief are not yours to edit. If a test or a workflow needs to
  change, say so in the pull request instead of changing it.
- **The pull request is the merge card.** Say what changed, which criteria it meets
  and the evidence for each. Leave the verdict blank — the reviewer sets it. Fill
  "Not verified" even when it is one line.
- **State the tier** you believe the change is, and why, from the map below.

| Tier | Paths |
|---|---|
| D | None yet: no auth, payments or personal data. If that changes, this row changes first. |
| C | `src/jurisdictions/ie/`, `src/engine/projection.ts`, `src/app/lib/schema.ts`, `src/app/state/store.ts`, `src/app/pages/HowItWorksPage.tsx` |
| B | `src/app` and `src/engine` outside the paths above |
| A | tests, `docs/`, styles, copy, dependency patches |

Unsure which tier: take the higher one and say why it was unclear. Diff size is
not an input — a three-line change to a tax threshold is tier C.

## Commands

- `npm run dev`: dev server on port 5173
- `npm run check`: typecheck, lint (oxlint) and unit tests (Vitest). Run before every commit.
- `npm run e2e`: Playwright tests and axe accessibility audits, desktop and mobile, light and dark
- `npm run format`: Prettier

## Architecture rules

- `src/engine` and `src/jurisdictions` must not import React, zustand, Radix or anything in
  `src/app`. Lint enforces this.
- Irish figures live only in `src/jurisdictions/ie/rules.ts`. Never hardcode a tax band, rate or
  threshold anywhere else; read it from the rules for the year.
- The engine works in nominal euros inside the yearly loop and reports today's money (divide by
  the row's `deflator`). Plan inputs are in today's money. Rates are decimals (0.05 is 5%).
- New plan fields must be added to `src/engine/types.ts`, the zod schema in
  `src/app/lib/schema.ts` (the `satisfies` check fails otherwise) and the factories in
  `src/engine/factories.ts`. If the change breaks saved plans, bump `schemaVersion` and add a
  migration in the store's `merge`.
- Monte Carlo and the solvers run in the worker (`src/app/analysis`). Do not call them on the
  main thread from components.

## Rules changes

Follow docs/updating-rules.md. Every rule change needs a test against a published worked example
where one exists. Cite the source in a comment next to the figure.

## Design

- Tokens are in `src/app/styles/tokens.css`. Use them; do not add raw colours in components.
- Chart series colours were validated for colour-blind separation and contrast in both modes, in
  the stacking order in `src/app/charts/series.ts`. Do not reorder them or add a series colour
  without re-running the dataviz palette validator.
- Bricolage Grotesque is for headings and the answer sentence only; IBM Plex Sans for everything
  else. Tabular figures only in tables and axes.
- Every chart needs hover, keyboard reading and a table view.

## Copy

Plain English, sentence case, second person. No em dashes. Say what the user gets, not how the
system works. Errors say what happened and how to fix it. Money in prose uses `euro()` or
`euroRounded()` for projected totals, which should not show false precision.
