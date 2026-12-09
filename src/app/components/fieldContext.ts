import { createContext, useContext, useId } from 'react'

export interface FieldIds {
  inputId: string
  labelId: string | undefined
  hintId: string | undefined
}

export const FieldContext = createContext<FieldIds | null>(null)

export function useFieldIds(): FieldIds {
  const ids = useContext(FieldContext)
  const fallback = useId()
  return ids ?? { inputId: fallback, labelId: undefined, hintId: undefined }
}
