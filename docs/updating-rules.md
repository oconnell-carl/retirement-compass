# Updating the Irish rules

Each Budget (usually the first or second Tuesday of October) changes some figures from the
following 1 January. Updating is a data change; the engine does not need to change unless the
structure of a rule changes.

## Checklist

1. **Read the primary sources.** Take every figure from the primary source, not a summary:
   - Dept of Finance "Tax Policy Changes" book for income tax bands, credits and USC.
   - DSP Budget page for State Pension rates, the qualified adult increase, the living alone
     increase and the qualified adult income limits.
   - Revenue's tax rates page and the Pensions Manual for pension rules.
   - The PRSI roadmap (DSP) for Class A and Class S rates and their October change dates.
2. **Add a snapshot.** In `src/jurisdictions/ie/rules.ts`, create `rulesYYYY` by spreading the
   previous year's snapshot, change only what the Budget changed, and add it to `RULE_YEARS`.
3. **Update the year tables** in the same file if they changed: `PRSI_RATE_BY_YEAR` (average the
   rate over the calendar year when it changes on 1 October), `SFT_BY_YEAR` and
   `AUTO_ENROLMENT_PHASES`.
4. **Deferred State Pension rates.** DSP publishes the 67 to 70 rates some time after the Budget.
   When it does, check that `deferralFactors` still match (rate at age ÷ rate at 66).
5. **Add a test.** If the Department of Finance book includes worked examples (it usually has
   "pen pictures"), add one to `src/jurisdictions/ie/ie.test.ts`.
6. **Update the copy** that names the Budget: the footer in `src/app/Layout.tsx`, the How it works
   page, and the tax band switch label in `src/app/editors/AssumptionsEditor.tsx`.
7. Run `npm run check` and `npm run e2e`.

## Things to watch

- The age-related factors for valuing DB pensions against the Standard Fund Threshold were due to
  change from 1 January 2027, but the new factors were not in the Finance (No. 2) Bill 2026 as
  initiated. Update `dbValuationFactors` once they are published.
- The reduced USC rate for medical card holders under 70 ends after 2027 unless extended. The
  planner does not model it, but mention it on How it works if that changes.
- Auto-enrolment is paid as a lump sum at 66 under the Act. If regulations allow moving it into an
  ARF, change the default `payout` in `src/engine/factories.ts` and the wording in the pension
  editor.
- The CSO is due to publish Irish Life Tables No. 18 (2021 to 2023). When it does, regenerate
  `src/jurisdictions/ie/data/lifeTable.ts` from the new tables and update `LIFE_TABLE_BASE_YEAR`.
