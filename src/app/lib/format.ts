const LOCALE = 'en-IE'

const euroFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})
const euroCentsFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const numberFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

export function euro(value: number): string {
  return euroFormat.format(Math.round(value))
}

/**
 * For projected totals, where euro precision would be false precision: €584,000, €12,300,
 * €940. Rounds to three significant figures.
 */
export function euroRounded(value: number): string {
  const abs = Math.abs(value)
  if (abs < 1_000) return euro(Math.round(value / 10) * 10)
  const magnitude = 10 ** (Math.floor(Math.log10(abs)) - 2)
  return euro(Math.round(value / magnitude) * magnitude)
}

export function euroCents(value: number): string {
  return euroCentsFormat.format(value)
}

/** €850, €12k, €1.2m: for axes and tight spaces. */
export function euroCompact(value: number): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000
    return `${sign}€${m >= 10 ? Math.round(m) : m.toFixed(1).replace(/\.0$/, '')}m`
  }
  if (abs >= 1_000) return `${sign}€${Math.round(abs / 1_000)}k`
  return `${sign}€${Math.round(abs)}`
}

export function number(value: number): string {
  return numberFormat.format(value)
}

export function percent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`
}

/** "1 in 4" style odds for a probability, for plain-language summaries. */
export function oddsInWords(probability: number): string {
  if (probability >= 0.95) return 'almost certain'
  if (probability <= 0.02) return 'less than 1 in 50'
  const candidates = [2, 3, 4, 5, 10, 20, 50]
  let best = 2
  for (const d of candidates) {
    if (Math.abs(1 / d - probability) < Math.abs(1 / best - probability)) best = d
  }
  const asOneIn = Math.abs(1 / best - probability) < 0.04
  if (asOneIn) return `1 in ${best}`
  return `${Math.round(probability * 10)} in 10`
}

export function list(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}
