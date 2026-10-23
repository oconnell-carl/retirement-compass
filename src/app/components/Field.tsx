import { useId, type ReactNode } from 'react'
import { FieldContext } from './fieldContext'
import styles from './Field.module.css'

export function Field({
  label,
  hint,
  aside,
  children,
}: {
  label: ReactNode
  hint?: ReactNode
  /** Short extra on the label line, such as a unit or the current value. */
  aside?: ReactNode
  children: ReactNode
}) {
  const inputId = useId()
  const labelId = useId()
  const hintId = useId()
  return (
    <FieldContext.Provider value={{ inputId, labelId, hintId: hint ? hintId : undefined }}>
      <div className={styles.field}>
        <div className={styles.labelRow}>
          <label id={labelId} htmlFor={inputId} className={styles.label}>
            {label}
          </label>
          {aside ? <span className={styles.aside}>{aside}</span> : null}
        </div>
        {children}
        {hint ? (
          <p id={hintId} className={styles.hint}>
            {hint}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  )
}

/** A labelled group of fields, such as one person's details. */
export function FieldGroup({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className={styles.group}>
      {title ? <legend className={styles.legend}>{title}</legend> : null}
      <div className={styles.groupBody}>{children}</div>
    </fieldset>
  )
}

export function FieldRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>
}
