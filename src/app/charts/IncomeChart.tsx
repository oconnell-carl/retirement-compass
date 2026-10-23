/**
 * Where retirement spending money comes from each year, after tax, per month in today's
 * money. Stacked by source, with the spending target as a line.
 */

import { useState, type KeyboardEvent } from 'react'
import { scaleBand, scaleLinear } from 'd3-scale'
import type { IncomeSources, Projection } from '@/engine/projection'
import type { Plan } from '@/engine/types'
import { Button } from '@/app/components/Button'
import { euro, euroCompact } from '@/app/lib/format'
import { nameOf } from '@/app/lib/planHelpers'
import styles from './charts.module.css'
import { SOURCES } from './series'
import { useElementWidth } from './useElementWidth'

type Source = keyof IncomeSources

const GAP = 2

interface Column {
  year: number
  age: number
  values: Record<Source, number>
  shortfall: number
  target: number
}

export function IncomeChart({
  plan,
  projection,
  height = 300,
}: {
  plan: Plan
  projection: Projection
  height?: number
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)
  const p1 = plan.household.people[0]!

  const columns: Column[] = projection.years
    .filter((y) => y.phase !== 'working')
    .map((y) => {
      const perMonth = (v: number) => v / y.deflator / 12
      const values = Object.fromEntries(
        SOURCES.map((s) => [s.key, perMonth(y.net[s.key])]),
      ) as Record<Source, number>
      return {
        year: y.year,
        age: y.year - p1.birthYear,
        values,
        shortfall: perMonth(y.shortfall),
        target: perMonth(y.spendingTarget),
      }
    })

  if (columns.length === 0) {
    return <p className={styles.tooltipLabel}>Retirement starts after the end of the plan.</p>
  }

  const present = SOURCES.filter((s) => columns.some((c) => c.values[s.key] > 1))
  const hasShortfall = columns.some((c) => c.shortfall > 1)

  const margin = { top: 12, right: 12, bottom: 30, left: 52 }
  const plotBottom = height - margin.bottom
  const x = scaleBand<number>()
    .domain(columns.map((c) => c.year))
    .range([margin.left, width - margin.right])
    .paddingInner(0.25)
  const barWidth = Math.min(24, x.bandwidth())
  const offset = (x.bandwidth() - barWidth) / 2
  const totals = columns.map(
    (c) => present.reduce((s, src) => s + c.values[src.key], 0) + c.shortfall,
  )
  const yMax = Math.max(...totals, ...columns.map((c) => c.target), 1) * 1.08
  const y = scaleLinear().domain([0, yMax]).nice(5).range([plotBottom, margin.top])
  const step = Math.max(1, Math.ceil(columns.length / Math.max(2, Math.floor(width / 64))))

  const targetPath = columns
    .map((c, i) => {
      const left = x(c.year)!
      const right = left + x.bandwidth()
      return `${i === 0 ? 'M' : 'L'}${left},${y(c.target)}H${right}`
    })
    .join('')

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const max = columns.length - 1
    if (event.key === 'ArrowRight') setHover((h) => Math.min(max, (h ?? -1) + 1))
    else if (event.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? max + 1) - 1))
    else if (event.key === 'Escape') setHover(null)
    else return
    event.preventDefault()
  }

  const hovered = hover === null ? null : columns[hover]
  const hoverX = hovered ? x(hovered.year)! + x.bandwidth() / 2 : 0

  return (
    <figure className={styles.figure} ref={ref}>
      <ul className={styles.legend}>
        {present.map((s) => (
          <li key={s.key} className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
        {hasShortfall ? (
          <li className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: 'var(--critical)' }} />
            Not covered
          </li>
        ) : null}
        <li className={styles.legendItem}>
          <span className={styles.lineSwatch} style={{ background: 'var(--ink)' }} />
          Spending target
        </li>
      </ul>

      <svg
        className={styles.svg}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="application"
        aria-label="Monthly income in retirement by source, after tax, in today's money. Use the arrow keys to read each year."
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
      >
        {y.ticks(5).map((t) => (
          <g key={t}>
            <line
              className={t === 0 ? styles.baseline : styles.gridLine}
              x1={margin.left}
              x2={width - margin.right}
              y1={y(t)}
              y2={y(t)}
            />
            <text className={styles.tick} x={margin.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {euroCompact(t)}
            </text>
          </g>
        ))}

        {columns.map((c, i) => {
          let base = 0
          const segments = [
            ...present.map((s) => ({
              key: s.key as string,
              value: c.values[s.key],
              color: s.color,
            })),
            { key: 'shortfall', value: c.shortfall, color: 'var(--critical)' },
          ].filter((s) => s.value > 0.5)
          const left = x(c.year)! + offset
          return (
            <g
              key={c.year}
              onPointerEnter={() => setHover(i)}
              opacity={hover !== null && hover !== i ? 0.7 : 1}
            >
              <rect
                x={x(c.year)}
                y={margin.top}
                width={x.bandwidth()}
                height={plotBottom - margin.top}
                fill="transparent"
              />
              {segments.map((s, k) => {
                const y0 = y(base)
                base += s.value
                const y1 = y(base)
                const top = k === segments.length - 1
                const h = Math.max(0, y0 - y1 - (k > 0 ? GAP : 0))
                const yTop = y1
                const r = top ? Math.min(4, h, barWidth / 2) : 0
                // Square at the baseline, rounded at the data end.
                const d = `M${left},${yTop + h}V${yTop + r}${r ? `Q${left},${yTop} ${left + r},${yTop}` : ''}H${left + barWidth - r}${r ? `Q${left + barWidth},${yTop} ${left + barWidth},${yTop + r}` : ''}V${yTop + h}Z`
                return <path key={s.key} d={d} fill={s.color} />
              })}
            </g>
          )
        })}

        <path
          d={targetPath}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {columns.map((c, i) =>
          i % step === 0 ? (
            <text
              key={c.year}
              className={styles.tick}
              x={x(c.year)! + x.bandwidth() / 2}
              y={plotBottom + 18}
              textAnchor="middle"
            >
              {c.age}
            </text>
          ) : null,
        )}
        <text className={styles.axisTitle} x={width - margin.right} y={height - 1} textAnchor="end">
          {nameOf(p1) === 'You' ? 'Your age' : `${nameOf(p1)}'s age`}
        </text>
      </svg>

      {hovered ? (
        <div
          className={styles.tooltip}
          style={{
            transform: `translate(${hoverX > width * 0.6 ? hoverX - 12 : hoverX + 12}px, 40px) translateX(${hoverX > width * 0.6 ? '-100%' : '0'})`,
          }}
          role="status"
        >
          <div className={styles.tooltipTitle}>
            {hovered.year}, age {hovered.age}, per month
          </div>
          {present.map((s) =>
            hovered.values[s.key] > 0.5 ? (
              <div key={s.key} className={styles.tooltipRow}>
                <span className={styles.key} style={{ background: s.color }} />
                <span className={styles.tooltipValue}>{euro(hovered.values[s.key])}</span>
                <span className={styles.tooltipLabel}>{s.label}</span>
              </div>
            ) : null,
          )}
          {hovered.shortfall > 0.5 ? (
            <div className={styles.tooltipRow}>
              <span className={styles.key} style={{ background: 'var(--critical)' }} />
              <span className={styles.tooltipValue}>{euro(hovered.shortfall)}</span>
              <span className={styles.tooltipLabel}>not covered</span>
            </div>
          ) : null}
          <div className={styles.tooltipRow}>
            <span className={styles.key} style={{ background: 'var(--ink)' }} />
            <span className={styles.tooltipValue}>{euro(hovered.target)}</span>
            <span className={styles.tooltipLabel}>spending target</span>
          </div>
        </div>
      ) : null}

      <Button
        variant="quiet"
        size="sm"
        className={styles.tableToggle}
        data-print-hide
        onClick={() => setShowTable((v) => !v)}
        aria-expanded={showTable}
      >
        {showTable ? 'Hide the table' : 'Show as a table'}
      </Button>
      {showTable ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className="visually-hidden">
              Monthly income in retirement after tax, today's money
            </caption>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Age</th>
                {present.map((s) => (
                  <th key={s.key} scope="col">
                    {s.label}
                  </th>
                ))}
                {hasShortfall ? <th scope="col">Not covered</th> : null}
                <th scope="col">Target</th>
              </tr>
            </thead>
            <tbody>
              {columns.map((c) => (
                <tr key={c.year}>
                  <td>{c.year}</td>
                  <td>{c.age}</td>
                  {present.map((s) => (
                    <td key={s.key}>{euro(c.values[s.key])}</td>
                  ))}
                  {hasShortfall ? <td>{euro(c.shortfall)}</td> : null}
                  <td>{euro(c.target)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </figure>
  )
}
