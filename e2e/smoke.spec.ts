import { expect, test } from '@playwright/test'

test('walks the four steps and keeps the room after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Reset' }).click()
  await page.getByRole('button', { name: 'Reset room' }).click()
  await expect(page.getByRole('heading', { name: 'Room and layout' })).toBeVisible()

  await page.getByRole('button', { name: /2\. (Purpose|Use)/ }).click()
  await expect(page.getByRole('heading', { name: /purpose|room for/i })).toBeVisible()

  await page.getByRole('button', { name: /3\. (Treat|See it)/ }).click()
  await expect(page.getByRole('button', { name: /Auto-Optimize|recommended treatment/i })).toBeVisible()

  await page.getByRole('button', { name: /4\. (Report|Buy)/ }).click()
  await expect(page.getByRole('heading', { name: /shopping list|what to buy/i })).toBeVisible()

  await page.reload()
  await expect(page.getByLabel('Project name')).toHaveValue('Untitled room')
})
