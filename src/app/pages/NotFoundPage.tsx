import { ButtonLink } from '@/app/components/Button'

export function NotFoundPage() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-4)',
        alignItems: 'flex-start',
      }}
    >
      <h1>This page is off the map.</h1>
      <p>The address may have a typo, or the page has moved.</p>
      <ButtonLink href="/" variant="primary">
        Go to the start
      </ButtonLink>
    </div>
  )
}
