import type { InvestmentChoice, PensionType } from '@/engine/types'

export const PENSION_TYPE_LABELS: Record<PensionType, string> = {
  personal: 'PRSA or personal pension',
  workplace: 'Pension through work',
  autoEnrolment: 'My Future Fund',
  definedBenefit: 'Defined benefit pension',
  drawdown: 'ARF you are drawing from',
}

export const INVESTMENT_LABELS: Record<InvestmentChoice, string> = {
  default: 'Follow my plan settings',
  cash: 'Cash',
  cautious: 'Cautious (about 30% shares)',
  balanced: 'Balanced (about 50% shares)',
  growth: 'Growth (about 80% shares)',
  adventurous: 'Adventurous (all shares)',
}
