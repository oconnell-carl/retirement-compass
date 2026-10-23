import { Tabs } from 'radix-ui'
import { Button } from '@/app/components/Button'
import { Drawer } from '@/app/components/Controls'
import { STEPS } from '@/app/pages/steps'
import styles from './plan.module.css'

export function EditDrawer({
  open,
  onOpenChange,
  section,
  onSectionChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  section: string
  onSectionChange: (slug: string) => void
}) {
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Edit your plan"
      description="Changes update the plan as you type."
      footer={
        <Button variant="primary" onClick={() => onOpenChange(false)}>
          Done
        </Button>
      }
    >
      <Tabs.Root value={section} onValueChange={onSectionChange}>
        <Tabs.List className={styles.tabList} aria-label="Plan sections">
          {STEPS.map((s) => (
            <Tabs.Trigger key={s.slug} value={s.slug} className={styles.tab}>
              {s.title}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {STEPS.map((s) => (
          <Tabs.Content key={s.slug} value={s.slug}>
            <s.Editor />
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </Drawer>
  )
}
