import type { Milestone, PlanWarning, Projection } from '@/engine/projection'
import type { Plan } from '@/engine/types'
import { euro, percent } from './format'
import { nameOf, personById, possessive } from './planHelpers'

function subject(plan: Plan, id: Milestone['personId']): string {
  const person = id ? personById(plan, id) : undefined
  return person ? nameOf(person) : 'You'
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Short label for a waypoint on the lifetime chart. */
export function milestoneLabel(plan: Plan, m: Milestone): string | null {
  const person = m.personId ? personById(plan, m.personId) : undefined
  const couple = plan.household.people.length === 2
  const who = person ? nameOf(person) : 'You'
  const whose = person ? possessive(person) : 'your'
  switch (m.kind) {
    case 'retire':
      return couple ? `${who} ${who === 'You' ? 'retire' : 'retires'}` : 'Retire'
    case 'statePension':
      return couple ? `${capital(whose)} State Pension` : 'State Pension'
    case 'dbPension':
      return couple ? `${capital(whose)} DB pension` : 'DB pension starts'
    case 'arfMinimumRises':
      return couple
        ? `${capital(whose)} ARF at ${percent(m.amount ?? 0.05)}`
        : `ARF minimum ${percent(m.amount ?? 0.05)}`
    case 'firstShortfall':
      return 'Money runs short'
    default:
      return null
  }
}

/** Plain sentence for a warning raised by the projection. */
export function warningText(plan: Plan, w: PlanWarning): string {
  const who = subject(plan, w.personId)
  const pension = plan.pensions.find((p) => p.id === w.pensionId)
  const pensionName = pension?.name ?? 'a pension'
  const you = who === 'You'
  switch (w.code) {
    case 'contributionsAboveReliefLimit':
      return `${you ? 'You pay' : `${who} pays`} ${euro(w.amount ?? 0)} a year into pensions, above the ${euro(w.limit ?? 0)} that gets tax relief at ${you ? 'your' : 'their'} age. The extra still goes in but gets no relief this year; it can be carried forward.`
    case 'noStatePensionEntitlement':
      return `On these figures ${you ? 'you would' : `${who} would`} not have the 10 years of paid PRSI needed for the State Pension (Contributory). The means-tested State Pension (Non-Contributory) may apply instead; it is not included here.`
    case 'standardFundThresholdExceeded':
      return `${pensionName} takes ${you ? 'your' : `${who}'s`} pensions ${euro(w.amount ?? 0)} over the Standard Fund Threshold in ${w.year}. The excess is taxed at 40% before you can draw it. Talk to an adviser about this one.`
    case 'lumpSumTaxed':
      return `The lump sum from ${pensionName} in ${w.year} goes past the €200,000 tax-free limit. The next €300,000 is taxed at 20% and anything above at your marginal rate.`
    case 'autoEnrolmentLumpSum':
      return `${pensionName} is paid out as cash at 66 under today's rules, so ${euro(w.amount ?? 0)} is taxed as income that year. If regulations allow a move to an ARF, choose "Draw it down" to see the difference.`
    case 'pensionNotAccessible':
      return `${you ? 'You retire' : `${who} retires`} before ${pensionName} can be drawn at ${w.amount}. Until then spending comes from other pensions and savings.`
    case 'unfundedExpense':
      return `Savings are not enough for the one-off expense in ${w.year}. The plan assumes the other ${euro(w.amount ?? 0)} comes from your pay.`
  }
}

export interface MilestoneItem {
  year: number
  label: string
  critical: boolean
}

/** Milestones grouped by year, with "Both retire" when a couple stop work together. */
export function milestoneItems(plan: Plan, projection: Projection): MilestoneItem[] {
  const earners = plan.household.people.filter((p) => p.work.kind !== 'notWorking').length
  const byYear = new Map<number, { labels: string[]; retiring: number; critical: boolean }>()
  for (const m of projection.milestones) {
    const label = milestoneLabel(plan, m)
    if (!label) continue
    const entry = byYear.get(m.year) ?? { labels: [], retiring: 0, critical: false }
    if (m.kind === 'retire') entry.retiring += 1
    if (!entry.labels.includes(label)) entry.labels.push(label)
    entry.critical ||= m.kind === 'firstShortfall'
    byYear.set(m.year, entry)
  }
  return [...byYear.entries()]
    .toSorted(([a], [b]) => a - b)
    .map(([year, e]) => {
      const both = earners === 2 && e.retiring === 2
      const labels = both
        ? ['Both retire', ...e.labels.filter((l) => !/ retires?$/.test(l))]
        : e.labels
      return { year, label: labels.join(', '), critical: e.critical }
    })
}
