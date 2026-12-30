/** 스테인드글라스 테트리스의 규칙. 그림과 소리는 모른다. */
export const COLS = 10
export const ROWS = 20
/** 창 위로 가려진 두 줄. 조각은 여기서 들어온다. */
export const HIDDEN = 2
export const KINDS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L']
export const PETALS = 10
export const LOCK_DELAY = 0.5
export const CLEAR_TIME = 0.52
const TOTAL = ROWS + HIDDEN
const MAX_RESETS = 15
const SOFT_INTERVAL = 0.045
const HOLD_FIRST = 0.18
const HOLD_NEXT = 0.05
const LINE_SCORES = [0, 100, 300, 500, 800]
const INTERVALS = [0.95, 0.82, 0.71, 0.61, 0.52, 0.44, 0.37, 0.31, 0.26, 0.22, 0.18, 0.15, 0.12]

const SHAPES = {
  I: { size: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
  O: { size: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  T: { size: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  S: { size: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  Z: { size: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  J: { size: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  L: { size: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
}
// 표준 벽차기(SRS). y는 위가 +라서 쓸 때 뒤집는다.
const OFFSETS = [
  [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
  [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
  [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
]
const I_KICKS = [
  [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
]

/** 돌린 모양의 네 칸 [x, y]. */
export function cellsOf(kind, turn = 0) {
  const { size, cells } = SHAPES[kind]
  let turned = cells
  for (let i = 0; i < turn; i++) turned = turned.map(([x, y]) => [size - 1 - y, x])
  return turned
}

function kicks(kind, from, to) {
  if (kind === 'O') return [[0, 0]]
  if (kind === 'I') return (to === (from + 1) % 4 ? I_KICKS[from] : I_KICKS[to].map(([x, y]) => [-x, -y]))
  return OFFSETS[from].map(([x, y], i) => [x - OFFSETS[to][i][0], y - OFFSETS[to][i][1]])
}

export const intervalOf = (level) => INTERVALS[Math.min(level, INTERVALS.length) - 1]
const emptyRow = () => Array(COLS).fill(null)
const fits = (board, piece) => cellsOf(piece.kind, piece.turn).every(([cx, cy]) => {
  const x = piece.x + cx, y = piece.y + cy
  return x >= 0 && x < COLS && y < TOTAL && y >= 0 && !board[y][x]
})
const landing = (board, piece) => {
  let y = piece.y
  while (fits(board, { ...piece, y: y + 1 })) y++
  return { ...piece, y }
}
const topKind = (row) => {
  const seen = {}
  for (const cell of row) seen[cell.kind] = (seen[cell.kind] ?? 0) + 1
  return KINDS.reduce((best, kind) => ((seen[kind] ?? 0) > (seen[best] ?? 0) ? kind : best), row[0].kind)
}

/** random: 0~1 난수. clears가 false면 줄이 차도 그대로 둔다(첫 화면 장식용). */
export function createTetris({ random = Math.random, clears = true } = {}) {
  let board = Array.from({ length: TOTAL }, emptyRow)
  let queue = [], active = null, held = null, canHold = true
  let score = 0, lines = 0, level = 1, combo = 0, rose = []
  let phase = 'playing', clearing = null, ids = 0
  let fall = 0, rest = 0, resets = 0
  let direction = 0, pushing = [], pushed = 0, soft = false
  let events = []
  const emit = (type, detail) => { events = [...events, { type, ...detail }] }

  function refill() {
    while (queue.length < 8) {
      const bag = [...KINDS]
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.min(i, Math.floor(random() * (i + 1)));
        [bag[i], bag[j]] = [bag[j], bag[i]]
      }
      // 첫 조각이 S나 Z면 빈 바닥에 구멍부터 생긴다.
      if (ids === 0 && queue.length === 0) bag.unshift(...bag.splice(bag.findIndex((kind) => kind !== 'S' && kind !== 'Z'), 1))
      queue = [...queue, ...bag]
    }
  }

  function spawn(kind = null) {
    refill()
    const next = kind ?? queue[0]
    if (!kind) queue = queue.slice(1)
    refill()
    const piece = { kind: next, turn: 0, x: Math.floor((COLS - SHAPES[next].size) / 2), y: HIDDEN - 1, id: ++ids }
    fall = 0; rest = 0; resets = 0
    const entry = [piece, { ...piece, y: piece.y - 1 }].find((candidate) => fits(board, candidate))
    active = entry ?? null
    if (!entry) end()
  }

  function end() {
    active = null; phase = 'over'; direction = 0; pushing = []; soft = false
    emit('over', { score, lines, level })
  }

  function touched() {
    if (rest > 0 && resets < MAX_RESETS) { rest = 0; resets++ }
  }

  function shift(step) {
    if (!active || phase !== 'playing') return false
    const moved = { ...active, x: active.x + step }
    if (!fits(board, moved)) return false
    active = moved; touched(); emit('move')
    return true
  }

  function turn(step) {
    if (!active || phase !== 'playing') return false
    const to = (active.turn + step + 4) % 4
    for (const [dx, dy] of kicks(active.kind, active.turn, to)) {
      const turned = { ...active, turn: to, x: active.x + dx, y: active.y - dy }
      if (fits(board, turned)) { active = turned; touched(); emit('rotate'); return true }
    }
    return false
  }

  function lower(isSoft) {
    if (!active || phase !== 'playing') return false
    const moved = { ...active, y: active.y + 1 }
    if (!fits(board, moved)) return false
    active = moved; rest = 0
    if (isSoft) { score += 1; emit('soft') }
    return true
  }

  function lock(distance = 0) {
    const piece = active
    const cells = cellsOf(piece.kind, piece.turn).map(([u, v]) => ({ x: piece.x + u, y: piece.y + v, u, v }))
    active = null; canHold = true
    board = board.map((row, y) => row.map((cell, x) => {
      const mine = cells.find((one) => one.x === x && one.y === y)
      return mine ? { kind: piece.kind, id: piece.id, u: mine.u, v: mine.v } : cell
    }))
    emit('lock', { kind: piece.kind, piece: { ...piece, y: piece.y - HIDDEN }, distance, cells: cells.map(({ x, y }) => ({ x, y: y - HIDDEN })) })
    if (cells.every(({ y }) => y < HIDDEN)) { end(); return }
    const full = clears ? board.flatMap((row, y) => (row.every(Boolean) ? [y] : [])) : []
    if (!full.length) { combo = 0; spawn(); return }
    combo += 1
    const gained = (LINE_SCORES[full.length] + (combo - 1) * 50) * level
    const petals = full.map((y) => topKind(board[y]))
    score += gained; lines += full.length
    clearing = { rows: full, time: 0 }
    phase = 'clearing'
    emit('clear', { rows: full.map((y) => y - HIDDEN), count: full.length, combo, gained, petals })
    const filled = [...rose, ...petals]
    if (filled.length >= PETALS) {
      rose = filled.slice(PETALS)
      level = Math.floor(lines / PETALS) + 1
      emit('rose', { level, petals: filled.slice(0, PETALS) })
    } else rose = filled
  }

  function collapse() {
    const rows = clearing.rows
    const kept = board.filter((_, y) => !rows.includes(y))
    board = [...rows.map(emptyRow), ...kept]
    clearing = null; phase = 'playing'
    emit('collapse', { rows: rows.map((y) => y - HIDDEN) })
    spawn()
  }

  function step(dt) {
    if (phase === 'clearing') {
      clearing = { ...clearing, time: clearing.time + dt }
      if (clearing.time >= CLEAR_TIME) collapse()
      return
    }
    if (phase !== 'playing' || !active) return
    if (direction) {
      pushed += dt
      while (pushed >= HOLD_FIRST) { pushed -= HOLD_NEXT; if (!shift(direction)) { pushed = HOLD_FIRST - HOLD_NEXT; break } }
    }
    fall += dt
    const interval = soft ? Math.min(SOFT_INTERVAL, intervalOf(level)) : intervalOf(level)
    while (fall >= interval && lower(soft)) fall -= interval
    if (fits(board, { ...active, y: active.y + 1 })) return
    fall = 0; rest += dt
    if (rest >= LOCK_DELAY) lock()
  }

  spawn()
  return {
    step,
    shift,
    turn,
    lower: () => lower(true),
    /** 꾹 누르기. 처음 누를 때 한 칸은 바로 움직인다. */
    push(next) { pushing = [...pushing.filter((one) => one !== next), next]; direction = next; pushed = 0; shift(next) },
    /** 두 방향을 겹쳐 누르다 하나를 떼면 아직 누르고 있는 쪽으로 이어 간다. */
    stopPush(which) { pushing = which ? pushing.filter((one) => one !== which) : []; const next = pushing.at(-1) ?? 0; if (next !== direction) pushed = HOLD_FIRST - HOLD_NEXT; direction = next },
    setSoft(value) { if (value && !soft) { lower(true); fall = 0 } soft = value },
    drop() {
      if (!active || phase !== 'playing') return false
      const goal = landing(board, active), distance = goal.y - active.y
      active = goal; score += distance * 2
      emit('drop', { distance })
      lock(distance)
      return true
    },
    hold() {
      if (!active || phase !== 'playing' || !canHold) return false
      const next = held
      held = active.kind; canHold = false
      emit('hold')
      spawn(next)
      return true
    },
    drain() { const out = events; events = []; return out },
    /** 창 안 좌표(맨 위 줄이 0)로 바꾼 지금 모습. */
    view() {
      const place = (piece) => piece && cellsOf(piece.kind, piece.turn).map(([u, v]) => ({ x: piece.x + u, y: piece.y + v - HIDDEN, u, v, kind: piece.kind, id: piece.id }))
      return { active: active && { ...active, y: active.y - HIDDEN }, cells: place(active), ghost: active && phase === 'playing' ? place(landing(board, active)) : null }
    },
    get rows() { return board.slice(HIDDEN) },
    get board() { return board },
    get next() { return queue.slice(0, 3) },
    get held() { return held },
    get canHold() { return canHold },
    get score() { return score },
    get lines() { return lines },
    get level() { return level },
    get rose() { return rose },
    get phase() { return phase },
    get clearing() { return clearing },
  }
}

/** 가장 고르게 쌓이는 자리. 테스트와 첫 화면 장식이 쓴다. → { turns, shift } */
export function bestMove(game) {
  const piece = game.view().active, board = game.board
  if (!piece) return null
  const start = { ...piece, y: piece.y + HIDDEN }
  let best = null
  for (let turns = 0; turns < (piece.kind === 'O' ? 1 : 4); turns++) {
    const turned = { ...start, turn: turns }
    if (!fits(board, turned)) continue
    for (const side of [-1, 1]) {
      for (let x = turned.x; fits(board, { ...turned, x }); x += side) {
        const spot = landing(board, { ...turned, x })
        const filled = board.map((row) => row.map(Boolean))
        for (const [cx, cy] of cellsOf(spot.kind, spot.turn)) filled[spot.y + cy][spot.x + cx] = true
        const kept = filled.filter((row) => !row.every(Boolean))
        const heights = Array.from({ length: COLS }, (_, c) => { const top = kept.findIndex((row) => row[c]); return top < 0 ? 0 : kept.length - top })
        const holes = heights.reduce((sum, h, c) => sum + h - kept.filter((row) => row[c]).length, 0)
        const bumps = heights.slice(1).reduce((sum, h, c) => sum + Math.abs(h - heights[c]), 0)
        const cost = 0.51 * heights.reduce((a, b) => a + b, 0) + 3.6 * holes + 0.18 * bumps - 0.76 * (TOTAL - kept.length)
        if (!best || cost < best.cost - 1e-9) best = { cost, turns, shift: x - turned.x }
      }
    }
  }
  return best && { turns: best.turns, shift: best.shift }
}
