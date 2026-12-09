import { useEffect, type RefObject } from 'react'

export function useWizardStepSync(
  index: number,
  setWizardStep: (step: number) => void,
  headingRef: RefObject<HTMLHeadingElement | null>,
): void {
  useEffect(() => {
    setWizardStep(index)
    headingRef.current?.focus()
  }, [index, setWizardStep, headingRef])
}
