# Retirement Compass Feature Map

Shared vocabulary of user-facing routes, landmarks, interactive controls, local state/worker backing, and runtime verification flows. Agents use this map instead of guessing UI structure.

## Top-level Navigation

| Route / Surface                             | Component / Landmark                                                                                          | Key User Actions                                                                                                                       | Backing State / Computation                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Home** (`/`)                              | `HomePage` (`<main id="main">`)                                                                               | Inspect live example projection, open wizard (`/start`), resume saved plan (`/plan`)                                                   | `usePlanAnalysis(example)`, `useAppStore` (`localStorage` persisted Zustand store)                           |
| **Setup Wizard** (`/start`, `/start/:step`) | `WizardPage` (`nav[aria-label="Plan steps"]`, `section[aria-labelledby="step-title"]`)                        | Step through People, Work, Pensions, Savings, Spending, Assumptions; view live "So far" summary; finish to `/plan`                     | `STEPS` editors, `project(plan, ireland)`, `useAppStore`                                                     |
| **Your Plan** (`/plan`)                     | `PlanPage` (`ScenarioBar`, `Answer`, `Levers`, `RouteMap`, `IncomeChart`, `YearTable`, `Notes`, `EditDrawer`) | Adjust what-if levers, switch/copy/rename/delete scenarios, copy share link (`#plan=...`), open Edit Drawer, inspect chart table views | `usePlanAnalysis` (Web Worker `analysis.worker.ts` for Monte Carlo + solvers), `shareUrl` / `readSharedPlan` |
| **Compare** (`/compare`)                    | `ComparePage` (`CompareChart`)                                                                                | Compare two saved scenarios side by side (shown when `scenarios.length > 1`)                                                           | `usePlanAnalysis`, `useAppStore`                                                                             |
| **Print / PDF** (`/print`)                  | `PrintPage` (`article`)                                                                                       | Review print-formatted summary and trigger `window.print()` once simulation finishes                                                   | `usePlanAnalysis(plan, { delay: 0 })`, `useAutoPrint`                                                        |
| **How It Works** (`/how-it-works`)          | `HowItWorksPage`                                                                                              | Read Irish Budget 2027 tax, USC, PRSI, State Pension, and drawdown methodology                                                         | `src/jurisdictions/ie/rules.ts`                                                                              |
| **Global Shell** (`Layout`)                 | `header`, `nav[aria-label="Main"]`, `ThemeToggle`, `SharedPlanPrompt`, `footer`                               | Toggle System/Light/Dark theme, accept or dismiss `#plan=...` shared plan dialog                                                       | `useDocumentTheme`, `useScrollToTopOnRouteChange`, `useStripSharedPlanHash`                                  |

## Reusable Runtime Verification

### 1. Fast automated flow check

```bash
npm run build && npm run verify:runtime
```

Starts an ephemeral `127.0.0.1` HTTP server serving `dist/` and verifies:

- Production bundle presence (`dist/index.html`) and built JS/CSS asset chunks
- Ephemeral HTTP root and built module script delivery (`200 OK`)
- SPA route fallback (`/plan`, `/start/people`, `/how-it-works` serve app shell)
- Path traversal security boundary (`GET /../package.json` is rejected and missing assets return `404`)

### 2. Full browser and accessibility check

```bash
npm run e2e
```

Runs Playwright tests and `@axe-core/playwright` audits across desktop and mobile in light and dark themes.

### 3. Interactive UI verification via T3 Code Browser Preview

When running in T3 Code, verify UI changes against the live dev server (`npm run dev` on port `5173`) using T3's `preview_*` tools:

1. `preview_open` with `target: { kind: "environment-port", port: 5173 }`.
2. `preview_snapshot` to inspect the accessibility tree and confirm zero console/page errors.
3. Exercise each changed surface via `preview_act`:
   - **Home (`/`)**: confirm example plan renders and "Start a plan" navigates into `/start`.
   - **Wizard (`/start/:step`)**: step through inputs and confirm "So far" updates and "See your plan" lands on `/plan`.
   - **Plan (`/plan`)**: adjust a lever, save a copy in `ScenarioBar`, and toggle theme in `Layout`.
4. Close the verification tab with `t3_preview_close` when finished.
