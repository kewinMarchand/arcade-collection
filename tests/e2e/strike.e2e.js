import { expect, test } from '@playwright/test'

// En difficulté « chaos », une partie laissée sans tirer perd sa première vie en moins de 25 s.
const FIRST_HIT_MS = 25_000

test.beforeEach(async ({ page }) => {
  await page.clock.install()
  // Le dessin ralentit l'avance rapide et n'est pas vérifié ici.
  await page.addInitScript(() => {
    for (const method of ['fill', 'stroke', 'fillRect']) {
      CanvasRenderingContext2D.prototype[method] = () => {}
    }
  })
  await page.goto('/apps/strike/')
  await page.getByTestId('strike-difficulty').selectOption('chaos')
})

test('la partie attend le joueur', async ({ page }) => {
  await page.clock.runFor(FIRST_HIT_MS)
  await expect(page.getByTestId('strike-lives')).toHaveText('3')
})

test('la partie se joue une fois lancée', async ({ page }) => {
  await page.keyboard.press('Space')
  await page.clock.runFor(FIRST_HIT_MS)
  await expect(page.getByTestId('strike-lives')).not.toHaveText('3')
})

test('Espace met la partie en pause', async ({ page }) => {
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await page.clock.runFor(FIRST_HIT_MS)
  await expect(page.getByTestId('strike-lives')).toHaveText('3')
})

test('le son se coche au clavier', async ({ page }) => {
  await page.getByTestId('strike-difficulty').focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('strike-sound')).toBeChecked()
})
