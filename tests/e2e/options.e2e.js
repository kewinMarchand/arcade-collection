import { expect, test } from '@playwright/test'

const GAMES = [
  'breaker',
  'columns',
  'defender',
  'drift',
  'invaders',
  'jumper',
  'maze',
  'mines',
  'orbiter',
  'pong',
  'runner',
  'snake',
  'sorter',
  'strike',
]

for (const game of GAMES) {
  test(`${game} : les options se règlent au clavier sans lancer la partie`, async ({ page }) => {
    await page.goto(`/apps/${game}/`)
    const header = page.getByTestId('game-header')
    const panel = page.getByTestId('game-panel-left').first()
    const ready = await panel.textContent()

    for (const select of await header.getByRole('combobox').all()) {
      const before = await select.inputValue()
      const isLast = await select.evaluate((el) => el.selectedIndex === el.options.length - 1)
      await select.focus()
      await page.keyboard.press(isLast ? 'ArrowUp' : 'ArrowDown')
      await expect(select).not.toHaveValue(before)
    }
    for (const checkbox of await header.getByRole('checkbox').all()) {
      const before = await checkbox.isChecked()
      await checkbox.focus()
      await page.keyboard.press('Space')
      await expect(checkbox).toBeChecked({ checked: !before })
      await expect(checkbox).toBeFocused()
    }
    await expect(panel).toHaveText(ready)
  })

  test(`${game} : après un réglage à la souris, les touches reviennent au jeu`, async ({
    page,
  }) => {
    await page.goto(`/apps/${game}/`)
    await page.getByTestId('game-header').getByRole('checkbox').last().click()
    await expect(page.getByTestId('game-screen').locator('canvas')).toBeFocused()
  })
}
