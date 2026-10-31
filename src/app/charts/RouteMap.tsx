/**
 * The lifetime chart: pots and savings in today's money from now to the end of the plan,
 * drawn like a survey map. Monte Carlo percentiles are contour lines with labels on the
 * lines; milestones are trig-point triangles on a track above the plot.
 */

import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { scaleLinear } from 'd3-scale'
import { area, curveMonotoneX, line } from 'd3-shape'
import type { SimulationSummary, WealthBand } from '@/engine/montecarlo'
import type { Projection } from '@/engine/projection'
import type { Plan } from '@/engine/types'
import { Button } from '@/app/components/Button'
import { milestoneItems } from '@/app/lib/describe'
import { euro, euroCompact } from '@/app/lib/format'
import { nameOf } from '@/app/lib/planHelpers'
import styles from './charts.module.css'
import { useElementWidth } from './useElementWidth'

interface RouteMapProps {
  plan: Plan
  projection: Projection
  simulation: SimulationSummary | null
  pending?: boolean
  height?: number
  /** Home page version: no waypoints, hover or table. */
  minimal?: boolean
  title?: string
}

interface Waypoint {
  year: number
  label: string
  critical: boolean
  row: number
  anchorEnd: boolean
}

const ROW_HEIGHT = 16
const CHAR_WIDTH = 6.4
const MAX_ROWS = 4
/** Below this width the labels move to a list under the chart. */
const LABELS_MIN_WIDTH = 600

/**
 * Place labels in rows above the track, like flags: each label starts at its triangle and a
 * thin leader drops to it. A label goes in the lowest row where it does not collide.
 */
function layoutWaypoints(
  items: Array<{ year: number; label: string; critical: boolean }>,
  x: (year: number) => number,
  right: number,
): { waypoints: Waypoint[]; rows: number } {
  const rowEnds: number[] = []
  const waypoints: Waypoint[] = []
  for (const item of items) {
    const width = item.label.length * CHAR_WIDTH
    const px = x(item.year)
    const anchorEnd = px - 3 + width > right
    const start = anchorEnd ? px + 3 - width : px - 3
    const end = anchorEnd ? px + 3 : px - 3 + width
    let row = rowEnds.findIndex((e) => start > e + 12)
    if (row === -1) {
      if (rowEnds.length >= MAX_ROWS) continue
      row = rowEnds.length
      rowEnds.push(end)
    } else rowEnds[row] = end
    waypoints.push({ ...item, row, anchorEnd })
  }
  return { waypoints, rows: rowEnds.length }
}

export function RouteMap({
  plan,
  projection,
  simulation,
  pending = false,
  height = 400,
  minimal = false,
  title = 'Your pensions and savings over time',
}: RouteMapProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)

  const p1 = plan.household.people[0]!
  const p2 = plan.household.people[1]
  const years = projection.wealthReal.map((_, i) => plan.startYear + i)
  const first = years[0] ?? plan.startYear
  const last = years.at(-1) ?? first + 1

  const bandByYear = useMemo(() => {
    const map = new Map<number, WealthBand>()
    for (const b of simulation?.bands ?? []) map.set(b.year, b)
    return map
  }, [simulation])
  const bands = years.map((y) => bandByYear.get(y)).filter((b): b is WealthBand => b !== undefined)
  const hasBands = bands.length === years.length && bands.length > 0

  const items = useMemo(() => milestoneItems(plan, projection), [projection, plan])

  // The home chart keeps the map language without interaction: the contour labels and one
  // retirement trig point, when there is room for them.
  const annotateMinimal = minimal && width >= 440
  const minimalMarker = annotateMinimal
    ? items.find((item) => /retire/i.test(item.label))
    : undefined

  const marginLeft = 52
  const marginRight = 12
  const x = scaleLinear()
    .domain([first, last])
    .range([marginLeft, Math.max(marginLeft + 10, width - marginRight)])
  const plotRight = width - marginRight
  const labelsOnChart = !minimal && width >= LABELS_MIN_WIDTH
  const placed = labelsOnChart ? layoutWaypoints(items, (yr) => x(yr), plotRight) : null
  const waypoints: Waypoint[] = minimal
    ? []
    : (placed?.waypoints ?? items.map((item) => ({ ...item, row: -1, anchorEnd: false })))
  const rows = placed?.rows ?? 0
  const trackY = minimal ? 0 : rows * ROW_HEIGHT + 26
  const marginTop = minimal ? (minimalMarker ? 40 : 14) : trackY + 8
  const marginBottom = 30
  const plotBottom = height - marginBottom

  const steady = projection.wealthReal
  const p75Max = hasBands ? Math.max(...bands.map((b) => b.p75)) : 0
  const p90Max = hasBands ? Math.max(...bands.map((b) => b.p90)) : 0
  const steadyMax = Math.max(...steady, 1)
  const cap = Math.max(steadyMax * 1.15, p75Max * 1.6)
  const yMax = Math.max(1, hasBands ? Math.min(Math.max(p90Max, steadyMax), cap) : steadyMax * 1.1)
  const y = scaleLinear().domain([0, yMax]).nice(5).range([plotBottom, marginTop])
  const yTicks = y.ticks(5)
  const markerValue =
    minimalMarker === undefined
      ? 0
      : (bandByYear.get(minimalMarker.year)?.p50 ??
        steady[minimalMarker.year - first] ??
        y.domain()[0]!)

  const ageTicks = years.filter((yr) => (yr - p1.birthYear) % (width < 520 ? 10 : 5) === 0)

  const bandArea = (lo: keyof WealthBand, hi: keyof WealthBand) =>
    area<WealthBand>()
      .x((b) => x(b.year))
      .y0((b) => y(b[lo]))
      .y1((b) => y(Math.min(b[hi], y.domain()[1]! * 1.05)))
      .curve(curveMonotoneX)(bands) ?? ''
  const bandLine = (key: keyof WealthBand) =>
    line<WealthBand>()
      .x((b) => x(b.year))
      .y((b) => y(Math.min(b[key], y.domain()[1]! * 1.05)))
      .curve(curveMonotoneX)(bands) ?? ''
  const steadyPath =
    line<number>()
      .x((_, i) => x(first + i))
      .y((v) => y(v))
      .curve(curveMonotoneX)(steady) ?? ''

  // Label the contours where the band is widest, as a map labels a contour where it has room.
  let labelIndex = 0
  if (hasBands) {
    let widest = -1
    bands.forEach((b, i) => {
      const spread = y(b.p10) - y(Math.min(b.p90, y.domain()[1]!))
      if (i > bands.length * 0.15 && i < bands.length * 0.85 && spread > widest) {
        widest = spread
        labelIndex = i
      }
    })
  }
  const labelBand = bands[labelIndex]
  const contourLabels: Array<{ text: string; y: number }> = []
  if (labelBand && (!minimal || annotateMinimal)) {
    const yp90 = y(Math.min(labelBand.p90, y.domain()[1]!))
    const yp50 = y(labelBand.p50)
    const yp10 = y(labelBand.p10)
    if (yp90 > marginTop + 12 && yp50 - yp90 > 16)
      contourLabels.push({ text: '1 in 10 better', y: yp90 - 6 })
    contourLabels.push({ text: 'typical', y: yp50 - 6 })
    if (yp10 - yp50 > 16 && labelBand.p10 > 0)
      contourLabels.push({ text: '1 in 10 worse', y: yp10 - 6 })
  }

  const shortfallYear = projection.summary.firstShortfallYear
  const hoverYear = hover === null ? null : first + hover
  const hoverBand = hoverYear === null ? undefined : bandByYear.get(hoverYear)

  const indexFromPointer = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const px = ((event.clientX - rect.left) / rect.width) * width
    const yr = Math.round(x.invert(px))
    return Math.min(Math.max(yr, first), last) - first
  }
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const max = years.length - 1
    const current = hover ?? -1
    if (event.key === 'ArrowRight') setHover(Math.min(max, current + 1))
    else if (event.key === 'ArrowLeft') setHover(Math.max(0, current < 0 ? max : current - 1))
    else if (event.key === 'Home') setHover(0)
    else if (event.key === 'End') setHover(max)
    else if (event.key === 'Escape') setHover(null)
    else return
    event.preventDefault()
  }

  const agesAt = (year: number) => {
    const parts = [`${nameOf(p1) === 'You' ? 'you' : nameOf(p1)} ${year - p1.birthYear}`]
    if (p2) parts.push(`${nameOf(p2)} ${year - p2.birthYear}`)
    return parts.join(', ')
  }

  const hx = hoverYear === null ? 0 : x(hoverYear)
  const tooltipLeft = hx > width * 0.6 ? hx - 12 : hx + 12
  const description = `${title}. From ${first} to ${last}, in today's money. ${
    shortfallYear ? `Money runs short in ${shortfallYear}.` : 'Spending is covered throughout.'
  }${minimal ? '' : ' Use the left and right arrow keys to read each year.'}`

  return (
    <figure className={styles.figure} ref={ref} data-pending={pending || undefined}>
      <svg
        className={[styles.svg, pending ? styles.pending : ''].join(' ')}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role={minimal ? 'img' : 'application'}
        aria-label={description}
        tabIndex={minimal ? undefined : 0}
        onPointerMove={minimal ? undefined : (e) => setHover(indexFromPointer(e))}
        onPointerLeave={minimal ? undefined : () => setHover(null)}
        onKeyDown={minimal ? undefined : onKeyDown}
        onBlur={() => setHover(null)}
      >
        {shortfallYear ? (
          <rect
            className={styles.shortfallZone}
            x={x(shortfallYear)}
            y={marginTop}
            width={Math.max(0, plotRight - x(shortfallYear))}
            height={plotBottom - marginTop}
          />
        ) : null}

        {yTicks.map((t) => (
          <g key={t}>
            <line
              className={t === 0 ? styles.baseline : styles.gridLine}
              x1={marginLeft}
              x2={plotRight}
              y1={y(t)}
              y2={y(t)}
            />
            <text className={styles.tick} x={marginLeft - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {euroCompact(t)}
            </text>
          </g>
        ))}

        {ageTicks.map((yr) => (
          <text key={yr} className={styles.tick} x={x(yr)} y={plotBottom + 18} textAnchor="middle">
            {yr - p1.birthYear}
          </text>
        ))}
        <text className={styles.axisTitle} x={plotRight} y={height - 1} textAnchor="end">
          {nameOf(p1) === 'You' ? 'Your age' : `${nameOf(p1)}'s age`}
        </text>

        {!minimal ? (
          <g aria-hidden="true">
            <line
              className={styles.trackLine}
              x1={marginLeft}
              x2={plotRight}
              y1={trackY}
              y2={trackY}
            />
            {items.map((w) => (
              <g key={w.year}>
                <line
                  className={styles.waypointStem}
                  x1={x(w.year)}
                  x2={x(w.year)}
                  y1={trackY}
                  y2={plotBottom}
                />
                <path
                  className={[styles.waypoint, w.critical ? styles.waypointCritical : ''].join(' ')}
                  d={`M${x(w.year)},${trackY - 11} l6.5,11 h-13 z`}
                />
              </g>
            ))}
            {waypoints
              .filter((w) => w.row >= 0)
              .map((w) => (
                <line
                  key={w.year}
                  className={styles.waypointStem}
                  x1={x(w.year)}
                  x2={x(w.year)}
                  y1={trackY - 15 - w.row * ROW_HEIGHT}
                  y2={trackY - 12}
                />
              ))}
            {waypoints
              .filter((w) => w.row >= 0)
              .map((w) => (
                <text
                  key={w.year}
                  className={[styles.waypointLabel, styles.halo].join(' ')}
                  x={x(w.year) + (w.anchorEnd ? 3 : -3)}
                  y={trackY - 20 - w.row * ROW_HEIGHT}
                  textAnchor={w.anchorEnd ? 'end' : 'start'}
                >
                  {w.label}
                </text>
              ))}
          </g>
        ) : null}

        {hasBands ? (
          <g>
            <path className={styles.bandOuter} d={bandArea('p10', 'p90')} />
            <path className={styles.bandInner} d={bandArea('p25', 'p75')} />
            <path className={styles.contour} d={bandLine('p90')} />
            <path className={styles.contour} d={bandLine('p75')} />
            <path className={styles.contour} d={bandLine('p25')} />
            <path className={styles.contour} d={bandLine('p10')} />
            <path
              className={[styles.median, styles.drawIn].join(' ')}
              pathLength={1}
              d={bandLine('p50')}
            />
          </g>
        ) : (
          <path className={styles.median} d={steadyPath} />
        )}

        {labelBand
          ? contourLabels.map((l) => (
              <text
                key={l.text}
                className={styles.contourLabel}
                x={x(labelBand.year)}
                y={l.y}
                textAnchor="middle"
              >
                {l.text}
              </text>
            ))
          : null}

        {minimalMarker ? (
          <g aria-hidden="true">
            <line
              className={styles.waypointStem}
              x1={x(minimalMarker.year)}
              x2={x(minimalMarker.year)}
              y1={marginTop + 10}
              y2={y(markerValue)}
            />
            <path
              className={styles.waypoint}
              d={`M${x(minimalMarker.year)},${marginTop} l6,10 h-12 z`}
            />
            <text
              className={[styles.waypointLabel, styles.halo].join(' ')}
              x={x(minimalMarker.year) + (x(minimalMarker.year) > plotRight - 96 ? -6 : 6)}
              y={marginTop + 8}
              textAnchor={x(minimalMarker.year) > plotRight - 96 ? 'end' : 'start'}
            >
              {minimalMarker.label}
            </text>
          </g>
        ) : null}

        {hoverYear !== null ? (
          <g aria-hidden="true">
            <line className={styles.crosshair} x1={hx} x2={hx} y1={marginTop} y2={plotBottom} />
            <circle
              className={styles.hoverDot}
              cx={hx}
              cy={y(hoverBand ? hoverBand.p50 : (steady[hover ?? 0] ?? 0))}
              r={4.5}
              fill="var(--contour)"
            />
          </g>
        ) : null}
      </svg>

      {!minimal && items.length > 0 ? (
        <ul
          className={[
            styles.milestoneList,
            labelsOnChart && placed?.waypoints.length === items.length ? 'visually-hidden' : '',
          ].join(' ')}
          aria-label="Milestones"
        >
          {items.map((item) => (
            <li key={item.year}>
              <span
                className={styles.milestoneMark}
                style={item.critical ? { borderBottomColor: 'var(--critical)' } : undefined}
                aria-hidden="true"
              />
              <span className={styles.milestoneAge}>{item.year - p1.birthYear}</span>
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {hoverYear !== null && !minimal ? (
        <div
          className={styles.tooltip}
          style={{
            transform: `translate(${tooltipLeft}px, ${marginTop}px) translateX(${hx > width * 0.6 ? '-100%' : '0'})`,
          }}
          role="status"
        >
          <div className={styles.tooltipTitle}>
            {hoverYear}, {agesAt(hoverYear)}
          </div>
          {hoverBand ? (
            <>
              <div className={styles.tooltipRow}>
                <span
                  className={styles.key}
                  style={{ background: 'var(--contour)', opacity: 0.55 }}
                />
                <span className={styles.tooltipValue}>{euro(hoverBand.p90)}</span>
                <span className={styles.tooltipLabel}>1 in 10 better</span>
              </div>
              <div className={styles.tooltipRow}>
                <span className={styles.key} style={{ background: 'var(--contour)' }} />
                <span className={styles.tooltipValue}>{euro(hoverBand.p50)}</span>
                <span className={styles.tooltipLabel}>typical</span>
              </div>
              <div className={styles.tooltipRow}>
                <span
                  className={styles.key}
                  style={{ background: 'var(--contour)', opacity: 0.55 }}
                />
                <span className={styles.tooltipValue}>{euro(hoverBand.p10)}</span>
                <span className={styles.tooltipLabel}>1 in 10 worse</span>
              </div>
            </>
          ) : null}
          <div className={styles.tooltipRow}>
            <span className={styles.key} style={{ background: 'var(--ink)' }} />
            <span className={styles.tooltipValue}>{euro(steady[hover ?? 0] ?? 0)}</span>
            <span className={styles.tooltipLabel}>steady returns</span>
          </div>
        </div>
      ) : null}

      {!minimal ? (
        <>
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
                <caption className="visually-hidden">{title}, in today's money</caption>
                <thead>
                  <tr>
                    <th scope="col">Year</th>
                    <th scope="col">Ages</th>
                    <th scope="col">Steady returns</th>
                    {hasBands ? (
                      <>
                        <th scope="col">1 in 10 worse</th>
                        <th scope="col">Typical</th>
                        <th scope="col">1 in 10 better</th>
                      </>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {years.map((yr, i) => {
                    const b = bandByYear.get(yr)
                    return (
                      <tr key={yr}>
                        <td>{yr}</td>
                        <td>{agesAt(yr)}</td>
                        <td>{euro(steady[i] ?? 0)}</td>
                        {hasBands && b ? (
                          <>
                            <td>{euro(b.p10)}</td>
                            <td>{euro(b.p50)}</td>
                            <td>{euro(b.p90)}</td>
                          </>
                        ) : null}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : null}
    </figure>
  )
}
