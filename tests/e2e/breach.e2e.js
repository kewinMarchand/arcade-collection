import { expect, test } from '@playwright/test'

test('avec une souris, le bouton de départ est proposé', async ({ page }) => {
  await page.goto('/apps/breach/')
  await expect(page.getByTestId('breach-start')).toBeVisible()
  await expect(page.getByTestId('breach-no-mouse')).toHaveCount(0)
})

test.describe('sur mobile', () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true })

  test('un message remplace le bouton de départ', async ({ page }) => {
    await page.goto('/apps/breach/')
    // La carte dépasse facilement de la zone de jeu : le message doit être affiché en entier.
    await expect(page.getByTestId('breach-no-mouse')).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('breach-start')).toHaveCount(0)
  })
})
