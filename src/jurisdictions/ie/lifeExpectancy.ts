import type { Sex } from '@/engine/types'
import { LIFE_TABLE_BASE_YEAR, QX_FEMALE, QX_MALE } from './data/lifeTable'

const MAX_AGE = QX_MALE.length - 1

function improvementRate(year: number): number {
  return year <= 2026 ? 0.02 : 0.015
}

const cumulativeCache = new Map<number, number>()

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
