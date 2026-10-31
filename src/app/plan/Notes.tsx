import type { Projection } from '@/engine/projection'
import type { Plan } from '@/engine/types'
import { Icon } from '@/app/components/Icon'
import { warningText } from '@/app/lib/describe'
import { euro, euroCents, percent } from '@/app/lib/format'
import { nameOf, personById, statePensionWeeklyToday } from '@/app/lib/planHelpers'
import styles from './plan.module.css'

interface Note {
  key: string
  tone: 'info' | 'warning'
  text: string
}

export function Notes({ plan, projection }: { plan: Plan; projection: Projection }) {
  const notes: Note[] = []

  const seen = new Set<string>()
  for (const w of projection.warnings) {
    const key = `${w.code}-${w.personId}-${w.pensionId}`
    if (seen.has(key)) continue
    seen.add(key)
    notes.push({ key, tone: 'warning', text: warningText(plan, w) })
  }

  for (const c of projection.contributions) {
    const person = personById(plan, c.personId)
    if (!person || c.own <= 0) continue
    const who = nameOf(person)
    const you = who === 'You'
    const extras = [
      c.employer > 0 ? `${you ? 'your' : 'their'} employer adds ${euro(c.employer / 12)}` : null,
      c.state > 0 ? `the State adds ${euro(c.state / 12)}` : null,
    ].filter(Boolean)
    notes.push({
      key: `contrib-${c.personId}`,
      tone: 'info',
      text: `${you ? 'You pay' : `${who} pays`} ${euro(c.own / 12)} a month into pensions, which costs ${euro((c.own - c.taxRelief) / 12)} after tax relief${extras.length ? `, and ${extras.join(' and ')}` : ''}.`,
    })
  }

  for (const person of plan.household.people) {
    if (person.statePension.entitlement !== 'own') continue
    const { weekly, share } = statePensionWeeklyToday(plan, person)
    if (share <= 0) continue
    const who = nameOf(person)
    notes.push({
      key: `sp-${person.id}`,
      tone: 'info',
      text: `${who === 'You' ? 'Your' : `${who}'s`} State Pension from ${person.statePension.claimAge}: about ${euroCents(weekly)} a week in today's money, ${percent(share)} of the full rate. It is taxed as income but has no USC or PRSI.`,
    })
  }

  const hasArf =
    plan.pensions.some((p) => p.type !== 'definedBenefit') ||
    projection.milestones.some((m) => m.kind === 'drawPension')
  if (hasArf) {
    notes.push({
      key: 'arf',
      tone: 'info',
      text: 'Pension pots move into an ARF when you start drawing them. The plan takes at least the minimum Revenue expects (4% a year from 61, 5% from 71) and draws extra up to the 20% tax band before using savings.',
    })
  }

  if (notes.length === 0) return null

  return (
    <section className={styles.section} aria-labelledby="notes">
      <h2 id="notes">Things to know</h2>
      <ul className={styles.notes}>
        {notes.map((n) => (
          <li
            key={n.key}
            className={[styles.note, n.tone === 'warning' ? styles.noteWarning : ''].join(' ')}
          >
            {n.tone === 'warning' ? (
              <span className={styles.noteIcon}>
                <Icon name="warning" />
              </span>
            ) : null}
            <span>{n.text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
