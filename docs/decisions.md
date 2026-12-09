# Architectural and Statutory Decisions

This document records non-obvious external constraints, statutory sources, and architectural decisions that are intentionally kept out of inline code comments.

## Statutory Sources — Irish Tax, State Pension, and Pensions (`src/jurisdictions/ie/`)

Verified 23 October 2026.

- **Department of Finance**: Budget 2027 Tax Policy Changes (6 October 2026), legislated by Finance (No. 2) Bill 2026 (`rules2027` in `src/jurisdictions/ie/rules.ts`).
- **Revenue**: Tax rates and bands; USC manual TDM 18D-00-01; Pensions Manual chapters 3, 21, 23, 24, 25, 27, 28, 32.
- **Department of Social Protection (DSP)**: Budget 2026 and Budget 2027 rate tables; State Pension (Contributory) operational guidelines.
  - 2026 deferral rates: EUR 299.30 at 66, EUR 313.40 at 67, EUR 328.90 at 68, EUR 345.70 at 69, EUR 363.90 at 70 (`deferralFactors2026`).
  - Qualified adult upper income limit rises from EUR 310 to EUR 340 in July 2027.
  - Total Contributions Approach (TCA) divides paid contributions plus credits and HomeCaring periods (together capped at 20 years / 1,040 contributions) by 2,080 (40 years) and truncates the percentage of the maximum rate to two decimal places (e.g. 1,817 contributions gives 87.35%; Citizens Information 1,469 gives 70.62%). DSP also calculates a yearly-average rate for people drawing before 2034 and pays the higher of the two, so TCA alone can understate the rate for some near-term retirees.
  - Qualified adult means test uses a straight-line taper between the lower and upper limits as a close approximation of DSP's stepped bands.
- **Automatic Enrolment Retirement Savings System Act 2024**: sections 50, 58, and 61 (`AUTO_ENROLMENT_PHASES`). Contributions are a share of gross pay up to the earnings cap; the State adds its share instead of income tax relief.
- **Schedule 23B TCA (DB Valuation Factors)**: Factors as at October 2026 (`dbValuationFactors`). Budget 2027 announced revised factors from 1 January 2027, which were not in the Finance (No. 2) Bill 2026 as initiated.
- **Employee Class A PRSI (`PRSI_RATE_BY_YEAR`)**: Averaged over each calendar year because statutory rate changes take effect on 1 October (4.2% to September 2026, 4.35% from October 2026, 4.5% from October 2027; held at 4.5% thereafter). People born on or after 1 January 1958 pay PRSI until State Pension (Contributory) is awarded or age 70. ARF and vested PRSA withdrawals carry Class S PRSI below age 66.
- **Standard Fund Threshold (`SFT_BY_YEAR`)**: Set in statute to 2029 (EUR 2.0m in 2025 rising EUR 200k/year to EUR 2.8m in 2029); from 2030 indexed to average weekly earnings and never falls.
- **Rule indexation (`src/jurisdictions/ie/index.ts`)**: Years after the latest Budget snapshot move tax bands, credits, and thresholds with inflation (when indexation is enabled) and State Pension rates with inflation plus real growth. Lump sum limits (first EUR 200,000 tax-free, next EUR 300,000 up to EUR 500,000 taxed at the 20% standard rate, excess above EUR 500,000 taxed as income at the marginal rate), the EUR 2m ARF threshold, and the EUR 115,000 pension relief earnings cap stay fixed in nominal terms, matching Irish policy since 2011–2015.
- **Imputed distribution (`src/jurisdictions/ie/pensions.ts`)**: Applies from the first tax year a person is aged 60 (or 70 for the higher rate) for the whole tax year, meaning 60 on 1 January (age 61 by year-end).
- **Public service DB schemes (`src/jurisdictions/ie/pensions.ts`)**:
  - Single Public Service Pension Scheme (2012 Act s19): 0.58% of pay up to 3.74x yearly State Pension (Contributory), 1.25% above that, plus 3.75% lump sum; built-up amounts rise with CPI.
  - Post-April 1995 co-ordinated schemes: 1/80th of (pay less 2x yearly State Pension) per year of service (Local Government phrasing; mathematically equivalent to the teachers' 1/200th-plus-1/80th wording).

## Mortality and Life Expectancy (`src/jurisdictions/ie/data/lifeTable.ts`, `lifeExpectancy.ts`)

- **Base table**: CSO Irish Life Tables No. 17 (2015–2017, centred on 2016), Tables 1 and 2 (`qx` for ages 0–105, rounded to 8 significant figures). Published 7 July 2020, amended 9 November 2020. Source: `https://www.cso.ie/en/releasesandpublications/er/ilt/irishlifetablesno172015-2017/`. Generated from CSO xlsx files; do not edit by hand.
- **Mortality improvement**: 2% per year to 2026 aligns the 2016 base table with the observed rise in Irish life expectancy at 65 between 2016 and 2024 (men 18.3 to 19.8, women 21.0 to 22.2). From 2027, 1.5% per year matches the long-term rate in CSO population projections and the Society of Actuaries in Ireland 2022 paper (applying the CSO 2.5% short-term rate for decades overstates survival to 95). Improvements taper linearly to zero between ages 90 and 100.

## Architecture and Code Quality Guardrails

- **Layer boundaries**: `src/engine/` and `src/jurisdictions/` are pure domain layers and must never import `src/app/`, React, Zustand, or Radix. Enforced by both `oxlint` (`no-restricted-imports`) and ESLint (`cstack/no-cross-layer-imports`).
- **Lifecycle-safe hooks**: Direct `useEffect` and raw imperative timers (`setTimeout`, `setInterval`, `requestAnimationFrame`, `requestIdleCallback`) are forbidden in product components and engine modules; they are confined to `src/app/hooks/`.
- **Zero comments and zero suppressions**: Enforced by ESLint (`cstack/no-comments`, `@typescript-eslint/ban-ts-comment`, `@typescript-eslint/no-explicit-any`) and the un-bypassable Vitest invariant test in `src/test/invariants.suppression.test.ts`.
- **No backend / static SPA**: `scripts/verify-runtime.ts` serves `dist/` over an ephemeral `127.0.0.1` loopback HTTP server to verify production bundle integrity, asset delivery, and engine domain invariants without a persistent server.
