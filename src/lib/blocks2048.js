/** 2048 규칙. 판은 타일 목록이고, 타일의 id는 연출이 같은 블록을 따라가는 데 쓴다. */
export const SIZE = 4
export const GOAL = 2048
const MAX_VALUE = 2 ** 17

const isTileValue = (value) => Number.isInteger(value) && value >= 2 && value <= MAX_VALUE && (value & (value - 1)) === 0
export const toGrid = (tiles) => {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0))
  for (const tile of tiles) grid[tile.r][tile.c] = tile.value
  return grid
}
export const topValue = (tiles) => tiles.reduce((top, tile) => Math.max(top, tile.value), 0)

function spawn(tiles, nextId, random) {
  const grid = toGrid(tiles), empty = []
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (!grid[r][c]) empty.push([r, c])
  if (!empty.length) return null
  const [r, c] = empty[Math.floor(random() * empty.length)]
  return { id: nextId, value: random() < 0.9 ? 2 : 4, r, c }
}

export function canMove(tiles) {
  if (tiles.length < SIZE * SIZE) return true
  const grid = toGrid(tiles)
  return grid.some((row, r) => row.some((value, c) => value === row[c + 1] || value === grid[r + 1]?.[c]))
}

const statusOf = (tiles, kept) => {
  if (!kept && topValue(tiles) >= GOAL) return 'won'
  return canMove(tiles) ? 'playing' : 'over'
}

export function newGame(random = Math.random) {
  const first = spawn([], 1, random)
  return { tiles: [first, spawn([first], 2, random)], score: 0, kept: false, status: 'playing', nextId: 3, previous: null }
}

/** 한 줄을 미는 쪽 끝부터 센 타일들. 한 번 합친 블록은 같은 수에 다시 합쳐지지 않는다. */
function slideLine(line, place) {
  const steps = [], result = []
  let score = 0, slot = 0
  for (let i = 0; i < line.length; i++, slot++) {
    const tile = line[i], partner = line[i + 1], at = place(slot)
    steps.push({ id: tile.id, value: tile.value, from: { r: tile.r, c: tile.c }, to: at })
    if (partner?.value !== tile.value) { result.push({ ...tile, ...at }); continue }
    steps.push({ id: partner.id, value: tile.value, from: { r: partner.r, c: partner.c }, to: at })
    result.push({ value: tile.value * 2, ...at, parents: [tile.id, partner.id] })
    score += tile.value * 2
    i++
  }
  return { steps, result, score }
}

/** 움직인 것이 없으면 null. steps는 미끄러진 길, merges는 새로 생긴 블록, spawned는 새 타일. */
export function move(game, direction, random = Math.random) {
  if (game.status !== 'playing') return null
  const horizontal = direction === 'left' || direction === 'right', toEnd = direction === 'right' || direction === 'down'
  const at = (index, slot) => horizontal ? { r: index, c: toEnd ? SIZE - 1 - slot : slot } : { r: toEnd ? SIZE - 1 - slot : slot, c: index }
  const lines = Array.from({ length: SIZE }, (_, index) => slideLine(
    game.tiles.filter((tile) => (horizontal ? tile.r : tile.c) === index)
      .sort((a, b) => (horizontal ? a.c - b.c : a.r - b.r) * (toEnd ? -1 : 1)),
    (slot) => at(index, slot)))
  const steps = lines.flatMap((line) => line.steps)
  if (!steps.some(({ from, to }) => from.r !== to.r || from.c !== to.c)) return null

  let nextId = game.nextId
  const placed = lines.flatMap((line) => line.result).map((tile) => tile.parents ? { ...tile, id: nextId++ } : tile)
  const merges = placed.filter((tile) => tile.parents)
  const spawned = spawn(placed, nextId++, random)
  const tiles = [...placed.map(({ id, value, r, c }) => ({ id, value, r, c })), spawned]
  return {
    game: {
      tiles, nextId, kept: game.kept, status: statusOf(tiles, game.kept),
      score: game.score + lines.reduce((sum, line) => sum + line.score, 0),
      previous: { grid: toGrid(game.tiles), score: game.score, kept: game.kept },
    },
    steps, merges, spawned,
  }
}

export const keepPlaying = (game) => ({ ...game, kept: true, status: statusOf(game.tiles, true) })

const fromGrid = ({ grid, score, kept }, firstId = 1) => {
  const tiles = []
  grid.forEach((row, r) => row.forEach((value, c) => { if (value) tiles.push({ id: firstId + tiles.length, value, r, c }) }))
  return { tiles, score, kept, status: statusOf(tiles, kept), nextId: firstId + tiles.length, previous: null }
}

/** 가장 최근 한 수만 되돌린다. */
export const undo = (game) => game.previous ? fromGrid(game.previous, game.nextId) : null

const snapshot = ({ tiles, score, kept }) => ({ grid: toGrid(tiles), score, kept })
export const pack = (game) => ({ ...snapshot(game), previous: game.previous })

const parseBoard = (raw) => {
  const grid = raw?.grid
  if (!Array.isArray(grid) || grid.length !== SIZE || !grid.every((row) => Array.isArray(row) && row.length === SIZE && row.every((value) => value === 0 || isTileValue(value)))) return null
  if (!Number.isInteger(raw.score) || raw.score < 0 || grid.flat().filter(Boolean).length < 2) return null
  return { grid, score: raw.score, kept: raw.kept === true }
}

/** 저장된 판을 되살린다. 망가졌으면 null. */
export function unpack(raw) {
  const board = parseBoard(raw)
  return board && { ...fromGrid(board), previous: parseBoard(raw.previous) }
}

export const parseSave = (raw, oldBest = 0) => ({
  best: Math.max(Number.isInteger(raw?.best) && raw.best > 0 ? raw.best : 0, oldBest),
  top: isTileValue(raw?.top) ? raw.top : 0,
  game: unpack(raw?.game),
  muted: raw?.muted === true,
})
