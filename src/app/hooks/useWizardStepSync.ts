import { useEffect, type RefObject } from 'react'

export function useWizardStepSync(
  index: number,
  mounted: boolean,
  setWizardStep: (step: number) => void,
  headingRef: RefObject<HTMLHeadingElement | null>,
): void {
  useEffect(() => {
    if (!mounted) return
    setWizardStep(index)
    headingRef.current?.focus()
  }, [index, mounted, setWizardStep, headingRef])
}
