import type { ComponentType } from 'react'
import { AssumptionsEditor } from '@/app/editors/AssumptionsEditor'
import { PensionsEditor } from '@/app/editors/PensionsEditor'
import { PeopleEditor } from '@/app/editors/PeopleEditor'
import { SavingsEditor } from '@/app/editors/SavingsEditor'
import { SpendingEditor } from '@/app/editors/SpendingEditor'
import { WorkEditor } from '@/app/editors/WorkEditor'
import { WIZARD_STEPS } from '@/app/state/store'

export interface Step {
  slug: string
  title: string
  intro: string
  Editor: ComponentType
}

/** The plan sections, in wizard order. The edit drawer uses the same list as tabs. */
export const STEPS: Step[] = [
  {
    slug: 'you',
    title: 'About you',
    intro:
      'Start with who the plan is for. Ages set when pensions and the State Pension can be drawn.',
    Editor: PeopleEditor,
  },
  {
    slug: 'work',
    title: 'Work and State Pension',
    intro: 'Pay, when you plan to stop working, and your PRSI record for the State Pension.',
    Editor: WorkEditor,
  },
  {
    slug: 'pensions',
    title: 'Pensions',
    intro:
      'Every pension you have, through work or on your own, including any you no longer pay into.',
    Editor: PensionsEditor,
  },
  {
    slug: 'savings',
    title: 'Savings',
    intro: 'Money outside pensions, and any large sums you expect to come in or go out.',
    Editor: SavingsEditor,
  },
  {
    slug: 'spending',
    title: 'Spending',
    intro: 'What you would like to spend each year once you stop working.',
    Editor: SpendingEditor,
  },
  {
    slug: 'assumptions',
    title: 'Assumptions',
    intro: 'Inflation and investment returns. The defaults are reasonable if you are not sure.',
    Editor: AssumptionsEditor,
  },
]

if (STEPS.length !== WIZARD_STEPS) throw new Error('Wizard step count is out of sync')
