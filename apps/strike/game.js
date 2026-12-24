import { createAudio } from '../../packages/shared/src/audio.js'
import { mountGameFrame } from '../../packages/ui/src/gameFrame.js'
import { bossSettings, isBossWave, SHIELD_MAX, waveSettings, waveTarget } from './game-logic.js'

const shell = mountGameFrame({
  mount: document.getElementById('shell-mount'),
  config: {
    title: 'Strike',
    subtitle: "Abattez les vaisseaux avant qu'ils ne vous atteignent.",
    renderHeader: () => {
      const options = document.createElement('div')
      options.className = 'game-options'
      options.setAttribute('aria-label', 'Options de jeu')
      const mk = (label, id, type = 'toggle', inner = '') => {
        const wrap = document.createElement('label')
        wrap.className = 'option'
        if (type === 'select') {
          wrap.append(`${label} `)
          const sel = document.createElement('select')
          sel.id = id
          sel.dataset.testid = `strike-${id}`
          sel.setAttribute('aria-label', label)
          sel.innerHTML = inner
          wrap.appendChild(sel)
        } else {
          const input = document.createElement('input')
          input.id = id
          input.dataset.testid = `strike-${id}`
          input.className = 'toggle'
          input.type = 'checkbox'
          // sound off by default
          wrap.append(` ${label} `, input)
        }
        return wrap
      }
      options.append(
        mk(
          'Difficulté',
          'difficulty',
          'select',
          '<option value="chill">Chill</option><option value="arcade" selected>Arcade</option><option value="chaos">Chaos</option>',
        ),
        mk('Sons', 'sound'),
      )
      return options
    },
    panels: [
      {
        side: 'left',
        id: 'hud',
        render: () => {
          const panel = document.createElement('div')
          panel.className = 'arcade-panel'
          panel.dataset.testid = 'game-panel-left'
          const title = document.createElement('h2')
          title.className = 'arcade-panel__title'
          title.textContent = 'Statut'
          const stats = document.createElement('div')
          stats.className = 'panel-stats'
          const stat = (label, id, value) => {
            const wrap = document.createElement('div')
            wrap.className = 'panel-stat'
            const small = document.createElement('small')
            small.textContent = label
            const strong = document.createElement('strong')
            strong.id = id
            strong.dataset.testid = `strike-${id}`
            strong.textContent = value
            wrap.append(small, strong)
            return wrap
          }
          stats.append(
            stat('SCORE', 'score', '0'),
            stat('VIES', 'lives', '3'),
            stat('VAGUE', 'wave', '1'),
            stat('BOUCLIER', 'shield', '0'),
          )
          panel.append(title, stats)
          const help = document.createElement('p')
          help.className = 'help'
          help.textContent = 'Souris : viser · Clic : tirer · R : recharger · Espace : pause.'
          const rules = document.createElement('p')
          rules.className = 'help'
          rules.textContent =
            'Un boss clôt chaque troisième vague. L’abattre donne un bouclier, qui absorbe un impact (2 au maximum).'
          panel.append(help, rules)
          return panel
        },
      },
      {
        side: 'right',
        id: 'actions',
        render: () => {
          const panel = document.createElement('div')
          panel.className = 'arcade-panel'
          panel.dataset.testid = 'game-panel-right'
          const title = document.createElement('h2')
          title.className = 'arcade-panel__title'
          title.textContent = 'Actions'
          const actions = document.createElement('div')
          actions.className = 'panel-actions'
          const b = (id, text, cls) => {
            const btn = document.createElement('button')
            btn.id = id
            btn.dataset.testid = `strike-${id}`
            btn.type = 'button'
            btn.textContent = text
            if (cls) btn.className = cls
            return btn
          }
          actions.append(
            b('pause', 'Pause'),
            b('restart', 'Recommencer'),
            b('new-game', 'Nouvelle partie', 'primary'),
          )
          panel.append(title, actions)
          return panel
        },
      },
    ],
    screen: {
      mount: (el) => {
        const canvas = document.createElement('canvas')
        canvas.id = 'game'
        canvas.dataset.testid = 'strike-canvas'
        canvas.tabIndex = -1
        canvas.width = 900
        canvas.height = 600
        canvas.setAttribute('aria-label', 'Jeu Strike')
        el.appendChild(canvas)
      },
    },
  },
})

const canvas = shell.screen.querySelector('canvas')
const ctx = canvas.getContext('2d')
const scoreEl = document.querySelector('#score')
const livesEl = document.querySelector('#lives')
const waveEl = document.querySelector('#wave')
const shieldEl = document.querySelector('#shield')
const difficultyInput = document.querySelector('#difficulty')
const soundInput = document.querySelector('#sound')
const audio = createAudio(() => soundInput.checked)

const W = canvas.width,
  H = canvas.height
const CX = W / 2,
  CY = H / 2

let state = 'ready',
  score = 0,
  lives = 3,
  wave = 1,
  shield = 0,
  ammo = 30,
  maxAmmo = 30,
  reloading = 0
let enemies = [],
  bullets = [],
  particles = [],
  stars = [],
  last = 0,
  elapsed = 0,
  spawnTimer = 1.2,
  shake = 0
let aimX = CX,
  aimY = CY
let waveKills = 0,
  bossDue = false
// FIX 5: flash timer for hit effect
let flashTimer = 0

function initStars() {
  stars = Array.from({ length: 140 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    s: Math.random() * 1.4 + 0.4,
    tw: Math.random() * Math.PI * 2,
  }))
}

function start() {
  score = 0
  lives = 3
  wave = 1
  shield = 0
  ammo = maxAmmo
  reloading = 0
  enemies = []
  bullets = []
  particles = []
  elapsed = 0
  spawnTimer = 1.2
  shake = 0
  waveKills = 0
  bossDue = false
  flashTimer = 0
  state = 'playing'
  scoreEl.textContent = '0'
  livesEl.textContent = '3'
  waveEl.textContent = '1'
  shieldEl.textContent = '0'
  canvas.focus({ preventScroll: true })
  audio.tone(520, 0.1, 'triangle', 0.03)
}

// FIX 2: Added missing burst() function
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      sp = 60 + Math.random() * 180
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.4 + Math.random() * 0.3,
      color,
      s: 2 + Math.random() * 3,
    })
  }
}

function spawnEnemy() {
  const isBoss = bossDue
  const settings = waveSettings(difficultyInput.value, wave)
  const { speed, hp } = isBoss ? bossSettings(settings) : settings

  // FIX 1: Spread spawn across full perspective zone, biased toward edges
  // Use sign-biased random to push values toward +/-0.9 and +/-0.6
  const edgeBias = () => {
    const v = Math.random()
    // bias toward edges: square-root makes values cluster near 1, then flip sign randomly
    return Math.sqrt(v) * 0.9 * (Math.random() < 0.5 ? 1 : -1)
  }
  const x = edgeBias()
  const y = edgeBias() * (0.6 / 0.9) // scale to y range [-0.6, 0.6]

  // FIX 4: assign random shape (0, 1, 2) on spawn
  enemies.push({
    x,
    y,
    z: 0.88,
    hp,
    maxHp: hp,
    boss: isBoss,
    color: isBoss
      ? '#ff4d6d'
      : ['#7bffe5', '#ff6dbe', '#ffd36b', '#8b8bff'][Math.floor(Math.random() * 4)],
    // FIX 3: wider speed variance (0.6 + random * 0.8)
    speed: isBoss ? speed : speed * (0.6 + Math.random() * 0.8),
    shape: Math.floor(Math.random() * 3),
    // FIX 4: trail - last 3 positions
    trail: [],
    spawnTime: performance.now(),
  })
}

function nextWave() {
  wave++
  waveKills = 0
  bossDue = false
  waveEl.textContent = String(wave)
  audio.tone(660, 0.2, 'triangle', 0.04)
}

function callBoss() {
  bossDue = true
  spawnTimer = 0
  waveEl.textContent = `${wave} · Boss`
  audio.tone(140, 0.4, 'sawtooth', 0.04)
}

function shoot() {
  if (state !== 'playing') return
  if (ammo <= 0) {
    if (!reloading) {
      reloading = 1.2
      audio.tone(180, 0.1, 'sawtooth', 0.03)
    }
    return
  }
  ammo--
  // tracer from player weapon toward aim point
  bullets.push({ x: aimX, y: aimY, fromX: CX + 70, fromY: H - 30, life: 0.15 })
  // hit test: find the enemy closest to camera (smallest z) whose hitbox contains the aim
  let nearest = null,
    nearestZ = Infinity
  for (const e of enemies) {
    const s = 1 - e.z
    const ex = CX + e.x * s * 400
    const ey = CY + e.y * s * 300
    const size = shipSize(e)
    const dx = aimX - ex,
      dy = aimY - ey
    if (Math.hypot(dx, dy) < size && e.z < nearestZ) {
      nearestZ = e.z
      nearest = e
    }
  }
  if (nearest) {
    nearest.hp--
    // compute screen pos before potentially removing
    const hitX = sx(nearest),
      hitY = sy(nearest)
    burst(hitX, hitY, nearest.color, 12)
    audio.tone(660, 0.05, 'square', 0.02)
    // FIX 5: flash on hit
    flashTimer = 0.08
    if (nearest.hp <= 0) {
      enemies.splice(enemies.indexOf(nearest), 1)
      score += nearest.boss ? 500 : 100
      scoreEl.textContent = String(score)
      waveKills++
      burst(hitX, hitY, nearest.color, 24)
      audio.tone(880, 0.12, 'triangle', 0.03)
      if (nearest.boss) {
        shield = Math.min(SHIELD_MAX, shield + 1)
        shieldEl.textContent = String(shield)
        nextWave()
      } else if (!bossDue && waveKills >= waveTarget(wave)) {
        if (isBossWave(wave)) callBoss()
        else nextWave()
      }
    }
  } else {
    audio.tone(220, 0.04, 'square', 0.015)
  }
}

function shipSize(e) {
  return ((1 - e.z) * 60 + 8) * (e.boss ? 1.6 : 1)
}
function sx(e) {
  return CX + e.x * (1 - e.z) * 400
}
function sy(e) {
  return CY + e.y * (1 - e.z) * 300
}

function update(dt) {
  elapsed += dt
  shake = Math.max(0, shake - dt * 3)
  flashTimer = Math.max(0, flashTimer - dt)
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.life -= dt
    if (p.life <= 0) particles.splice(i, 1)
  }
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].life -= dt
    if (bullets[i].life <= 0) bullets.splice(i, 1)
  }
  if (state !== 'playing') return

  if (reloading > 0) {
    reloading -= dt
    if (reloading <= 0) {
      reloading = 0
      ammo = maxAmmo
    }
  }

  // spawn : une fois le boss annoncé, il arrive seul, et revient tant qu'il n'est pas abattu
  spawnTimer -= dt
  if (spawnTimer <= 0 && enemies.length < 12 && !enemies.some((e) => e.boss)) {
    spawnEnemy()
    spawnTimer = waveSettings(difficultyInput.value, wave).spawn * (0.7 + Math.random() * 0.6)
  }

  // move enemies toward camera
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i]
    // FIX 4: store trail before moving
    const ex = sx(e),
      ey = sy(e)
    e.trail.push({ x: ex, y: ey })
    if (e.trail.length > 3) e.trail.shift()

    e.z -= e.speed * dt
    if (e.z <= 0) {
      const hitX = sx(e),
        hitY = sy(e)
      enemies.splice(i, 1)
      burst(hitX, hitY, e.color, 28)
      for (let k = 0; k < 2; k++)
        particles.push({
          x: hitX,
          y: hitY,
          vx: (Math.random() - 0.5) * 260,
          vy: -40 - Math.random() * 120,
          life: 0.35,
          color: '#ffffff',
          s: 3,
        })
      flashTimer = 0.12
      shake = 1
      if (shield > 0) {
        shield--
        shieldEl.textContent = String(shield)
        audio.tone(300, 0.12, 'sawtooth', 0.03)
      } else {
        lives--
        livesEl.textContent = String(lives)
        audio.tone(180, 0.22, 'sawtooth', 0.045)
        if (lives <= 0) {
          state = 'over'
        }
      }
    }
  }
}

function drawShip(ctx, e, x, y, size, t) {
  const pulse = 0.72 + 0.28 * Math.sin(t * 3.2 + e.spawnTime * 0.001)
  const hull = e.color
  const dark = 'rgba(8, 18, 24, 0.95)'
  const light = 'rgba(255,255,255,0.85)'

  const pathHull = () => {
    ctx.beginPath()
    if (e.shape === 0) {
      // interceptor: sharp nose, wide wings
      ctx.moveTo(0, -size * 1.3)
      ctx.lineTo(size * 0.22, -size * 0.55)
      ctx.lineTo(size * 1.25, size * 0.35)
      ctx.lineTo(size * 0.45, size * 0.5)
      ctx.lineTo(size * 0.18, size * 0.95)
      ctx.lineTo(0, size * 0.55)
      ctx.lineTo(-size * 0.18, size * 0.95)
      ctx.lineTo(-size * 0.45, size * 0.5)
      ctx.lineTo(-size * 1.25, size * 0.35)
      ctx.lineTo(-size * 0.22, -size * 0.55)
    } else if (e.shape === 1) {
      // cruiser: broad saucer body
      ctx.moveTo(0, -size * 0.72)
      ctx.bezierCurveTo(
        size * 0.55,
        -size * 0.7,
        size * 1.25,
        -size * 0.18,
        size * 1.28,
        size * 0.18,
      )
      ctx.bezierCurveTo(
        size * 1.05,
        size * 0.48,
        size * 0.55,
        size * 0.85,
        size * 0.18,
        size * 0.98,
      )
      ctx.lineTo(0, size * 0.62)
      ctx.lineTo(-size * 0.18, size * 0.98)
      ctx.bezierCurveTo(
        -size * 0.55,
        size * 0.85,
        -size * 1.05,
        size * 0.48,
        -size * 1.28,
        size * 0.18,
      )
      ctx.bezierCurveTo(-size * 1.25, -size * 0.18, -size * 0.55, -size * 0.7, 0, -size * 0.72)
    } else {
      // spear: needle + stabilizers
      ctx.moveTo(0, -size * 1.55)
      ctx.lineTo(size * 0.26, -size * 0.45)
      ctx.lineTo(size * 0.95, size * 0.25)
      ctx.lineTo(size * 0.38, size * 0.42)
      ctx.lineTo(size * 0.22, size * 1.02)
      ctx.lineTo(0, size * 0.68)
      ctx.lineTo(-size * 0.22, size * 1.02)
      ctx.lineTo(-size * 0.38, size * 0.42)
      ctx.lineTo(-size * 0.95, size * 0.25)
      ctx.lineTo(-size * 0.26, -size * 0.45)
    }
    ctx.closePath()
  }

  // outer glow
  ctx.save()
  ctx.shadowColor = hull
  ctx.shadowBlur = 22 * pulse
  ctx.fillStyle = hull
  ctx.globalAlpha = 0.28
  pathHull()
  ctx.fill()
  ctx.restore()

  // main hull gradient
  const hg = ctx.createLinearGradient(0, -size * 1.4, 0, size * 1.1)
  hg.addColorStop(0, 'rgba(255,255,255,0.55)')
  hg.addColorStop(0.18, hull)
  hg.addColorStop(0.55, hull)
  hg.addColorStop(1, dark)
  ctx.save()
  pathHull()
  ctx.fillStyle = hg
  ctx.globalAlpha = 0.98
  ctx.fill()
  ctx.clip()

  // inner panel shading
  const panel = ctx.createLinearGradient(-size, 0, size, 0)
  panel.addColorStop(0, 'rgba(0,0,0,0.22)')
  panel.addColorStop(0.5, 'rgba(255,255,255,0.08)')
  panel.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = panel
  ctx.fillRect(-size * 1.5, -size * 1.7, size * 3, size * 3.2)

  // fuselage/core
  ctx.fillStyle = 'rgba(240,255,255,0.22)'
  ctx.beginPath()
  if (e.shape === 1) {
    if (ctx.roundRect)
      ctx.roundRect(-size * 0.42, -size * 0.22, size * 0.84, size * 0.7, size * 0.18)
    else ctx.rect(-size * 0.42, -size * 0.22, size * 0.84, size * 0.7)
  } else {
    ctx.moveTo(0, -size * (e.shape === 2 ? 1.15 : 0.95))
    ctx.lineTo(size * 0.22, size * 0.55)
    ctx.lineTo(0, size * 0.82)
    ctx.lineTo(-size * 0.22, size * 0.55)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // outline
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = Math.max(1.2, size * 0.045)
  pathHull()
  ctx.stroke()
  ctx.strokeStyle = hull
  ctx.globalAlpha = 0.55
  ctx.lineWidth = Math.max(1, size * 0.03)
  pathHull()
  ctx.stroke()
  ctx.restore()

  // trim lines
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = Math.max(1, size * 0.05)
  ctx.shadowColor = hull
  ctx.shadowBlur = 8 * pulse
  ctx.beginPath()
  if (e.shape === 0) {
    ctx.moveTo(-size * 0.95, size * 0.28)
    ctx.lineTo(-size * 0.2, -size * 0.25)
    ctx.lineTo(0, -size * 0.05)
    ctx.lineTo(size * 0.2, -size * 0.25)
    ctx.lineTo(size * 0.95, size * 0.28)
  } else if (e.shape === 1) {
    ctx.moveTo(-size * 1.05, size * 0.05)
    ctx.quadraticCurveTo(0, -size * 0.2, size * 1.05, size * 0.05)
    ctx.moveTo(-size * 0.55, size * 0.55)
    ctx.quadraticCurveTo(0, size * 0.2, size * 0.55, size * 0.55)
  } else {
    ctx.moveTo(0, -size * 1.35)
    ctx.lineTo(0, size * 0.85)
    ctx.moveTo(-size * 0.7, size * 0.2)
    ctx.lineTo(size * 0.7, size * 0.2)
  }
  ctx.stroke()
  ctx.restore()

  // canopy
  const canopyY = e.shape === 1 ? -size * 0.12 : -size * 0.18
  const cg = ctx.createRadialGradient(
    0,
    canopyY - size * 0.06,
    size * 0.04,
    0,
    canopyY,
    size * 0.34,
  )
  cg.addColorStop(0, 'rgba(245,255,255,0.98)')
  cg.addColorStop(0.45, 'rgba(180,245,255,0.75)')
  cg.addColorStop(1, 'rgba(20,40,60,0.15)')
  ctx.save()
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.ellipse(0, canopyY, size * 0.24, size * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = Math.max(1, size * 0.035)
  ctx.stroke()
  // canopy highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'
  ctx.lineWidth = Math.max(1, size * 0.02)
  ctx.beginPath()
  ctx.arc(-size * 0.06, canopyY - size * 0.06, size * 0.12, Math.PI * 1.1, Math.PI * 1.7)
  ctx.stroke()
  ctx.restore()

  // wingtip lights / sensors
  const tips =
    e.shape === 1
      ? [
          [-1.18, 0.15],
          [1.18, 0.15],
          [-0.35, 0.92],
          [0.35, 0.92],
        ]
      : [
          [-1.08, 0.38],
          [1.08, 0.38],
        ]
  for (const [tx, ty] of tips) {
    ctx.save()
    ctx.fillStyle = light
    ctx.shadowColor = hull
    ctx.shadowBlur = 10 * pulse
    ctx.beginPath()
    ctx.arc(tx * size, ty * size, Math.max(1.4, size * 0.065), 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  // front sensors
  for (const sx of [-0.22, 0.22]) {
    ctx.save()
    ctx.fillStyle = '#081218'
    ctx.beginPath()
    ctx.ellipse(sx * size, size * 0.05, size * 0.06, size * 0.045, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = light
    ctx.shadowColor = hull
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.arc(sx * size, size * 0.05, size * 0.025, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // engines
  const ex = e.boss ? '#ff4d6d' : '#ffd36b'
  const thrusters =
    e.shape === 1
      ? [
          [-0.32, 0.95],
          [0.32, 0.95],
        ]
      : e.shape === 2
        ? [
            [-0.18, 0.98],
            [0.18, 0.98],
          ]
        : [[0, 0.9]]
  for (const [px, py] of thrusters) {
    ctx.save()
    ctx.shadowColor = ex
    ctx.shadowBlur = 18 * pulse
    const eg = ctx.createRadialGradient(
      px * size,
      py * size,
      0,
      px * size,
      (py + 0.22) * size,
      size * 0.34,
    )
    eg.addColorStop(0, '#ffffff')
    eg.addColorStop(0.25, ex)
    eg.addColorStop(0.6, hull)
    eg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = eg
    ctx.beginPath()
    ctx.ellipse(
      px * size,
      (py + 0.1) * size,
      size * (e.shape === 1 ? 0.13 : 0.16),
      size * 0.26,
      0,
      0,
      Math.PI * 2,
    )
    ctx.fill()
    ctx.restore()
  }

  // hp bar
  if (e.maxHp > 1) {
    const ratio = e.hp / e.maxHp
    const bw = size * 2.1,
      bh = Math.max(3, size * 0.12)
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    if (ctx.roundRect) {
      ctx.beginPath()
      ctx.roundRect(-bw / 2, -size - 10, bw, bh, 2)
      ctx.fill()
    } else ctx.fillRect(-bw / 2, -size - 10, bw, bh)
    ctx.fillStyle = hull
    if (ctx.roundRect) {
      ctx.beginPath()
      ctx.roundRect(-bw / 2, -size - 10, bw * ratio, bh, 2)
      ctx.fill()
    } else ctx.fillRect(-bw / 2, -size - 10, bw * ratio, bh)
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'
    ctx.lineWidth = 1
    if (ctx.roundRect) {
      ctx.beginPath()
      ctx.roundRect(-bw / 2, -size - 10, bw, bh, 2)
      ctx.stroke()
    } else ctx.strokeRect(-bw / 2, -size - 10, bw, bh)
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H)
  ctx.save()
  if (shake > 0)
    ctx.translate((Math.random() - 0.5) * 16 * shake, (Math.random() - 0.5) * 12 * shake)

  // background (invaders-style generalized: gradient + nebula + faint rectangular grid + stars)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#0c211d')
  g.addColorStop(0.45, '#071713')
  g.addColorStop(1, '#060b12')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  const neb = (x, y, r, c) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r)
    rg.addColorStop(0, c)
    rg.addColorStop(1, 'transparent')
    ctx.fillStyle = rg
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  neb(W * 0.25 + Math.sin(elapsed * 0.17) * 30, H * 0.22, 260, 'rgba(0,224,165,0.10)')
  neb(W * 0.78, H * 0.3 + Math.cos(elapsed * 0.13) * 20, 240, 'rgba(36,185,155,0.11)')
  ctx.save()
  ctx.strokeStyle = 'rgba(155,255,240,0.045)'
  ctx.lineWidth = 1
  for (let x = 0; x <= W; x += 60) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, H)
    ctx.stroke()
  }
  for (let y = 0; y <= H; y += 60) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  ctx.restore()

  // stars
  for (const s of stars) {
    const tw = 0.45 + 0.55 * Math.sin(elapsed * (1.2 + s.s) + s.tw)
    ctx.globalAlpha = Math.max(0.15, (0.25 + s.s * 0.25) * tw)
    ctx.fillStyle = s.s > 1.2 ? '#baffeb' : '#f2fffc'
    ctx.beginPath()
    ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // perspective grid floor
  ctx.strokeStyle = 'rgba(123,255,224,0.16)'
  ctx.lineWidth = 1
  for (let i = 0; i < 12; i++) {
    const tt = i / 11
    const y = CY + (H - CY) * tt * 0.9
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  for (let i = -6; i <= 6; i++) {
    const x = CX + i * 80
    ctx.beginPath()
    ctx.moveTo(x, CY)
    ctx.lineTo(CX + (x - CX) * 4, H)
    ctx.stroke()
  }

  // enemies sorted far to near for correct overlap
  const sorted = enemies.slice().sort((a, b) => b.z - a.z)
  const t = elapsed

  for (const e of sorted) {
    const s = 1 - e.z
    const x = CX + e.x * s * 400
    const y = CY + e.y * s * 300
    const size = shipSize(e)

    // FIX 4: Draw trail / sillage behind enemy
    for (let ti = 0; ti < e.trail.length; ti++) {
      const tp = e.trail[ti]
      const alpha = ((ti + 1) / (e.trail.length + 1)) * 0.4
      const tSize = size * (0.4 + ti * 0.15)
      ctx.globalAlpha = alpha
      ctx.fillStyle = e.color
      ctx.shadowColor = e.color
      ctx.shadowBlur = 6
      ctx.beginPath()
      ctx.ellipse(tp.x, tp.y, tSize * 0.35, tSize * 0.2, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
    }
    ctx.globalAlpha = 1

    // Draw ship with shape variant
    ctx.save()
    ctx.translate(x, y)
    drawShip(ctx, e, x, y, size, t)
    ctx.restore()
  }

  // FIX 2: bullets — tracer line + dot
  for (const b of bullets) {
    const alpha = b.life / 0.15
    ctx.globalAlpha = alpha
    // tracer line from gun barrel (bottom-center of canvas) to aim
    ctx.strokeStyle = '#ffd36b'
    ctx.lineWidth = 2
    ctx.shadowColor = '#ffd36b'
    ctx.shadowBlur = 10
    ctx.beginPath()
    ctx.moveTo(b.fromX, b.fromY)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
    // bright dot at impact point
    ctx.fillStyle = '#fff'
    ctx.shadowColor = '#fff'
    ctx.shadowBlur = 20
    ctx.beginPath()
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
  }
  ctx.globalAlpha = 1

  // particles
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2)
    ctx.fillStyle = p.color
    ctx.shadowColor = p.color
    ctx.shadowBlur = 4
    ctx.fillRect(p.x, p.y, p.s, p.s)
    ctx.shadowBlur = 0
  }
  ctx.globalAlpha = 1

  // FIX 5: white flash on hit
  if (flashTimer > 0) {
    ctx.globalAlpha = 0.15 * (flashTimer / 0.08)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, W, H)
    ctx.globalAlpha = 1
  }

  // reticle
  ctx.strokeStyle = '#7bffe5'
  ctx.lineWidth = 2
  ctx.shadowColor = '#7bffe5'
  ctx.shadowBlur = 10
  ctx.beginPath()
  ctx.arc(aimX, aimY, 18, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(aimX - 26, aimY)
  ctx.lineTo(aimX - 10, aimY)
  ctx.moveTo(aimX + 10, aimY)
  ctx.lineTo(aimX + 26, aimY)
  ctx.moveTo(aimX, aimY - 26)
  ctx.lineTo(aimX, aimY - 10)
  ctx.moveTo(aimX, aimY + 10)
  ctx.lineTo(aimX, aimY + 26)
  ctx.stroke()
  ctx.shadowBlur = 0

  // ammo
  ctx.textAlign = 'left'
  ctx.fillStyle = '#8db6aa'
  ctx.font = '700 10px ui-sans-serif,system-ui'
  ctx.fillText('MUNITIONS', 20, H - 20)
  ctx.fillStyle = ammo > 5 ? '#eafff8' : '#ff6dbe'
  ctx.font = '800 18px ui-sans-serif,system-ui'
  ctx.fillText(`${ammo}/${maxAmmo}${reloading > 0 ? ' (recharge...)' : ''}`, 20, H - 2)

  if (state !== 'playing') {
    ctx.fillStyle = 'rgba(6,6,15,0.8)'
    ctx.fillRect(0, 0, W, H)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#7bffe5'
    ctx.font = '800 40px system-ui'
    const title =
      state === 'ready'
        ? 'STRIKE'
        : state === 'over'
          ? 'MISSION ECHOUEE'
          : state === 'paused'
            ? 'PAUSE'
            : 'VAGUE TERMINEE'
    ctx.fillText(title, CX, CY - 20)
    ctx.fillStyle = '#edfffa'
    ctx.font = '16px system-ui'
    const hint =
      state === 'ready'
        ? 'Clique pour lancer'
        : state === 'paused'
          ? 'Espace, P ou clic pour reprendre'
          : 'Clique, Espace ou Recommencer'
    ctx.fillText(hint, CX, CY + 20)
  }

  ctx.restore()
}

const keys = new Set()
document.querySelector('.game-options').addEventListener('change', (e) => {
  // Réglage à la souris : les touches reviennent au jeu. Au clavier, le focus reste sur l'option.
  if (!e.target.matches(':focus-visible')) canvas.focus({ preventScroll: true })
})
window.addEventListener('keydown', (e) => {
  if (e.target.matches('select, input, button')) return
  const k = e.key.toLowerCase()
  if (k === 'r') {
    if (ammo < maxAmmo && !reloading) {
      reloading = 1.2
      audio.tone(220, 0.1, 'sawtooth', 0.03)
    }
  }
  if (k === ' ') e.preventDefault()
  if (e.repeat) return
  if (k === ' ' && (state === 'ready' || state === 'over')) start()
  else if (k === ' ' || k === 'p' || k === 'escape') {
    if (state === 'playing') {
      state = 'paused'
    } else if (state === 'paused') {
      state = 'playing'
      last = performance.now()
    }
  }
})
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect()
  aimX = (e.clientX - rect.left) * (W / rect.width)
  aimY = (e.clientY - rect.top) * (H / rect.height)
})
canvas.addEventListener('click', () => {
  if (state === 'ready' || state === 'over') start()
  else if (state === 'paused') {
    state = 'playing'
    last = performance.now()
  } else if (state === 'playing') shoot()
})
document.querySelector('#pause').onclick = () => {
  if (state === 'playing') state = 'paused'
  else if (state === 'paused') {
    state = 'playing'
    last = performance.now()
    canvas.focus({ preventScroll: true })
  } else if (state === 'ready' || state === 'over') start()
}
document.querySelector('#restart').onclick = start
document.querySelector('#new-game').onclick = start

function frame(t) {
  const dt = Math.min((t - last) / 1000 || 0, 0.04)
  last = t
  update(dt)
  draw()
  requestAnimationFrame(frame)
}
last = performance.now()
initStars()
requestAnimationFrame(frame)
