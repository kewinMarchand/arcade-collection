import { expect, test } from '@playwright/test'

import { canMove, createLevel, findTarget, pick, solve } from '../../apps/sorter/game-logic.js'

// Le jeu et le test tirent le même niveau : Math.random est remplacé par un cycle de 24 valeurs.
// Le jeu y puise 720 valeurs pour ses étoiles, soit 30 cycles entiers, avant de tirer le niveau.
const cycle = () => {
  let calls = 0
  return () => ((calls++ * 7) % 24) / 24
}
const firstLevel = createLevel(1, cycle())

// Géométrie du canvas, voir LAYOUT et shelfLayout() dans apps/sorter/game.js.
const DESKTOP = { width: 960, height: 620, spacing: 105 }
const MOBILE = { width: 480, height: 330, spacing: 88 }
const itemPosition = (column, box, scene) => {
  const offset = (column - (firstLevel.shelves.length - 1) / 2) * scene.spacing
  return {
    x: ((scene.width / 2 + offset) * box.width) / scene.width,
    y: ((scene.height - 108) * box.height) / scene.height,
  }
}

async function play(page, moves, scene = DESKTOP) {
  const canvas = page.getByTestId('sorter-canvas')
  const box = await canvas.boundingBox()
  for (const column of moves) await canvas.click({ position: itemPosition(column, box, scene) })
}

/** Joue mal exprès : remplit la défausse dès que possible. */
function losingMoves() {
  const moves = []
  let board = firstLevel
  while (canMove(board)) {
    const playable = board.shelves
      .map((column, index) => ({ index, target: column.length && findTarget(board, column[0]) }))
      .filter(({ target }) => target)
    const { index } = playable.find(({ target }) => target.kind === 'discard') ?? playable[0]
    moves.push(index)
    board = pick(board, index)
  }
  return moves
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(`Math.random = (${cycle})()`)
  await page.goto('/apps/sorter/')
})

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
  await play(page, solve(firstLevel))
  await expect(page.getByTestId('sorter-status')).toHaveText('Niveau terminé')
  await page.getByTestId('sorter-canvas').click()
  await expect(page.getByTestId('sorter-level')).toHaveText('2')
  await expect(page.getByTestId('sorter-ships')).toHaveText('8')
  await expect(page.getByTestId('sorter-score')).toHaveText('504')
})

test('la partie est perdue quand la défausse sature', async ({ page }) => {
  await play(page, losingMoves())
  await expect(page.getByTestId('sorter-status')).toHaveText('Bloqué')
})

test.describe('sur mobile', () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true })

  test('chaque colonne offre une cible d’au moins 44 px', async ({ page }) => {
    const box = await page.getByTestId('sorter-canvas').boundingBox()
    const columnsAtMost = 6
    const spacing = (MOBILE.width - 40) / columnsAtMost
    expect((spacing * box.width) / MOBILE.width).toBeGreaterThanOrEqual(44)
  })

  test('un niveau se termine au doigt', async ({ page }) => {
    await play(page, solve(firstLevel), MOBILE)
    await expect(page.getByTestId('sorter-status')).toHaveText('Niveau terminé')
  })
})
