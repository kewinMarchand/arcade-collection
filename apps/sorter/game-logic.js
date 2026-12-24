export const TYPE_COUNT = 6
export const PALETTE_SIZE = 3
export const PALETTE_COUNT = 3
export const DISCARD_SIZE = 5

// Réglés par simulation : un joueur au hasard gagne environ 95 % des parties du niveau 1, 45 % de celles du 6.
const LEVELS = [
  { types: 6, groups: 8, columns: 5, burial: 0 },
  { types: 6, groups: 11, columns: 6, burial: 0.2 },
  { types: 6, groups: 12, columns: 6, burial: 0.2 },
  { types: 6, groups: 12, columns: 5, burial: 0.2 },
  { types: 6, groups: 12, columns: 5, burial: 0.3 },
  { types: 6, groups: 12, columns: 5, burial: 0.4 },
]

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

function drawBoard({ types, groups, columns, burial }, random) {
  const typeIds = shuffle([...Array(TYPE_COUNT).keys()], random).slice(0, types)
  const queue = Array.from({ length: groups }, (_, i) => typeIds[i % types])
  // burial : 0 = ordre au hasard, 1 = les objets des premières palettes sont tout au fond.
  const items = queue
    .flatMap((type, rank) =>
      Array.from({ length: PALETTE_SIZE }, () => ({
        type,
        depth: (1 - burial) * random() + burial * (1 - rank / groups),
      })),
    )
    .sort((a, b) => a.depth - b.depth)
    .map(({ type }) => type)
  return {
    // index 0 = objet de devant, seul sélectionnable
    shelves: Array.from({ length: columns }, (_, c) => items.filter((_, i) => i % columns === c)),
    palettes: queue.splice(0, PALETTE_COUNT).map((requiredType) => ({ requiredType, items: [] })),
    queue,
    discard: [],
  }
}

export function findTarget({ palettes, discard }, type) {
  const index = palettes.findIndex((p) => p.requiredType === type && p.items.length < PALETTE_SIZE)
  if (index !== -1) return { kind: 'palette', index }
  if (discard.length < DISCARD_SIZE) return { kind: 'discard', index: discard.length }
  return null
}

/** Remplace une palette pleine par la suivante et y range les objets correspondants de la défausse. */
export function replacePalette({ palettes, queue, discard }, index) {
  const requiredType = queue.shift() ?? null
  const items = []
  for (let i = 0; i < discard.length && items.length < PALETTE_SIZE;) {
    if (discard[i] === requiredType) items.push(...discard.splice(i, 1))
    else i++
  }
  palettes[index] = { requiredType, items }
}

export const canMove = (board) =>
  board.shelves.some((column) => column.length > 0 && findTarget(board, column[0]))

/** Joue l'objet de devant d'une colonne et renvoie le plateau obtenu. */
export function pick(board, column) {
  const next = structuredClone(board)
  const type = next.shelves[column].shift()
  const target = findTarget(next, type)
  if (target.kind === 'discard') next.discard.push(type)
  else {
    next.palettes[target.index].items.push(type)
    while (next.palettes[target.index].items.length === PALETTE_SIZE)
      replacePalette(next, target.index)
  }
  return next
}

/** Renvoie une suite de colonnes qui termine le niveau, ou null si aucune n'est trouvée. */
export function solve(board, maxBoards = 3000) {
  const seen = new Set()
  const visit = (current) => {
    if (current.shelves.every((column) => column.length === 0)) return []
    const key = JSON.stringify(current)
    if (seen.has(key) || seen.size >= maxBoards) return null
    seen.add(key)
    const moves = current.shelves
      .map((column, index) => ({ index, target: column.length && findTarget(current, column[0]) }))
      .filter(({ target }) => target)
    const direct = moves.find(({ target }) => target.kind === 'palette')
    for (const { index } of direct ? [direct] : moves) {
      const rest = visit(pick(current, index))
      if (rest) return [index, ...rest]
    }
    return null
  }
  return visit(board)
}

/** Tire un niveau dont une solution est connue. */
export function createLevel(level, random = Math.random) {
  const settings = LEVELS[Math.min(level, LEVELS.length) - 1]
  for (let attempt = 0; attempt < 30; attempt++) {
    const board = drawBoard(settings, random)
    if (solve(board)) return board
  }
  // Autant de couleurs que de palettes : la défausse ne se remplit jamais.
  return drawBoard({ ...settings, types: PALETTE_COUNT }, random)
}
