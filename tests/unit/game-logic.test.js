import assert from 'node:assert/strict'
import test from 'node:test'

import { minimapAngle } from '../../apps/breach/game-logic.js'
import { isJumpKey, totalScore } from '../../apps/runner/game-logic.js'

test('Runner : les orbes s’ajoutent au score de distance', () => {
  assert.equal(totalScore(12.34), 123)
  assert.equal(totalScore(12.34, 80), 203)
})

test('Runner : une touche maintenue ne déclenche qu’un saut', () => {
  assert.equal(isJumpKey({ key: ' ', repeat: false }), true)
  assert.equal(isJumpKey({ key: 'ArrowUp', repeat: false }), true)
  assert.equal(isJumpKey({ key: ' ', repeat: true }), false)
  assert.equal(isJumpKey({ key: 'ArrowDown', repeat: false }), false)
})

test('Breach : la flèche de la mini-carte suit le regard, nord en haut', () => {
  assert.equal(minimapAngle({ x: 0, z: -1 }), 0)
  assert.equal(minimapAngle({ x: 1, z: 0 }), Math.PI / 2)
  assert.equal(minimapAngle({ x: 0, z: 1 }), Math.PI)
  assert.equal(minimapAngle({ x: -1, z: 0 }), -Math.PI / 2)
})
