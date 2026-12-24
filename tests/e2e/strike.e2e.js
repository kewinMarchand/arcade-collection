import { expect, test } from '@playwright/test'

// En difficulté « chaos », une partie laissée sans tirer perd sa première vie en moins de 25 s.
const FIRST_HIT_MS = 25_000

test.beforeEach(async ({ page }) => {
  await page.clock.install()
  // Avance rapide : dessin désactivé (non vérifié ici) et 25 images par seconde, le pas maximal du jeu.
  await page.addInitScript(() => {
    window.requestAnimationFrame = (callback) => setTimeout(() => callback(performance.now()), 40)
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

test('abattre le boss de la vague 3 donne un bouclier et passe à la vague 4', async ({ page }) => {
  // Hasard figé : tous les vaisseaux apparaissent au même endroit, juste en haut à gauche du centre.
  await page.evaluate(() => {
    Math.random = () => 0.5
  })
  await page.getByTestId('strike-difficulty').selectOption('chill')
  await page.keyboard.press('Space')

  const canvas = page.getByTestId('strike-canvas')
  const wave = page.getByTestId('strike-wave')
  const box = await canvas.boundingBox()
  const position = { x: (418 * box.width) / 900, y: (284 * box.height) / 600 }
  const shootUntil = async (label) => {
    for (let i = 0; i < 60 && (await wave.textContent()) !== label; i++) {
      await page.clock.runFor(1000)
      await canvas.click({ position })
    }
    await expect(wave).toHaveText(label)
  }

  await shootUntil('3 · Boss')
  await expect(page.getByTestId('strike-shield')).toHaveText('0')
  await shootUntil('4')
  await expect(page.getByTestId('strike-shield')).toHaveText('1')
  await expect(page.getByTestId('strike-lives')).toHaveText('3')
})
