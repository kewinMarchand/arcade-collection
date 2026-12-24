import assert from 'node:assert/strict'
import test from 'node:test'

import { bossSettings, isBossWave, waveSettings } from '../../apps/strike/game-logic.js'

test('Strike : chaque vague est plus rapide et plus dense, jusqu’au plafond', () => {
  for (const difficulty of ['chill', 'arcade', 'chaos']) {
    for (let wave = 1; wave < 25; wave++) {
      const current = waveSettings(difficulty, wave)
      const next = waveSettings(difficulty, wave + 1)
      assert.ok(next.speed > current.speed)
      assert.ok(next.spawn < current.spawn)
    }
    assert.deepEqual(waveSettings(difficulty, 40), waveSettings(difficulty, 25))
  }
})

test('Strike : un boss toutes les trois vagues', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].filter(isBossWave), [3, 6])
})

test('Strike : le boss est plus résistant et plus lent que les vaisseaux de sa vague', () => {
  const ship = waveSettings('arcade', 3)
  const boss = bossSettings(ship)
  assert.ok(boss.hp > ship.hp)
  assert.ok(boss.speed < ship.speed)
})
