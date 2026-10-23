# Retirement Compass

An Irish retirement planner for one person or a couple. It projects pensions, the State Pension,
savings, tax and spending year by year, tests the plan against a thousand market paths, and tells
you in a sentence whether the money lasts and what would change that.

Everything runs in the browser. There is no backend, no account and no tracking; plans are kept in
local storage and share links carry the plan in the URL fragment.

## Running it

Needs Node 22.12 or later.

```sh
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck, lint and unit tests
npm run e2e        # browser tests and accessibility audits (Playwright)
npm run build      # production build in dist/
```

On Windows the browser tests use the installed Edge. Elsewhere, run `npx playwright install
chromium` once first.

## What it models

- Income tax, USC and PRSI for 2026 and 2027 (Budget 2027), with joint assessment for married
  couples, age credits and the 65+ exemption.
- State Pension (Contributory) from the contribution record, deferral to 70, the qualified adult
  increase, living alone and over-80 increases.
- PRSAs and personal pensions, workplace DC schemes with AVCs, auto-enrolment (My Future Fund),
  defined benefit schemes (from a benefit statement, the Single Public Service Scheme or a final
  salary formula) and existing ARFs.
- Tax relief limits, the 25% lump sum on lifetime bands, ARF minimum withdrawals, the Standard Fund
  Threshold, and tax-aware drawdown that fills the 20% band before using savings.
- Death of a partner: spouse inherits the ARF, DB spouse's pension, reduced spending.
- Monte Carlo simulation, solvers for retirement age, spending and extra saving, and CSO life
  tables for the odds of living to the plan age.

The [How it works](src/app/pages/HowItWorksPage.tsx) page in the app lists every rule, its source
and what is left out.

## How the code is organised

```
src/
  engine/              Projection, Monte Carlo and solvers. No UI code and no Irish figures.
  jurisdictions/ie/    Irish rules: one data snapshot per tax year, plus tax, State Pension,
                       pension and life-table functions behind the Jurisdiction interface.
  app/                 React UI: pages, plan editors, charts, state and the analysis worker.
e2e/                   Playwright tests, including axe accessibility checks.
docs/                  How to update the rules for a new Budget.
```

- **The engine is a pure function.** `project(plan, jurisdiction)` returns a year-by-year
  projection, and lint stops `src/engine` and `src/jurisdictions` from importing UI code.
- **Countries plug in.** The engine only talks to a `Jurisdiction` (`src/engine/jurisdiction.ts`).
  Adding a second country means writing a new rules module, not changing the engine.
- **The heavy work runs off the main thread.** The steady projection takes about 1ms and runs as
  you type. Monte Carlo and the solvers run in a Web Worker and arrive a moment later.
- **Plans are validated at the edges.** Anything loaded from storage or a share link goes through
  the zod schema in `src/app/lib/schema.ts` first.

Stack: React 19, TypeScript 6, Vite 8, zustand, Radix primitives, d3-scale and d3-shape for the
charts, CSS Modules with design tokens, Vitest and Playwright.

## Updating for a new Budget

See [docs/updating-rules.md](docs/updating-rules.md). It is a data change in
`src/jurisdictions/ie/rules.ts` plus a test for any worked example the Department of Finance,
Revenue or DSP publishes.

## Deploying

`npm run build` produces a static site in `dist/`. Host it anywhere that serves static files and
sends unknown paths to `index.html`: `public/_redirects` does this on Netlify and Cloudflare
Pages. Share links rely on the URL fragment, so no server configuration is needed for them.

## Not financial advice

Retirement Compass is a planning tool. It simplifies some rules and cannot know a person's full
circumstances. Anyone acting on it should check their figures with their pension provider and
consider a financial adviser regulated by the Central Bank of Ireland.
