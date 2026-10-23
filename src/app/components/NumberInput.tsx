import { useState } from 'react'
import { useFieldIds } from './fieldContext'
import styles from './NumberInput.module.css'

type Unit = 'euro' | 'percent' | 'years' | 'plain'

interface NumberInputProps {
  /** null shows an empty field (with the placeholder). */
  value: number | null
  onChange: (value: number) => void
  /** Called when the field is cleared. Without it, clearing leaves the last value. */
  onClear?: () => void
  unit?: Unit
  min?: number
  max?: number
  /** Decimal places shown and accepted (percent is in percentage points). */
  decimals?: number
  /** Text after the number, such as "a month". */
  suffix?: string
  placeholder?: string
  width?: 'short' | 'full'
}

const display = (value: number | null, unit: Unit, decimals: number) => {
  if (value === null) return ''
  const shown = unit === 'percent' ? value * 100 : value
  return new Intl.NumberFormat('en-IE', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
    useGrouping: unit === 'euro',
  }).format(Number(shown.toFixed(decimals)))
}

/**
 * Text input for numbers that shows grouping (€62,000) and accepts what people type
 * ("62k", "62,000", "4.5"). The value is committed on every valid keystroke and tidied on blur.
 */
export function NumberInput({
  value,
  onChange,
  onClear,
  unit = 'plain',
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  decimals = unit === 'percent' ? 1 : 0,
  suffix,
  placeholder,
  width = 'full',
}: NumberInputProps) {
  const { inputId, hintId } = useFieldIds()
  // While editing, show exactly what was typed; otherwise show the tidied value.
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft ?? display(value, unit, decimals)

  const parse = (raw: string): number | null => {
    const cleaned = raw.replace(/[€,%\s]/g, '').toLowerCase()
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return null
    const multiplier = cleaned.endsWith('k') ? 1_000 : cleaned.endsWith('m') ? 1_000_000 : 1
    const n = Number(cleaned.replace(/[km]$/, '')) * multiplier
    if (!Number.isFinite(n)) return null
    const scaled = unit === 'percent' ? n / 100 : n
    return Math.min(Math.max(scaled, min), max)
  }

  return (
    <div className={[styles.wrap, width === 'short' ? styles.short : ''].join(' ')}>
      {unit === 'euro' ? (
        <span className={styles.prefix} aria-hidden="true">
          €
        </span>
      ) : null}
      <input
        id={inputId}
        aria-describedby={hintId}
        className={styles.input}
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onFocus={() => setDraft(display(value, unit, decimals))}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          setDraft(e.target.value)
          if (e.target.value.trim() === '' && onClear) {
            onClear()
            return
          }
          const parsed = parse(e.target.value)
          if (parsed !== null) onChange(parsed)
        }}
      />
      {unit === 'percent' || unit === 'years' || suffix ? (
        <span className={styles.suffix} aria-hidden="true">
          {unit === 'percent' ? '%' : unit === 'years' ? (suffix ?? 'years') : suffix}
        </span>
      ) : null}
    </div>
  )
}
