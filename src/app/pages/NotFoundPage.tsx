import { ButtonLink } from '@/app/components/Button'
import styles from './NotFoundPage.module.css'

export function NotFoundPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>This page is off the map.</h1>
      <p>The address may have a typo, or the page has moved.</p>
      <ButtonLink href="/" variant="primary">
        Go to the start
      </ButtonLink>
    </div>
  )
}
