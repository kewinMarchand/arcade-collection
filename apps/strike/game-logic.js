export const SHIELD_MAX = 2
const BOSS_HP_FACTOR = 4
const BOSS_SPEED_FACTOR = 0.8

const DIFFICULTIES = {
  chill: { spawn: 1.6, speed: 0.018, hp: 1 },
  arcade: { spawn: 1.1, speed: 0.028, hp: 2 },
  chaos: { spawn: 0.7, speed: 0.045, hp: 3 },
}
// Réglés par simulation : en Arcade, un joueur moyen tient environ 9 vagues, un bon joueur 20.
const SPEED_GAIN = 0.12
const SPAWN_GAIN = 0.1
const HARDEST_WAVE = 25

/** Délai d'apparition (s), vitesse et résistance des vaisseaux pour une vague. */
export function waveSettings(difficulty, wave) {
  const { spawn, speed, hp } = DIFFICULTIES[difficulty]
  const step = Math.min(wave, HARDEST_WAVE) - 1
  return { spawn: spawn / (1 + SPAWN_GAIN * step), speed: speed * (1 + SPEED_GAIN * step), hp }
}

export const waveTarget = (wave) => Math.min(20, 6 + wave * 2)
export const isBossWave = (wave) => wave % 3 === 0
export const bossSettings = ({ speed, hp }) => ({
  speed: speed * BOSS_SPEED_FACTOR,
  hp: hp * BOSS_HP_FACTOR,
})
