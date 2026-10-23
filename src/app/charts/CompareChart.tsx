import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { scaleLinear } from 'd3-scale'
import { curveMonotoneX, line } from 'd3-shape'
import { euro, euroCompact } from '@/app/lib/format'
import styles from './charts.module.css'
import { SCENARIO_COLORS } from './series'
import { useElementWidth } from './useElementWidth'

export interface CompareSeries {
  id: string
  name: string
  startYear: number
  values: number[]
}

export function CompareChart({
  series,
  birthYear,
  ageLabel,
  height = 340,
}: {
  series: CompareSeries[]
  birthYear: number
  ageLabel: string
  height?: number
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hoverYear, setHoverYear] = useState<number | null>(null)

  const first = Math.min(...series.map((s) => s.startYear))
  const last = Math.max(...series.map((s) => s.startYear + s.values.length - 1))
  const margin = { top: 12, right: 96, bottom: 30, left: 52 }
  const x = scaleLinear()
    .domain([first, last])
    .range([margin.left, width - margin.right])
  const yMax = Math.max(1, ...series.flatMap((s) => s.values)) * 1.08
  const y = scaleLinear()
    .domain([0, yMax])
    .nice(5)
    .range([height - margin.bottom, margin.top])

  const valueAt = (s: CompareSeries, year: number) => s.values[year - s.startYear]

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const yr = Math.round(x.invert(((e.clientX - rect.left) / rect.width) * width))
    setHoverYear(Math.min(Math.max(yr, first), last))
  }
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setHoverYear((h) => Math.min(last, (h ?? first - 1) + 1))
    else if (e.key === 'ArrowLeft') setHoverYear((h) => Math.max(first, (h ?? last + 1) - 1))
    else if (e.key === 'Escape') setHoverYear(null)
    else return
    e.preventDefault()
  }

  // End labels, nudged apart only when they would overlap.
  const ends = series
    .map((s, i) => ({ s, i, y: y(s.values.at(-1) ?? 0), x: x(s.startYear + s.values.length - 1) }))
    .toSorted((a, b) => a.y - b.y)
  for (let k = 1; k < ends.length; k++) {
    if (ends[k]!.y - ends[k - 1]!.y < 14) ends[k]!.y = ends[k - 1]!.y + 14
  }

  const hx = hoverYear === null ? 0 : x(hoverYear)

  return (
    <figure className={styles.figure} ref={ref}>
      <ul className={styles.legend}>
        {series.map((s, i) => (
          <li key={s.id} className={styles.legendItem}>
            <span className={styles.lineSwatch} style={{ background: SCENARIO_COLORS[i % 3] }} />
            {s.name}
          </li>
        ))}
      </ul>
      <svg
        className={styles.svg}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="application"
        aria-label="Pensions and savings over time for each scenario, typical returns, today's money. Use the arrow keys to read each year."
        tabIndex={0}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setHoverYear(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setHoverYear(null)}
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
        {x.ticks(Math.max(2, Math.floor(width / 90))).map((yr) => (
          <text
            key={yr}
            className={styles.tick}
            x={x(yr)}
            y={height - margin.bottom + 18}
            textAnchor="middle"
          >
            {Math.round(yr) - birthYear}
          </text>
        ))}
        <text className={styles.axisTitle} x={width - margin.right} y={height - 1} textAnchor="end">
          {ageLabel}
        </text>
        {series.map((s, i) => (
          <path
            key={s.id}
            fill="none"
            stroke={SCENARIO_COLORS[i % 3]}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            d={
              line<number>()
                .x((_, k) => x(s.startYear + k))
                .y((v) => y(v))
                .curve(curveMonotoneX)(s.values) ?? ''
            }
          />
        ))}
        {ends.map(({ s, i, y: ly, x: lx }) => (
          <g key={s.id}>
            <line
              x1={lx + 6}
              x2={lx + 16}
              y1={ly}
              y2={ly}
              stroke={SCENARIO_COLORS[i % 3]}
              strokeWidth={2}
            />
            <text className={styles.waypointLabel} x={lx + 20} y={ly} dy="0.32em">
              {s.name.length > 11 ? `${s.name.slice(0, 10)}…` : s.name}
            </text>
          </g>
        ))}
        {hoverYear !== null ? (
          <g aria-hidden="true">
            <line
              className={styles.crosshair}
              x1={hx}
              x2={hx}
              y1={margin.top}
              y2={height - margin.bottom}
            />
            {series.map((s, i) => {
              const v = valueAt(s, hoverYear)
              return v === undefined ? null : (
                <circle
                  key={s.id}
                  className={styles.hoverDot}
                  cx={hx}
                  cy={y(v)}
                  r={4.5}
                  fill={SCENARIO_COLORS[i % 3]}
                />
              )
            })}
          </g>
        ) : null}
      </svg>
      {hoverYear !== null ? (
        <div
          className={styles.tooltip}
          style={{
            transform: `translate(${hx > width * 0.6 ? hx - 12 : hx + 12}px, 40px) translateX(${hx > width * 0.6 ? '-100%' : '0'})`,
          }}
          role="status"
        >
          <div className={styles.tooltipTitle}>
            {hoverYear}, age {hoverYear - birthYear}
          </div>
          {series.map((s, i) => {
            const v = valueAt(s, hoverYear)
            return v === undefined ? null : (
              <div key={s.id} className={styles.tooltipRow}>
                <span className={styles.key} style={{ background: SCENARIO_COLORS[i % 3] }} />
                <span className={styles.tooltipValue}>{euro(v)}</span>
                <span className={styles.tooltipLabel}>{s.name}</span>
              </div>
            )
          })}
        </div>
      ) : null}
    </figure>
  )
}
