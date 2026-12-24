import { expect, test } from '@playwright/test'

test.beforeEach(({ page }) => page.goto('/apps/runner/'))

test('les options se règlent au clavier sans lancer la course', async ({ page }) => {
  const difficulty = page.getByTestId('runner-difficulty')
  await page.keyboard.press('Tab')
  await difficulty.focus()
  await page.keyboard.press('ArrowDown')
  await expect(difficulty).toHaveValue('chaos')

  const sound = page.getByTestId('runner-sound')
  await sound.focus()
  await page.keyboard.press('Space')
  await expect(sound).toBeChecked()
  await expect(page.getByTestId('runner-status')).toHaveText('Prêt')
})

test('Espace lance la course après un réglage à la souris', async ({ page }) => {
  await page.getByTestId('runner-sound').click()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('runner-status')).toHaveText('En course')
  await expect(page.getByTestId('runner-sound')).toBeChecked()
})

test('Espace ne relance pas la partie démarrée depuis un bouton', async ({ page }) => {
  await page.getByTestId('runner-new-game').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('runner-status')).toHaveText('En course')
  await expect(page.getByTestId('runner-canvas')).toBeFocused()
})
