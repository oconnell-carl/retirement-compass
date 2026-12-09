import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import type { Plan } from '@/engine/types'
import { parsePlan } from './schema'

const KEY = 'plan='

export function shareUrl(plan: Plan, origin = window.location.origin): string {
  return `${origin}/plan#${KEY}${compressToEncodedURIComponent(JSON.stringify(plan))}`
}

export function readSharedPlan(hash: string): Plan | null {
  const index = hash.indexOf(KEY)
  if (index < 0) return null
  try {
    const json = decompressFromEncodedURIComponent(hash.slice(index + KEY.length))
    return json ? parsePlan(JSON.parse(json)) : null
  } catch {
    return null
  }
}
