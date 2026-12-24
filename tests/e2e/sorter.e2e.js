import { expect, test } from '@playwright/test'

// Niveau 1 : 21 objets répartis sur 6 colonnes, soit 4 objets au plus par colonne.
const COLUMNS = 6
const DEPTH = 4
// Géométrie du canvas (960 × 620), voir shelfLayout() dans apps/sorter/game.js.
const itemPosition = (column, box) => ({
  x: ((480 + (column - (COLUMNS - 1) / 2) * 105) * box.width) / 960,
  y: (532 * box.height) / 620,
})

async function finishFirstLevel(page) {
  const canvas = page.getByTestId('sorter-canvas')
  const box = await canvas.boundingBox()
  for (let i = 0; i < COLUMNS * DEPTH; i++) {
    await canvas.click({ position: itemPosition(i % COLUMNS, box) })
  }
  await expect(page.getByTestId('sorter-status')).toHaveText('Niveau terminé')
}

test.beforeEach(({ page }) => page.goto('/apps/sorter/'))

test('Espace lance la partie', async ({ page }) => {
  await page.keyboard.press('Space')
  await expect(page.getByTestId('sorter-status')).toHaveText('En jeu')
})

test('Espace lance la partie après « Nouvelle partie »', async ({ page }) => {
  await page.getByTestId('sorter-new-game').click()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('sorter-status')).toHaveText('En jeu')
})

test('un clic en fin de niveau conserve la progression', async ({ page }) => {
  await finishFirstLevel(page)
  await page.getByTestId('sorter-canvas').click()
  await expect(page.getByTestId('sorter-level')).toHaveText('2')
  await expect(page.getByTestId('sorter-score')).toHaveText('456')
})
