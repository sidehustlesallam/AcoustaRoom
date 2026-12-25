import { expect, test } from '@playwright/test'

test('print shows a treatment explanation while the section stays collapsed on screen', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /4\. (Report|Buy)/ }).click()
  const explanation = page.locator('#shopping-list details').first()
  await expect(explanation).toBeVisible()
  await expect(explanation).toHaveJSProperty('open', false)
  const body = explanation.locator('p').first()
  await expect(body).toBeHidden()

  await page.emulateMedia({ media: 'print' })
  await expect(body).toBeVisible()
})
