# Retirement Compass

Irish retirement planner. Static React app, no backend. See README.md for the overview.

## How work happens here

This project is the pilot for the software-factory method (private:
`github.com/oconnell-carl/software-factory`). Read `docs/architecture.md` and
`docs/risk-and-merge.md` there before any change that is not obviously trivial.

What that changes for you:

- **One writer.** Do not spawn subagents that write to this repo. Read-only
  exploration is fine.
- **Out of scope.** `.github/` (workflows and `.github/cstack/`), `holdout/`,
  `CODEOWNERS`, `REVIEW.md`, `docs/known-issues.md`, `docs/review-log.md`,
  `docs/walkthroughs/`, `vite.config.ts`, `playwright.config.ts`, and the
  acceptance criteria in the brief are not yours to edit. If one of them needs to
  change, say so in the pull request.
- **The pull request is the merge card.** Say what changed, which criteria it meets
  and the evidence for each. Leave the verdict blank — the reviewer sets it. Fill
  "Not verified" even when it is one line.
- **State the tier** in the card. The floor is computed from
  `.github/cstack/tier-map.json` by CI, which fails a pull request that declares
  below it. That file is the map, not this one; the table that used to live here was
  a second copy and drifted.

Unsure which tier: take the higher one and say why it was unclear. Diff size is
not an input — a three-line change to a tax threshold is tier C.

## Merging

Branch protection is enabled on `main` (public repo, solo-owner configuration:
required status checks `check`, `e2e`, `holdout`, and `tier-floor`, strict
up-to-date branches, `enforce_admins: true`, `0` required approving reviews).
Tier A and B changes may merge through the gate once all required checks pass;
Tier C and D changes always stop at ready for the owner's merge decision.

## Production

Deployed on **Railway** as a static SPA served by Caddy via Railpack.

- **Live URL:** `https://retirement-compass-production.up.railway.app`
- **Host & region:** Railway (Hobby plan), project and service `retirement-compass`, `production` environment, Amsterdam (`ams`, 1 replica).
- **Source & deploys:** Connected to `oconnell-carl/retirement-compass` on `main`; every merge to `main` auto-deploys. **PR previews** are enabled (`prDeploys: true`, `botPrEnvironments: false`), creating an ephemeral preview environment and URL for each non-bot pull request.
- **Build & serving settings:** Builder `RAILPACK` (`npm run build` with Node `>=22.12` from `package.json`, output `dist/`). Service variable `RAILPACK_SPA_OUTPUT_DIR=dist` configures Caddy with `staticIndexFallback: true` so deep links and page refreshes resolve to `index.html`. No backend, database, custom domain, or runtime secrets.
- **Verification & observability:** The app is client-side only with no error stream or telemetry, so stage 6 still relies on live smoke checks (and PR preview inspection before merge) alongside `npm run build`, `npm run verify:runtime`, and the Playwright suite in CI. A card with an empty "Not verified" section on a non-trivial change is wrong: state what was not verified against live or browser state.

## Commands

- `npm run dev`: dev server on port 5173
- `npm run check`: typecheck, lint (`oxlint && eslint .`) and unit tests (Vitest, including suppression invariants and `fast-check` property tests). Run before every commit.
- `npm run verify:runtime`: ephemeral `127.0.0.1` smoke check of `dist/` bundle/assets, SPA routing, and traversal rejection
- `npm run e2e`: Playwright tests and axe accessibility audits, desktop and mobile, light and dark
- `npm run format`: Prettier

## Architecture rules

- `src/engine` and `src/jurisdictions` must not import React, zustand, Radix or anything in
  `src/app`. Both `oxlint` and ESLint (`cstack/no-cross-layer-imports`) enforce this.
- Direct `useEffect` and raw imperative timers (`setTimeout`, `setInterval`, `requestAnimationFrame`,
  `requestIdleCallback`) are forbidden in product components and engine modules. Confine lifecycle
  effects and timers to dedicated hooks in `src/app/hooks/`.
- Zero comments and zero lint/type suppressions (`eslint-disable`, `oxlint-disable`, `@ts-ignore`,
  `@ts-expect-error`, `@ts-nocheck`, explicit `any`) across `src/`, `e2e/`, and `scripts/`. Enforced
  by ESLint (`cstack/no-comments`) and `src/test/invariants.suppression.test.ts`. Put non-obvious
  external constraints and statutory citations in `docs/decisions.md`.
- Keep `docs/feature-map.md` updated when adding or renaming routes, landmarks, or verification flows.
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
where one exists. Record the source and verification date in `docs/decisions.md`.

## Design

- Tokens are in `src/app/styles/tokens.css`. Use them; do not add raw colours in components.
- Chart series colours were validated for colour-blind separation and contrast in both modes, in
  the stacking order in `src/app/charts/series.ts`. Do not reorder them or add a series colour
  without re-running the dataviz palette validator.
- Bricolage Grotesque is for headings and the answer sentence only; IBM Plex Sans for everything
  else. Tabular figures in tables, axes and the four answer figures.
- Every chart needs hover, keyboard reading and a table view.

## Copy

Plain English, sentence case, second person. No em dashes. Say what the user gets, not how the
system works. Errors say what happened and how to fix it. Money in prose uses `euro()` or
`euroRounded()` for projected totals, which should not show false precision.
