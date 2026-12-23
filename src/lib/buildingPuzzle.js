// Four slide rails with four positions each. A move exchanges one shape with an
// orthogonally adjacent empty slot; no tile may jump through another tile.
export const SIZE = 4
export const EMPTY = 0
export const SHAPES = [1, 2, 3]
export const MODES = ['easy', 'medium', 'hard']
export const CARD_COUNT = 24
export const FACE_COUNT = CARD_COUNT * 2
export const sameBoard = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
export const boardKey = board => board.join('')
export const neighbors = index => [index - SIZE, index + SIZE, index % SIZE ? index - 1 : -1, index % SIZE < SIZE - 1 ? index + 1 : -1].filter(i => i >= 0 && i < SIZE * SIZE)
export const destinations = (board, from) => board[from] ? neighbors(from).filter(i => board[i] === EMPTY) : []
export function slide(board, from, to) {
  if (!destinations(board, from).includes(to)) return null
  const next = [...board]
  next[to] = next[from]
  next[from] = EMPTY
  return next
}
export function matchCount(board, goal) {
  return goal.reduce((count, value, i) => count + Number(value !== EMPTY && value === board[i]), 0)
}
export function makeRandom(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Hand-shaped skyline families: tiny houses, towers, steps, arches and castles.
// The four rails stay the same; the number of blocks grows across the deck.
const skylines = [
  [1, 2, 1, 1], [1, 1, 2, 1], [1, 2, 2, 1], [2, 1, 1, 2],
  [1, 2, 3, 1], [2, 2, 1, 2], [2, 3, 2, 1], [1, 3, 3, 1],
  [2, 1, 3, 2], [3, 2, 1, 2], [2, 3, 3, 1], [1, 2, 3, 3],
  [3, 1, 3, 2], [2, 3, 1, 3], [3, 2, 3, 2], [2, 4, 2, 2],
  [4, 2, 2, 3], [2, 3, 4, 2], [3, 4, 1, 3], [3, 3, 2, 4],
  [4, 2, 3, 3], [3, 4, 3, 2], [4, 3, 2, 4], [3, 4, 4, 3],
]
export function cardGoal(card, side) {
  const heights = side ? [...skylines[card]].reverse() : skylines[card]
  const rng = makeRandom(20261223 + card * 7919 + side * 239)
  const board = Array(16).fill(EMPTY)
  let occupied = 0
  for (let row = SIZE - 1; row >= 0; row--) {
    for (let col = 0; col < SIZE; col++) {
      if (row >= SIZE - heights[col]) {
        // All three shapes are introduced immediately. Later cards mix patterns.
        board[row * SIZE + col] = occupied < 3 ? (occupied + card + side) % 3 + 1 : Math.floor(rng() * 3) + 1
        occupied++
      }
    }
  }
  return board
}
export function validGoal(goal) {
  return Array.isArray(goal) && goal.length === SIZE * SIZE && goal.every(x => Number.isInteger(x) && x >= EMPTY && x <= 3) && goal.some(Boolean) && goal.includes(EMPTY)
}

// Minimum assignment distance for each indistinguishable shape, a lower bound
// on the number of adjacent slides required (with obstacles it may take more).
export function distanceBound(board, goal) {
  let total = 0
  for (const shape of SHAPES) {
    const from = board.flatMap((v, i) => v === shape ? [i] : [])
    const to = goal.flatMap((v, i) => v === shape ? [i] : [])
    if (from.length !== to.length) return Infinity
    const costs = Array(1 << to.length).fill(Infinity)
    costs[0] = 0
    for (let mask = 0; mask < costs.length; mask++) {
      const n = mask.toString(2).replaceAll('0', '').length
      if (n >= from.length || costs[mask] === Infinity) continue
      for (let j = 0; j < to.length; j++) {
        if (mask & (1 << j)) continue
        const d = Math.abs(from[n] % SIZE - to[j] % SIZE) + Math.abs(Math.floor(from[n] / SIZE) - Math.floor(to[j] / SIZE))
        costs[mask | (1 << j)] = Math.min(costs[mask | (1 << j)], costs[mask] + d)
      }
    }
    total += costs.at(-1)
  }
  return total
}

// Build the challenge by walking away from the answer. Avoid repeated board
// states and choose a candidate with many displaced shapes, not random parity.
// The resulting path is a proof of solvability and a gentle hint fallback.
export function makePuzzle(goal, steps, seed) {
  if (!validGoal(goal)) return null
  let best = null
  for (let attempt = 0; attempt < 16; attempt++) {
    const rng = makeRandom(seed + 7381 * attempt)
    const route = [[...goal]]
    const seen = new Set([boardKey(goal)])
    for (let n = 0; n < steps; n++) {
      const current = route.at(-1)
      const choices = []
      for (let from = 0; from < current.length; from++) {
        for (const to of destinations(current, from)) {
          const next = slide(current, from, to)
          if (!seen.has(boardKey(next))) choices.push(next)
        }
      }
      if (!choices.length) break
      const next = choices[Math.floor(rng() * choices.length)]
      route.push(next)
      seen.add(boardKey(next))
    }
    const start = route.at(-1)
    if (sameBoard(start, goal)) continue
    const mismatch = start.reduce((count, value, i) => count + Number(goal[i] !== value), 0)
    const score = distanceBound(start, goal) * 8 + mismatch * 2 + route.length
    if (!best || score > best.score) best = { goal: [...goal], start, route, score }
  }
  if (!best) return null
  return { goal: best.goal, start: best.start, route: best.route }
}
export function cardPuzzle(card, side, mode = 'easy') {
  const face = card * 2 + side
  const easySteps = [1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8]
  const depth = easySteps[Math.floor(face / 4)]
  const steps = mode === 'hard' ? 30 + Math.floor(face * .7) : mode === 'medium' ? 7 + Math.floor(face * .35) : depth
  return makePuzzle(cardGoal(card, side), steps, 52181 + face * 97 + MODES.indexOf(mode) * 3013)
}
// Keep a breadcrumb trail to the answer. Rejoining any earlier trail state
// trims the detour; a hint is always a legal move toward a known completion.
export function recordRoute(route, board) {
  const earlier = route.findIndex(state => sameBoard(state, board))
  return earlier >= 0 ? route.slice(0, earlier + 1) : [...route, board]
}
export function hintMove(route) {
  if (route.length < 2) return null
  const board = route.at(-1)
  const prev = route.at(-2)
  const from = board.findIndex((value, i) => value !== EMPTY && prev[i] === EMPTY)
  const to = prev.findIndex((value, i) => value !== EMPTY && board[i] === EMPTY)
  return sameBoard(slide(board, from, to) || [], prev) ? { from, to } : null
}
export function readProgress(storage) {
  try {
    const raw = JSON.parse(storage?.getItem('ian-building-progress-v1') || '{}')
    return Object.fromEntries(MODES.map(mode => [mode, Array.from(new Set((Array.isArray(raw?.[mode]) ? raw[mode] : []).filter(x => Number.isInteger(x) && x >= 0 && x < FACE_COUNT)))]))
  } catch { return { easy: [], medium: [], hard: [] } }
}
export function saveProgress(storage, progress) {
  try { storage?.setItem('ian-building-progress-v1', JSON.stringify(progress)) } catch { /* Progress remains available in this session. */ }
}
