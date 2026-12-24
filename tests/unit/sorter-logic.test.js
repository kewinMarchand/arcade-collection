import assert from 'node:assert/strict'
import test from 'node:test'

import {
  canMove,
  createLevel,
  findTarget,
  pick,
  replacePalette,
  solve,
} from '../../apps/sorter/game-logic.js'

const palette = (requiredType, ...items) => ({ requiredType, items })

test('Sorter : un objet va dans sa palette, sinon dans la défausse', () => {
  const board = { palettes: [palette(0), palette(1)], discard: [4] }
  assert.deepEqual(findTarget(board, 1), { kind: 'palette', index: 1 })
  assert.deepEqual(findTarget(board, 5), { kind: 'discard', index: 1 })
  assert.equal(findTarget({ ...board, discard: [4, 4, 4, 5, 5] }, 5), null)
})

test('Sorter : la palette suivante récupère ses objets dans la défausse', () => {
  const board = { palettes: [palette(0, 0, 0, 0)], queue: [3, 2], discard: [3, 4, 3] }
  replacePalette(board, 0)
  assert.deepEqual(board, { palettes: [palette(3, 3, 3)], queue: [2], discard: [4] })
})

test('Sorter : sans palette à venir, l’emplacement se ferme', () => {
  const board = { palettes: [palette(0, 0, 0, 0)], queue: [], discard: [] }
  replacePalette(board, 0)
  assert.deepEqual(board.palettes, [palette(null)])
})

test('Sorter : la partie est perdue quand la défausse est pleine et sans coup possible', () => {
  const board = { palettes: [palette(0)], discard: [4, 4, 4, 5, 5] }
  assert.equal(canMove({ ...board, shelves: [[5], [1, 0]] }), false)
  assert.equal(canMove({ ...board, shelves: [[5], [0, 1]] }), true)
})

test('Sorter : la solution de chaque niveau vide les étagères et la défausse', () => {
  for (let level = 1; level <= 8; level++) {
    for (let i = 0; i < 10; i++) {
      const board = createLevel(level)
      const moves = solve(board)
      assert.ok(moves, `niveau ${level} sans solution`)
      const end = moves.reduce(pick, board)
      assert.ok(end.shelves.every((column) => column.length === 0))
      assert.deepEqual(end.discard, [])
      assert.ok(end.palettes.every((p) => p.requiredType === null))
    }
  }
})
