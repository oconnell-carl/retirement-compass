# Holdout cases

Acceptance criteria the writer may not edit. Each case is a published worked example
— a household, the figures the app must produce, and where the source says so.

- `cases/*.json`: one case per file. Data, not code.
- `holdout.test.ts`: applies every case to the tax engine.

This directory is in the tier map at tier C and in `CLAUDE.md`'s out-of-scope list.
`.github/workflows/cstack-holdout.yml` fails any pull request that touches it, so an
edit here is a deliberate owner act, never a writer's convenience (`D4`, `D17`).

## Adding a case

1. Find a worked example from Revenue, the Dept of Finance or the Dept of Social
   Protection, for the tax year it applies to.
2. Write the JSON: `id`, `source` (with the date you checked it), `year`, the input
   household, and the figures the source states.
3. Run `npm run test`. A failure is either a real defect or a wrong reading of the
   source; decide which before changing anything.

Do not add a case to make a failing test pass. A case that contradicts the code is
the most valuable case in the file.
