import { newId } from '@/engine/factories'
import { shiftRetirement, withExtraSaving } from '@/engine/solvers'
import type { Plan } from '@/engine/types'

/** Temporary changes layered over the saved plan while someone explores options. */
export interface WhatIf {
  retirementShift: number
  /** Yearly spending, or null to keep the plan's. */
  spending: number | null
  extraMonthly: number
}

export const NO_CHANGES: WhatIf = { retirementShift: 0, spending: null, extraMonthly: 0 }

export function hasChanges(w: WhatIf): boolean {
  return w.retirementShift !== 0 || w.spending !== null || w.extraMonthly > 0
}

/**
 * The plan with the changes applied. With `keep`, the extra saving becomes a normal PRSA
 * the user can edit, instead of the solver's placeholder.
 */
export function applyWhatIf(plan: Plan, w: WhatIf, keep = false): Plan {
  if (!hasChanges(w)) return plan
  let next = shiftRetirement(plan, w.retirementShift)
  if (w.spending !== null) next = { ...next, spending: { ...next.spending, annual: w.spending } }
  if (w.extraMonthly > 0) {
    next = withExtraSaving(next, w.extraMonthly)
    if (keep) {
      next = {
        ...next,
        pensions: next.pensions.map((p) =>
          p.id === '__extra-saving' ? { ...p, id: newId('pension'), name: 'Extra PRSA saving' } : p,
        ),
      }
    }
  }
  return next
}
