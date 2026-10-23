/**
 * App state: the user's plans (scenarios), which one is open, wizard progress and theme.
 * Everything is kept in this browser's local storage and nowhere else.
 */

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyPlan, newId } from '@/engine/factories'
import type { Plan } from '@/engine/types'
import { parsePlan } from '@/app/lib/schema'

export type Theme = 'system' | 'light' | 'dark'

export interface Scenario {
  id: string
  name: string
  plan: Plan
  updatedAt: number
}

export const WIZARD_STEPS = 6

interface AppState {
  scenarios: Scenario[]
  activeId: string
  wizardStep: number
  wizardDone: boolean
  theme: Theme

  updatePlan: (recipe: (plan: Plan) => void) => void
  replacePlan: (plan: Plan) => void
  startNew: (plan?: Plan, name?: string) => void
  setActive: (id: string) => void
  saveAsScenario: (name: string, plan?: Plan) => string
  renameScenario: (id: string, name: string) => void
  deleteScenario: (id: string) => void
  setWizardStep: (step: number) => void
  finishWizard: () => void
  setTheme: (theme: Theme) => void
  clearEverything: () => void
}

export const currentYear = () => new Date().getFullYear()

/**
 * A plan always projects from the current year. Ages follow from birth years; pot values stay
 * as last entered, so the plan page asks for fresh figures once they are six months old.
 */
export function rollForward(plan: Plan, year = currentYear()): Plan {
  return plan.startYear >= year ? plan : { ...plan, startYear: year }
}

function freshScenario(plan: Plan = emptyPlan(currentYear()), name = 'My plan'): Scenario {
  return { id: newId('scenario'), name, plan, updatedAt: Date.now() }
}

function initialState() {
  const scenario = freshScenario()
  return {
    scenarios: [scenario],
    activeId: scenario.id,
    wizardStep: 0,
    wizardDone: false,
    theme: 'system' as Theme,
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialState(),

      updatePlan: (recipe) =>
        set((state) => ({
          scenarios: state.scenarios.map((s) => {
            if (s.id !== state.activeId) return s
            const plan = structuredClone(s.plan)
            recipe(plan)
            return { ...s, plan, updatedAt: Date.now() }
          }),
        })),

      replacePlan: (plan) =>
        set((state) => ({
          scenarios: state.scenarios.map((s) =>
            s.id === state.activeId ? { ...s, plan, updatedAt: Date.now() } : s,
          ),
        })),

      startNew: (plan, name = 'My plan') => {
        const scenario = freshScenario(plan ?? emptyPlan(currentYear()), name)
        set({ scenarios: [scenario], activeId: scenario.id, wizardStep: 0, wizardDone: false })
      },

      setActive: (id) => set({ activeId: id }),

      saveAsScenario: (name, plan) => {
        const source = plan ?? get().scenarios.find((s) => s.id === get().activeId)?.plan
        const scenario = freshScenario(
          rollForward(structuredClone(source ?? emptyPlan(currentYear()))),
          name,
        )
        set((state) => ({ scenarios: [...state.scenarios, scenario], activeId: scenario.id }))
        return scenario.id
      },

      renameScenario: (id, name) =>
        set((state) => ({
          scenarios: state.scenarios.map((s) => (s.id === id ? { ...s, name } : s)),
        })),

      deleteScenario: (id) =>
        set((state) => {
          const scenarios = state.scenarios.filter((s) => s.id !== id)
          if (scenarios.length === 0) return initialState()
          const activeId = state.activeId === id ? scenarios[0]!.id : state.activeId
          return { scenarios, activeId }
        }),

      setWizardStep: (step) => set({ wizardStep: Math.min(Math.max(step, 0), WIZARD_STEPS - 1) }),
      finishWizard: () => set({ wizardDone: true }),
      setTheme: (theme) => set({ theme }),
      clearEverything: () => set(initialState()),
    }),
    {
      name: 'retirement-compass',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        scenarios: state.scenarios,
        activeId: state.activeId,
        wizardStep: state.wizardStep,
        wizardDone: state.wizardDone,
        theme: state.theme,
      }),
      // Drop any saved plan that no longer validates, rather than crash on it.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<AppState>
        const scenarios = (saved.scenarios ?? [])
          .map((s) => {
            const parsed = parsePlan(s?.plan)
            const plan = parsed ? rollForward(parsed) : null
            return plan && typeof s.id === 'string'
              ? {
                  id: s.id,
                  name: String(s.name ?? 'My plan').slice(0, 80),
                  plan,
                  updatedAt: Number(s.updatedAt) || 0,
                }
              : null
          })
          .filter((s): s is Scenario => s !== null)
        if (scenarios.length === 0) return current
        const activeId = scenarios.some((s) => s.id === saved.activeId)
          ? saved.activeId!
          : scenarios[0]!.id
        return {
          ...current,
          scenarios,
          activeId,
          wizardStep: Number(saved.wizardStep) || 0,
          wizardDone: Boolean(saved.wizardDone),
          theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : 'system',
        }
      },
    },
  ),
)

export function useActiveScenario(): Scenario {
  return useAppStore(
    (state) => state.scenarios.find((s) => s.id === state.activeId) ?? state.scenarios[0]!,
  )
}

export function usePlan(): Plan {
  return useActiveScenario().plan
}
