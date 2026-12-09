import type { Assumptions, RiskProfile, RiskProfileId } from './types'

export const DEFAULT_RISK_PROFILES: Record<RiskProfileId, RiskProfile> = {
  cash: { return: 0.02, volatility: 0.01 },
  cautious: { return: 0.04, volatility: 0.06 },
  balanced: { return: 0.05, volatility: 0.095 },
  growth: { return: 0.06, volatility: 0.13 },
  adventurous: { return: 0.065, volatility: 0.16 },
}

export function blendProfiles(a: RiskProfile, b: RiskProfile, weightOfA: number): RiskProfile {
  const w = Math.min(Math.max(weightOfA, 0), 1)
  return {
    return: w * a.return + (1 - w) * b.return,
    volatility: w * a.volatility + (1 - w) * b.volatility,
  }
}

export function yearReturn(profile: RiskProfile, shock: number): number {
  if (shock === 0) return profile.return
  const growth = 1 + profile.return
  return growth * Math.exp((profile.volatility / growth) * shock) - 1
}

export function glidePathProfile(assumptions: Assumptions, yearsToRetirement: number): RiskProfile {
  const { beforeRetirement, inRetirement, glideYears } = assumptions.investment
  const before = assumptions.riskProfiles[beforeRetirement]
  const after = assumptions.riskProfiles[inRetirement]
  if (glideYears <= 0) return yearsToRetirement > 0 ? before : after
  return blendProfiles(before, after, yearsToRetirement / glideYears)
}

export function autoEnrolmentLifecycleProfile(
  assumptions: Assumptions,
  yearsToPayout: number,
): RiskProfile {
  if (yearsToPayout > 15) return assumptions.riskProfiles.growth
  if (yearsToPayout > 5) return assumptions.riskProfiles.balanced
  return assumptions.riskProfiles.cautious
}
