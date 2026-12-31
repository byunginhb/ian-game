/** 과일 닌자 규칙: 30초 촬영, 콤보, 초고속 컷, 마지막 과일 폭주. 화면을 모르고 단위(u)와 초로만 센다. */
export const ROUND = 30
export const RUSH = 5
export const COMBO_GAP = 0.43
export const SLOW_LENGTH = 0.64
const SLOW_REST = 2.2, STROKE_GAP = 0.3, TRAIL = 0.1, CALM_START = 4

export const FRUITS = {
  watermelon: { radius: 54, score: 10 },
  orange: { radius: 43, score: 10 },
  lemon: { radius: 38, score: 12 },
  kiwi: { radius: 39, score: 12 },
  pomegranate: { radius: 45, score: 14 },
  strawberry: { radius: 40, score: 14 },
  blueberry: { radius: 31, score: 16 },
  gold: { radius: 42, score: 35 },
}
export const BULB = { radius: 34, score: -25 }
const PLAIN = Object.keys(FRUITS).filter((kind) => kind !== 'gold')

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function parseSave(raw, oldBest = 0) {
  const best = Number.isInteger(raw?.best) && raw.best > 0 ? raw.best : 0
  return { best: Math.max(best, oldBest) }
}

/** 점과 선분 사이의 거리 */
export function distanceTo(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy
  const t = length ? clamp(((x - ax) * dx + (y - ay) * dy) / length, 0, 1) : 0
  return Math.hypot(x - ax - dx * t, y - ay - dy * t)
}

/** 초고속 촬영 중의 시간 배율. 과일이 벌어질 틈을 준 뒤 멈춘 듯 느려졌다가 스르르 돌아온다. age는 실제 흐른 초. */
export function slowScale(age) {
  if (age < 0.07 || age >= SLOW_LENGTH) return 1
  if (age < 0.15) return 1 - 0.955 * ((age - 0.07) / 0.08)
  const back = clamp((age - 0.44) / (SLOW_LENGTH - 0.44), 0, 1)
  return 0.045 + 0.955 * back * back * back
}

/** ready(): 지금 던져도 되는 과일 목록. 아직 준비 중인 과일은 빼고 던진다. */
export function createRound({ width, height, random = Math.random, ready = () => null }) {
  const rand = (min, max) => min + random() * (max - min)
  let size = { width, height }, left = ROUND, score = 0, combo = 0, lastCut = -9, clock = 0, spawnIn = 0.35, serial = 0
  let items = [], rushed = false, over = false, slowAge = SLOW_LENGTH, slowRest = 0, bulbs = 0
  const strokes = new Map(), tally = { cut: 0, missed: 0, bestCombo: 0, slow: 0, bulbs: 0 }

  function launch({ rush = false } = {}) {
    const done = 1 - left / ROUND, warm = clock < CALM_START
    const bulb = !rush && !warm && (ready()?.includes('bulb') ?? true) && random() < Math.min(0.22, 0.08 + done * 0.18)
    const list = ready(), plain = list ? PLAIN.filter((one) => list.includes(one)) : PLAIN, can = (one) => !list || list.includes(one)
    const kind = bulb ? 'bulb' : !rush && random() < 0.08 && can('gold') ? 'gold' : plain[Math.floor(random() * plain.length) % plain.length]
    const { radius } = bulb ? BULB : FRUITS[kind]
    // 넓은 화면에서도 손이 닿는 가운데 무대로 모은다.
    const span = Math.min(size.width, 900), edge = (size.width - span) / 2
    const gravity = size.height * (rush ? 0.82 : 0.66), apex = rand(0.56, 0.86) * size.height + radius
    const vy = Math.sqrt(2 * gravity * apex), flight = 2 * vy / gravity
    const x = edge + rand(radius, span - radius), to = edge + rand(span * 0.18, span * 0.82)
    if (bulb) bulbs++
    const item = { id: ++serial, kind, radius, x, y: size.height + radius, vx: (to - x) / flight, vy: -vy, gravity, spin: rand(-1, 1), tilt: rand(0, 6.28) }
    items.push(item)
    return { type: 'launch', item, first: bulb && bulbs === 1 }
  }

  function startSlow(x, y) {
    if (slowRest > 0) return []
    slowAge = 0; slowRest = SLOW_REST; tally.slow++
    return [{ type: 'slow', x, y, combo }]
  }

  function cut(item, pointer, angle, offset) {
    items = items.filter((other) => other !== item)
    if (item.kind === 'bulb') {
      const lost = Math.min(score, -BULB.score)
      score -= lost; combo = 0; tally.bulbs++; strokes.delete(pointer)
      return [{ type: 'bulb', item, lost, angle }]
    }
    combo = clock - lastCut < COMBO_GAP ? combo + 1 : 1
    lastCut = clock
    const stroke = strokes.get(pointer), count = stroke && clock - stroke.at < STROKE_GAP ? stroke.count + 1 : 1
    strokes.set(pointer, { at: clock, count })
    const gained = FRUITS[item.kind].score + (combo >= 3 ? combo * 4 : 0)
    score += gained; tally.cut++; tally.bestCombo = Math.max(tally.bestCombo, combo)
    const events = [{ type: 'cut', item, angle, offset, gained, combo, count }]
    if (count === 3 || combo % 5 === 0) events.push(...startSlow(item.x, item.y))
    return events
  }

  const trails = []
  function sweep(pointer, ax, ay, bx, by, angle) {
    const events = []
    for (const item of [...items]) {
      if (item.off) continue
      if (distanceTo(item.x, item.y, ax, ay, bx, by) > item.radius * (item.kind === 'bulb' ? 0.85 : 1.12)) continue
      // 칼이 과일 가운데에서 얼마나 비켜 지나갔는지. 그 자리에서 그대로 갈라진다.
      const offset = (ax - item.x) * -Math.sin(angle) + (ay - item.y) * Math.cos(angle)
      events.push(...cut(item, pointer, angle, clamp(offset / item.radius, -0.42, 0.42)))
    }
    return events
  }

  return {
    /** 화면을 돌리면 떠 있던 과일도 같은 자리 비율로 옮긴다. */
    resize(next) {
      const rx = next.width / size.width, ry = next.height / size.height
      for (const item of items) { item.x *= rx; item.vx *= rx; item.y *= ry; item.vy *= ry; item.gravity *= ry }
      size = { ...next }; trails.length = 0
    },

    /** 손가락이 a에서 b로 지나갔다. 프레임 사이가 아무리 벌어져도 선분 전체로 판정한다. */
    slash(pointer, ax, ay, bx, by, angle = Math.atan2(by - ay, bx - ax)) {
      if (over || (ax === bx && ay === by)) return []
      trails.push({ pointer, ax, ay, bx, by, angle, until: clock + TRAIL })
      return sweep(pointer, ax, ay, bx, by, angle)
    },
    lift(pointer) { strokes.delete(pointer) },

    /** dt는 실제 초. 초고속 촬영 중에는 과일도 남은 시간도 함께 느려진다. */
    step(dt) {
      // 첫 과일이 준비되기 전에는 30초를 세지 않는다.
      if (over || (!items.length && ready()?.length === 0)) return []
      const events = [], pace = slowScale(slowAge), step = dt * pace, was = left
      slowAge += dt; clock += step; left = Math.max(0, left - step); slowRest = Math.max(0, slowRest - step)
      if (Math.ceil(left) !== Math.ceil(was)) events.push({ type: 'second', left: Math.ceil(left) })
      if (!rushed && left <= RUSH) {
        rushed = true; spawnIn = 0
        // 떠 있던 전구는 불이 꺼지고 서둘러 떨어진다. 꺼진 전구는 베이지 않는다.
        for (const item of items) if (item.kind === 'bulb') { item.off = true; item.gravity *= 1.8 }
        events.push({ type: 'rush' })
      }
      spawnIn -= step
      if (spawnIn <= 0 && left > 0.25) {
        const done = 1 - left / ROUND
        const burst = rushed ? 2 : random() < 0.28 + done * 0.16 ? 2 + Math.floor(random() * 2) : 1
        for (let i = 0; i < burst; i++) events.push(launch({ rush: rushed }))
        spawnIn = rushed ? 0.13 : rand(0.33, Math.max(0.36, 0.78 - done * 0.26))
      }
      for (const item of items) { item.x += item.vx * step; item.y += item.vy * step; item.vy += item.gravity * step }
      items = items.filter((item) => {
        const gone = item.vy > 0 && item.y > size.height + item.radius * 1.3
        if (gone) { events.push({ type: 'gone', item }); if (item.kind !== 'bulb') tally.missed++ }
        return !gone
      })
      // 방금 지나간 칼자국에 날아든 과일도 베인다.
      for (let i = trails.length - 1; i >= 0; i--) { const t = trails[i]; if (t.until < clock) trails.splice(i, 1); else events.push(...sweep(t.pointer, t.ax, t.ay, t.bx, t.by, t.angle)) }
      if (combo && clock - lastCut >= COMBO_GAP) { combo = 0; events.push({ type: 'calm' }) }
      if (left <= 0) { over = true; events.push({ type: 'over', score, tally: { ...tally } }) }
      return events
    },
    pace: () => slowScale(slowAge),
    view: () => ({ items, left, score, combo, rush: rushed, over, tally: { ...tally } }),
    /** 시험에서만 쓴다. */
    put(item) { const one = { id: ++serial, vx: 0, vy: 0, gravity: 0, spin: 0, tilt: 0, radius: (FRUITS[item.kind] ?? BULB).radius, ...item }; items.push(one); return one },
  }
}
