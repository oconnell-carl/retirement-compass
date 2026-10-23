import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function expectNoSeriousA11yIssues(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  )
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([])
}

test('a new user can go through the wizard and see an answer', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start your plan' }).click()
  await expect(page.getByRole('heading', { name: 'About you' })).toBeVisible()

  await page.getByLabel('Age', { exact: true }).fill('45')
  await page.getByRole('button', { name: /Next: Work and State Pension/ }).click()

  await page.getByLabel('Pay before tax').fill('65000')
  await page.getByRole('button', { name: /Next: Pensions/ }).click()

  await page.getByRole('button', { name: 'PRSA or personal pension' }).click()
  await page.getByLabel('Value now').fill('90000')
  await page.getByRole('button', { name: /Next: Savings/ }).click()
  await page.getByRole('button', { name: /Next: Spending/ }).click()
  await page.getByLabel('Spending each month in retirement').fill('3000')
  await page.getByRole('button', { name: /Next: Assumptions/ }).click()
  await page.getByRole('button', { name: 'See your plan' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /Your (plan works|money runs short)/,
  )
  await expect(page.getByText('Chance spending is covered')).toBeVisible()
  await expect(page.getByText(/\d+%/).first()).toBeVisible()
})

test('the example plan can be explored without changing it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Try an example' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Aoife')

  await page.getByRole('button', { name: 'Try it' }).first().click()
  const bar = page.getByRole('region', { name: 'Unsaved changes' })
  await expect(bar).toBeVisible()
  await bar.getByRole('button', { name: 'Undo changes' }).click()
  await expect(bar).toBeHidden()

  await page.getByRole('button', { name: 'Show as a table' }).first().click()
  await expect(page.getByRole('table').first()).toBeVisible()
})

test('plans survive a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Try an example' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Aoife')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Aoife')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${colorScheme})`, () => {
    test.use({ colorScheme })

    test('home page', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousA11yIssues(page)
    })

    test('wizard steps', async ({ page }) => {
      for (const step of ['you', 'work', 'pensions', 'savings', 'spending', 'assumptions']) {
        await page.goto(`/start/${step}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectNoSeriousA11yIssues(page)
      }
    })

    test('plan page', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('button', { name: 'Try an example' }).click()
      await expect(page.getByText('Running the market paths')).toBeHidden()
      await expect(page.locator('figure[data-pending]')).toHaveCount(0)
      await expectNoSeriousA11yIssues(page)
    })

    test('how it works', async ({ page }) => {
      await page.goto('/how-it-works')
      await expectNoSeriousA11yIssues(page)
    })
  })
}
