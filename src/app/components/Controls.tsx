import type { ReactNode } from 'react'
import { Dialog, Popover, RadioGroup, Slider as RadixSlider, Switch as RadixSwitch } from 'radix-ui'
import { useFieldIds } from './fieldContext'
import { Icon } from './Icon'
import styles from './Controls.module.css'

export function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  format = (v) => String(v),
}: {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  label: string
  format?: (value: number) => string
}) {
  const { hintId } = useFieldIds()
  return (
    <RadixSlider.Root
      aria-describedby={hintId}
      className={styles.slider}
      value={[value]}
      min={min}
      max={max}
      step={step}
      onValueChange={([v]) => v !== undefined && onChange(v)}
    >
      <RadixSlider.Track className={styles.track}>
        <RadixSlider.Range className={styles.range} />
      </RadixSlider.Track>
      <RadixSlider.Thumb
        className={styles.thumb}
        aria-label={label}
        aria-valuetext={format(value)}
      />
    </RadixSlider.Root>
  )
}

export interface ChoiceOption<T extends string> {
  value: T
  label: ReactNode
  description?: ReactNode
}

/** A set of radio buttons drawn as a row of segments, or as cards when options have descriptions. */
export function Choice<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (value: T) => void
  options: ChoiceOption<T>[]
  label?: string
}) {
  const { labelId, hintId } = useFieldIds()
  const cards = options.some((o) => o.description)
  return (
    <RadioGroup.Root
      aria-label={labelId ? undefined : label}
      aria-labelledby={labelId}
      aria-describedby={hintId}
      className={cards ? styles.cards : styles.segments}
      value={value}
      onValueChange={(v) => onChange(v as T)}
    >
      {options.map((o) => (
        <RadioGroup.Item
          key={o.value}
          value={o.value}
          className={cards ? styles.card : styles.segment}
        >
          <span className={styles.optionLabel}>{o.label}</span>
          {o.description ? <span className={styles.optionDescription}>{o.description}</span> : null}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

export function Switch({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className={styles.switchRow}>
      <RadixSwitch.Root className={styles.switch} checked={checked} onCheckedChange={onChange}>
        <RadixSwitch.Thumb className={styles.switchThumb} />
      </RadixSwitch.Root>
      <span>{children}</span>
    </label>
  )
}

export function Select<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (value: T) => void
  options: Array<{ value: T; label: string }>
}) {
  const { inputId, hintId } = useFieldIds()
  return (
    <div className={styles.selectWrap}>
      <select
        id={inputId}
        aria-describedby={hintId}
        className={styles.select}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span className={styles.selectIcon} aria-hidden="true">
        <Icon name="chevronDown" size={16} />
      </span>
    </div>
  )
}

export function TextInput({
  value,
  onChange,
  placeholder,
  maxLength = 40,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  maxLength?: number
}) {
  const { inputId, hintId } = useFieldIds()
  return (
    <input
      id={inputId}
      aria-describedby={hintId}
      className={styles.text}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

/** A word with a short explanation on tap or click, for terms like ARF or PRSA. */
export function Term({ children, explain }: { children: ReactNode; explain: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className={styles.term}>
          {children}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={styles.popover} sideOffset={6} collisionPadding={16}>
          {explain}
          <Popover.Arrow className={styles.popoverArrow} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning'
  children: ReactNode
}) {
  return (
    <div className={[styles.notice, tone === 'warning' ? styles.noticeWarning : ''].join(' ')}>
      <span className={styles.noticeIcon}>
        <Icon name={tone === 'warning' ? 'warning' : 'info'} size={18} />
      </span>
      <div className={styles.noticeBody}>{children}</div>
    </div>
  )
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.drawer}>
          <header className={styles.drawerHeader}>
            <div>
              <Dialog.Title className={styles.drawerTitle}>{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className={styles.drawerDescription}>
                  {description}
                </Dialog.Description>
              ) : (
                <Dialog.Description className="visually-hidden">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close className={styles.drawerClose} aria-label="Close">
              <Icon name="close" />
            </Dialog.Close>
          </header>
          <div className={styles.drawerBody}>{children}</div>
          {footer ? <footer className={styles.drawerFooter}>{footer}</footer> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
