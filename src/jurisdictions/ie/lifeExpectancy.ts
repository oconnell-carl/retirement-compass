/**
 * Survival odds from CSO Irish Life Tables No. 17 (2015-2017), with mortality improving over
 * time. 2% a year to 2026 brings the table in line with the rise in life expectancy at 65
 * between 2016 and 2024 (men 18.3 to 19.8, women 21.0 to 22.2). From 2027 we use 1.5% a year,
 * the long-term rate in the CSO population projections and the Society of Actuaries in
 * Ireland's 2022 paper. The CSO's 2.5% short-term rate, applied for decades, gives a 40-year-old
 * woman a 51% chance of reaching 95, well above comparable published estimates.
 * Improvements taper to nothing between ages 90 and 100.
 */

import type { Sex } from '@/engine/types'
import { LIFE_TABLE_BASE_YEAR, QX_FEMALE, QX_MALE } from './data/lifeTable'

const MAX_AGE = QX_MALE.length - 1

function improvementRate(year: number): number {
  return year <= 2026 ? 0.02 : 0.015
}

const cumulativeCache = new Map<number, number>()

/** Product of (1 - improvement) from the table's base year to `year`. */
function cumulativeImprovement(year: number): number {
  const cached = cumulativeCache.get(year)
  if (cached !== undefined) return cached
  let factor = 1
  for (let y = LIFE_TABLE_BASE_YEAR + 1; y <= year; y++) factor *= 1 - improvementRate(y)
  cumulativeCache.set(year, factor)
  return factor
}

function ageTaper(age: number): number {
  if (age <= 90) return 1
  if (age >= 100) return 0
  return (100 - age) / 10
}

function baseQx(sex: Sex | null, age: number): number {
  const a = Math.min(Math.max(Math.floor(age), 0), MAX_AGE)
  const male = QX_MALE[a] ?? 1
  const female = QX_FEMALE[a] ?? 1
  if (sex === 'male') return male
  if (sex === 'female') return female
  return (male + female) / 2
}

/** Probability of dying within a year at `age` during calendar `year`. */
export function mortality(sex: Sex | null, age: number, year: number): number {
  if (age >= MAX_AGE) return 1
  const improvement = cumulativeImprovement(year) ** ageTaper(age)
  return Math.min(1, baseQx(sex, age) * improvement)
}

export function survivalProbability(
  sex: Sex | null,
  age: number,
  toAge: number,
  year: number,
): number {
  let p = 1
  for (let a = Math.floor(age); a < toAge; a++) {
    p *= 1 - mortality(sex, a, year + (a - Math.floor(age)))
    if (p <= 0) return 0
  }
  return p
}

/** Age by which there is only a `probability` chance of still being alive. */
export function ageWithSurvivalChance(
  sex: Sex | null,
  age: number,
  year: number,
  probability: number,
): number {
  let p = 1
  for (let a = Math.floor(age); a <= MAX_AGE; a++) {
    p *= 1 - mortality(sex, a, year + (a - Math.floor(age)))
    if (p < probability) return a + 1
  }
  return MAX_AGE
}
