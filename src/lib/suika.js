/**
 * 수박 게임 규칙과 물리. 화면·소리와 무관해서 node 테스트로 그대로 돌릴 수 있다.
 * 좌표: 상자 안쪽 왼쪽 위가 (0,0), y는 아래로. 상자 테두리보다 위는 음수.
 */
import { localize } from './locale.js'

export const BOX = { width: 420, height: 520 }
export const HOLD_Y = -62
export const STEP = 1 / 120

export const FRUITS = [
  { name: localize('블루베리', 'Blueberry'), english: 'blueberry', unit: localize('알', ''), radius: 16 },
  { name: localize('딸기', 'Strawberry'), english: 'strawberry', unit: localize('알', ''), radius: 22 },
  { name: localize('샤인머스캣', 'Grape'), english: 'grape', unit: localize('알', ''), radius: 28 },
  { name: localize('귤', 'Tangerine'), english: 'tangerine', unit: localize('개', ''), radius: 35 },
  { name: localize('자두', 'Plum'), english: 'plum', unit: localize('개', ''), radius: 43 },
  { name: localize('사과', 'Apple'), english: 'apple', unit: localize('개', ''), radius: 51 },
  { name: localize('배', 'Pear'), english: 'pear', unit: localize('개', ''), radius: 60 },
  { name: localize('복숭아', 'Peach'), english: 'peach', unit: localize('개', ''), radius: 69 },
  { name: localize('참외', 'Korean Melon'), english: 'korean melon', unit: localize('개', ''), radius: 79 },
  { name: localize('멜론', 'Melon'), english: 'melon', unit: localize('통', ''), radius: 90 },
  { name: localize('수박', 'Watermelon'), english: 'watermelon', unit: localize('통', ''), radius: 102 },
]
export const WATERMELON = FRUITS.length - 1
export const PUNCH_POINTS = 200
export const MAX_SHAKES = 3
export const OVERFLOW_LIMIT = 3

const DROP_LEVELS = 5
const DROP_COOLDOWN = 0.45
const COMBO_WINDOW = 1.5
const MAX_COMBO = 5
const SHAKE_TIME = 0.75
const SHAKE_REWARD_LEVEL = 8

const SUBSTEPS = 4
const GRAVITY = 1500
const FRICTION = 0.28
const BOUNCE = 0.16
const PUSH_SPEED = 240 // 겹친 과일이 서로 밀려나는 최대 속도. 자라나는 과일이 이웃을 튕겨 내지 않게 한다.
const SPREAD_SPEED = 110 // 겹침이 풀린 뒤 남겨 두는 최대 속도. 이게 없으면 커지는 수박이 위의 과일을 상자 밖으로 쏘아 올린다.
const GROW_TIME = 0.17
const GROW_FROM = 0.74
const MERGE_DELAY = 0.11

const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
export const mergePoints = (level) => (level * (level + 1)) / 2
export const clampDropX = (x, level) => clamp(x, FRUITS[level].radius + 1, BOX.width - FRUITS[level].radius - 1)

/** 저장된 판이 손상됐으면 null. localStorage는 믿을 수 없는 입력이다. */
export function readSnapshot(raw) {
  const isLevel = (value) => Number.isInteger(value) && value >= 0 && value <= WATERMELON
  if (!raw || typeof raw !== 'object') return null
  const { score, shakes, current, next, made, fruits } = raw
  if (!Number.isInteger(score) || score < 0) return null
  if (!Number.isInteger(shakes) || shakes < 0 || shakes > MAX_SHAKES) return null
  if (![current, next].every((level) => isLevel(level) && level < DROP_LEVELS)) return null
  if (!Array.isArray(made) || made.length !== FRUITS.length || !made.every((count) => Number.isInteger(count) && count >= 0)) return null
  // 화채를 만들어 상자가 텅 빈 순간에 나갔을 수도 있다.
  if (!Array.isArray(fruits) || fruits.length > 200 || (!fruits.length && !score)) return null
  if (!fruits.every((entry) => Array.isArray(entry) && isLevel(entry[0]) && entry.slice(1, 4).length === 3 && entry.slice(1, 4).every(Number.isFinite))) return null
  return { score, shakes, current, next, made: [...made], fruits }
}

export function createSuika({ random = Math.random, snapshot = null } = {}) {
  const draw = () => Math.floor(random() * DROP_LEVELS)
  let nextId = 1
  let events = []
  let shakeUntil = -Infinity
  // 닿았지만 아직 못 합친 짝. 튕겨 떨어져도 잊지 않아야 "닿았는데 왜 안 합쳐져?"가 없다.
  let touching = new Map()

  // 매 스텝 수천 번 갱신되는 물리 상태라 이 안에서만 제자리에서 바꾼다.
  const game = {
    time: 0,
    fruits: [],
    score: snapshot?.score ?? 0,
    current: snapshot?.current ?? draw(),
    next: snapshot?.next ?? draw(),
    made: snapshot?.made ?? FRUITS.map(() => 0),
    shakes: snapshot?.shakes ?? 2,
    readyAt: 0,
    overflow: 0,
    over: false,
    shakeOffset: 0,
  }

  function spawn(level, x, y, { grow = false, vx = 0, vy = 0, angle = 0, settled = false } = {}) {
    const { radius } = FRUITS[level]
    const fruit = {
      id: nextId++, level, x, y, angle, vx, vy, spin: 0,
      r: grow ? radius * GROW_FROM : radius,
      // 실제 비율(r²)보다 가볍게 잡아 큰 과일이 작은 과일을 뭉개지 않는다.
      invMass: 1 / radius ** 1.5,
      chain: 0, // 몇 번째 연쇄로 태어났는지. 손으로 놓은 과일은 0.
      born: game.time, growing: grow, fresh: grow, landedAt: settled ? game.time : null,
      px: x, py: y, pa: angle, sx: x, sy: y, sa: angle, ivx: 0, ivy: 0,
    }
    game.fruits.push(fruit)
    return fruit
  }

  for (const [level, x, y, angle] of snapshot?.fruits ?? []) spawn(level, x, y, { angle, settled: true })

  /** a와 b(없으면 벽)의 접촉 한 쌍을 풀고, 되튐 계산용 정보를 돌려준다. n은 a→b 방향. */
  function resolve(a, b, nx, ny, overlap, h) {
    const wa = a.invMass, wb = b ? b.invMass : 0
    const adx = a.x - a.px, ady = a.y - a.py
    const bdx = b ? b.x - b.px : 0, bdy = b ? b.y - b.py : 0
    const approach = (adx - bdx) * nx + (ady - bdy) * ny
    const push = Math.min(overlap, Math.max(0, approach) + PUSH_SPEED * h) / (wa + wb)
    a.x -= nx * push * wa; a.y -= ny * push * wa
    if (b) { b.x += nx * push * wb; b.y += ny * push * wb }

    // 마찰: 접점이 미끄러진 만큼을 이동과 회전으로 나눠 되돌린다. 덕분에 과일이 실제로 구른다.
    const tx = -ny, ty = nx
    const slipA = (a.x - a.px) * tx + (a.y - a.py) * ty + (a.angle - a.pa) * a.r
    const slipB = b ? (b.x - b.px) * tx + (b.y - b.py) * ty - (b.angle - b.pa) * b.r : 0
    const grip = clamp((slipA - slipB) / (3.5 * (wa + wb)), -FRICTION * push, FRICTION * push)
    a.x -= tx * grip * wa; a.y -= ty * grip * wa; a.angle -= (2.5 * grip * wa) / a.r
    if (b) { b.x += tx * grip * wb; b.y += ty * grip * wb; b.angle -= (2.5 * grip * wb) / b.r }

    const speed = (a.ivx - (b ? b.ivx : 0)) * nx + (a.ivy - (b ? b.ivy : 0)) * ny
    a.landedAt ??= game.time
    if (b) b.landedAt ??= game.time
    return { a, b, nx, ny, speed }
  }

  function substep(h, pairs) {
    const { fruits } = game
    const shaking = shakeUntil - game.time
    const sway = shaking > 0 ? Math.sin((SHAKE_TIME - shaking) * 26) * 3400 : 0
    const drag = Math.exp(-0.25 * h), spinDrag = Math.exp(-1.6 * h)
    for (const f of fruits) {
      f.vx = (f.vx + sway * h) * drag
      f.vy = (f.vy + GRAVITY * h) * drag
      f.spin *= spinDrag
      f.ivx = f.vx; f.ivy = f.vy
      f.px = f.x; f.py = f.y; f.pa = f.angle
      f.x += f.vx * h; f.y += f.vy * h; f.angle += f.spin * h
    }

    const hits = []
    for (let i = 0; i < fruits.length; i++) {
      const a = fruits[i]
      for (let j = i + 1; j < fruits.length; j++) {
        const b = fruits[j]
        const reach = a.r + b.r
        const dx = b.x - a.x, dy = b.y - a.y
        const squared = dx * dx + dy * dy
        if (squared > (reach + 0.8) ** 2) continue
        if (a.level === b.level) pairs.set(a.id * 100000 + b.id, [a, b])
        const distance = Math.sqrt(squared)
        if (distance >= reach) continue
        const nx = distance > 0.001 ? dx / distance : 1, ny = distance > 0.001 ? dy / distance : 0
        hits.push(resolve(a, b, nx, ny, reach - distance, h))
      }
    }
    for (const f of fruits) {
      const walls = [
        [0, 1, f.y + f.r - BOX.height],
        [-1, 0, f.r - f.x],
        [1, 0, f.x + f.r - BOX.width],
      ]
      for (const [nx, ny, overlap] of walls) {
        if (overlap > 0) hits.push(resolve(f, null, nx, ny, overlap, h))
      }
    }

    for (const f of fruits) {
      f.vx = (f.x - f.px) / h
      f.vy = (f.y - f.py) / h
      f.spin = (f.angle - f.pa) / h
    }
    for (const { a, b, nx, ny, speed } of hits) {
      const wa = a.invMass, wb = b ? b.invMass : 0
      const now = (a.vx - (b ? b.vx : 0)) * nx + (a.vy - (b ? b.vy : 0)) * ny
      // now가 음수면 서로 멀어지는 중. 세게 부딪혔으면 되튐만큼 벌리고, 지나치게 빠르면 붙잡는다.
      const bounce = speed > 70 ? BOUNCE * speed : 0
      const wanted = Math.max(-Math.max(bounce, SPREAD_SPEED), Math.min(now, -bounce))
      const impulse = (now - wanted) / (wa + wb)
      if (impulse !== 0) {
        a.vx -= nx * impulse * wa; a.vy -= ny * impulse * wa
        if (b) { b.vx += nx * impulse * wb; b.vy += ny * impulse * wb }
      }
      if (speed > 170) events.push({ type: 'hit', a: a.id, b: b?.id ?? null, level: a.level, nx, ny, speed })
    }
  }

  function merge(pairs) {
    const gone = new Set()
    const ready = (f) => !gone.has(f.id) && !f.fresh
    for (const [a, b] of pairs.values()) {
      if (!ready(a) || !ready(b)) continue
      gone.add(a.id); gone.add(b.id)
      // 빨리 놓는다고 콤보가 되지 않는다. 방금 합쳐진 과일이 또 합쳐질 때만 이어진다.
      const combo = 1 + Math.max(...[a, b].map((f) => (game.time - f.born < COMBO_WINDOW ? f.chain : 0)))
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2
      const isPunch = a.level === WATERMELON
      const points = (isPunch ? PUNCH_POINTS : mergePoints(a.level + 1)) * Math.min(combo, MAX_COMBO)
      game.score += points
      if (isPunch) {
        events.push({ type: 'punch', level: WATERMELON, x, y, points, combo })
        continue
      }
      const level = a.level + 1
      game.made[level]++
      const fruit = spawn(level, x, y, { grow: true, vx: (a.vx + b.vx) / 4, vy: Math.min(0, (a.vy + b.vy) / 4) - 40, angle: (a.angle + b.angle) / 2, settled: true })
      fruit.chain = combo
      events.push({ type: 'merge', id: fruit.id, level, x, y, points, combo })
      if (level >= SHAKE_REWARD_LEVEL && game.shakes < MAX_SHAKES) {
        game.shakes++
        events.push({ type: 'reward', x, y })
      }
    }
    if (gone.size) game.fruits = game.fruits.filter((f) => !gone.has(f.id))
    if (pairs.size) touching = new Map([...pairs].filter(([, pair]) => pair.every((f) => !gone.has(f.id))))
  }

  function checkOverflow() {
    const spilling = game.time > shakeUntil + 0.5 && game.fruits.some((f) => f.y - f.r < -2 && f.landedAt !== null && game.time - f.landedAt > 0.7)
    game.overflow = spilling ? game.overflow + STEP : Math.max(0, game.overflow - STEP * 3)
    if (game.overflow < OVERFLOW_LIMIT) return
    game.over = true
    events.push({ type: 'over' })
  }

  return Object.assign(game, {
    spawn,
    isReady: () => !game.over && game.time >= game.readyAt && game.time >= shakeUntil,
    isShaking: () => game.time < shakeUntil,

    drop(x) {
      if (!game.isReady()) return null
      const level = game.current
      const fruit = spawn(level, clampDropX(x, level), HOLD_Y)
      game.current = game.next
      game.next = draw()
      game.readyAt = game.time + DROP_COOLDOWN
      return fruit
    },

    shake() {
      if (game.over || game.shakes < 1 || !game.fruits.length || game.time < shakeUntil) return false
      game.shakes--
      shakeUntil = game.time + SHAKE_TIME
      for (const f of game.fruits) f.vy -= 260 + random() * 240
      return true
    },

    /** 고정 간격(STEP)만큼 진행하고 그동안 일어난 일을 돌려준다. */
    step() {
      events = []
      if (game.over) return events
      game.time += STEP
      for (const f of game.fruits) {
        f.sx = f.x; f.sy = f.y; f.sa = f.angle
        if (!f.growing) continue
        f.fresh = game.time - f.born < MERGE_DELAY // 연쇄가 한 단계씩 눈에 보이게 잠깐 기다린다.
        const progress = Math.min(1, (game.time - f.born) / GROW_TIME)
        f.r = FRUITS[f.level].radius * (GROW_FROM + (1 - GROW_FROM) * progress)
        f.growing = progress < 1
      }
      for (let i = 0; i < SUBSTEPS; i++) substep(STEP / SUBSTEPS, touching)
      merge(touching)
      const shaking = shakeUntil - game.time
      game.shakeOffset = shaking > 0 ? Math.sin((SHAKE_TIME - shaking) * 26) * 13 * (shaking / SHAKE_TIME) : 0
      checkOverflow()
      return events
    },

    /** 지금 x에서 놓으면 처음 닿는 높이. 조준선이 쓴다. */
    landingY(x, level) {
      const { radius } = FRUITS[level]
      return game.fruits.reduce((lowest, f) => {
        const reach = radius + f.r, dx = f.x - x
        return Math.abs(dx) >= reach ? lowest : Math.min(lowest, f.y - Math.sqrt(reach * reach - dx * dx))
      }, BOX.height - radius)
    },

    snapshot: () => ({
      score: game.score, shakes: game.shakes, current: game.current, next: game.next, made: [...game.made],
      fruits: game.fruits.map((f) => [f.level, Math.round(f.x * 10) / 10, Math.round(f.y * 10) / 10, Math.round(f.angle * 100) / 100]),
    }),
  })
}
