import { useState } from 'react'
import { Popover } from 'radix-ui'
import { useLocation } from 'wouter'
import { Button } from '@/app/components/Button'
import { Select, TextInput } from '@/app/components/Controls'
import { Field } from '@/app/components/Field'
import { Icon } from '@/app/components/Icon'
import { shareUrl } from '@/app/lib/share'
import { useActiveScenario, useAppStore } from '@/app/state/store'
import controls from '@/app/components/Controls.module.css'
import styles from './plan.module.css'

export function ScenarioBar({ onEdit }: { onEdit: () => void }) {
  const [, navigate] = useLocation()
  const scenarios = useAppStore((s) => s.scenarios)
  const setActive = useAppStore((s) => s.setActive)
  const saveAsScenario = useAppStore((s) => s.saveAsScenario)
  const renameScenario = useAppStore((s) => s.renameScenario)
  const deleteScenario = useAppStore((s) => s.deleteScenario)
  const active = useActiveScenario()
  const [status, setStatus] = useState<string | null>(null)
  const [newName, setNewName] = useState('')

  const flash = (message: string) => {
    setStatus(message)
    setTimeout(() => setStatus(null), 4000)
  }

  const share = async () => {
    const url = shareUrl(active.plan)
    try {
      await navigator.clipboard.writeText(url)
      flash('Link copied. Anyone with it can see this plan.')
    } catch {
      window.prompt('Copy this link to share the plan:', url)
    }
  }

  return (
    <div className={styles.bar}>
      <div className={styles.scenarioPicker}>
        {scenarios.length > 1 ? (
          <Field label={<span className="visually-hidden">Scenario</span>}>
            <div className={styles.scenarioSelect}>
              <Select<string>
                value={active.id}
                onChange={setActive}
                options={scenarios.map((s) => ({ value: s.id, label: s.name }))}
              />
            </div>
          </Field>
        ) : (
          <span className={styles.scenarioLabel}>{active.name}</span>
        )}
        <Popover.Root onOpenChange={(open) => open && setNewName(active.name)}>
          <Popover.Trigger asChild>
            <Button variant="quiet" size="sm" aria-label="Rename or delete this scenario">
              <Icon name="edit" size={16} />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className={controls.popover} sideOffset={6} align="start">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (newName.trim()) renameScenario(active.id, newName.trim())
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
              >
                <Field label="Scenario name">
                  <TextInput value={newName} onChange={setNewName} />
                </Field>
                <div
                  style={{
                    display: 'flex',
                    gap: 'var(--space-2)',
                    justifyContent: 'space-between',
                  }}
                >
                  <Popover.Close asChild>
                    <Button type="submit" size="sm" variant="primary">
                      Rename
                    </Button>
                  </Popover.Close>
                  {scenarios.length > 1 ? (
                    <Popover.Close asChild>
                      <Button size="sm" variant="danger" onClick={() => deleteScenario(active.id)}>
                        <Icon name="trash" size={16} /> Delete scenario
                      </Button>
                    </Popover.Close>
                  ) : null}
                </div>
              </form>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
      <div className={styles.barActions}>
        {status ? (
          <span className={styles.status} role="status">
            {status}
          </span>
        ) : null}
        <Button size="sm" variant="primary" onClick={onEdit}>
          <Icon name="edit" size={16} /> Edit plan
        </Button>
        <Button
          size="sm"
          variant="quiet"
          onClick={() => {
            saveAsScenario(`${active.name} (copy)`)
            flash('Saved a copy. Change it and compare the two.')
          }}
        >
          <Icon name="copy" size={16} /> Save a copy
        </Button>
        {scenarios.length > 1 ? (
          <Button size="sm" variant="quiet" onClick={() => navigate('/compare')}>
            <Icon name="compare" size={16} /> Compare
          </Button>
        ) : null}
        <Button size="sm" variant="quiet" onClick={share}>
          <Icon name="link" size={16} /> Share
        </Button>
        <Button size="sm" variant="quiet" onClick={() => navigate('/print')}>
          <Icon name="print" size={16} /> Print
        </Button>
      </div>
    </div>
  )
}
