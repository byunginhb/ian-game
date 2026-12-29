/** 신기전 규칙: 구불구불 내려오는 이무기의 몸마디를 쏘아 없애고, 마지막에 머리와 겨룬다. */
import { localize } from './locale.js'

export const H = 640
export const CART_Y = H - 62
export const LIVES = 3
export const MAX_POWER = 5
export const ROW = 60 // 한 줄 내려올 때의 높이
const MARGIN = 48, FIRST_ROW = 96, SPACING = 33, BITE_Y = CART_Y - 62
export const widthFor = (width, height) => Math.max(380, Math.min(980, (width / height) * H))

/** length: 몸마디 수(이무기마다), hp: 마디 체력, row: 한 줄 지나는 시간, armor·fire: 특별한 마디 비율 */
export const STAGES = [
  { name: localize('풀빛 이무기', 'Grass Imugi'), length: [9], hp: 2, row: 3.5, armor: 0, fire: 0.12, shots: 0, look: ['#5fae4a', '#f3dc8a', '#d8402f'] },
  { name: localize('노을 이무기', 'Sunset Imugi'), length: [12], hp: 3, row: 3.4, armor: 0, fire: 0.14, shots: 1, look: ['#e8733a', '#ffe3a0', '#2f7f86'] },
  { name: localize('먹구름 이무기', 'Storm Imugi'), length: [14], hp: 8, row: 3.3, armor: 0.25, fire: 0.12, shots: 1, look: ['#6d7a94', '#dfe4ee', '#e0a82e'] },
  { name: localize('쌍둥이 이무기', 'Twin Imugi'), length: [9, 9], hp: 8, row: 3.6, armor: 0.12, fire: 0.16, shots: 1, look: ['#d85a7a', '#ffe0d2', '#3b6fb5'] },
  { name: localize('서리 이무기', 'Frost Imugi'), length: [18], hp: 15, row: 3.1, armor: 0.2, fire: 0.14, shots: 1, look: ['#5fb4cf', '#f4fbff', '#c23f56'] },
  { name: localize('번개 이무기', 'Lightning Imugi'), length: [18], hp: 21, row: 2.6, armor: 0.15, fire: 0.18, shots: 3, look: ['#8a62b8', '#ffe680', '#ffb52e'] },
  { name: localize('황금 쌍둥이', 'Golden Twins'), length: [12, 12], hp: 24, row: 3.1, armor: 0.25, fire: 0.18, shots: 3, look: ['#dda12a', '#fff3c4', '#b7322a'] },
  { name: localize('천 년 묵은 이무기', 'Thousand-Year Imugi'), length: [26], hp: 34, row: 2.9, armor: 0.25, fire: 0.16, shots: 3, look: ['#b7322a', '#f7d77a', '#2f8f6f'] },
]
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

/** 머리가 지나온 거리로 위치를 구한다. 가로로 가다가 반원을 그리며 아래 줄로 내려간다. */
export function pathAt(distance, width, mirror = 1) {
  const long = width - MARGIN * 2, r = ROW / 2, lap = long + Math.PI * r
  const row = Math.max(0, Math.floor(distance / lap)), along = distance - row * lap, dir = row % 2 ? -1 : 1
  let x, y = FIRST_ROW + row * ROW, angle
  if (along <= long) { x = MARGIN + along; angle = 0; y += Math.sin(x * 0.028 + row * 1.7) * 7 } else {
    const a = (along - long) / r
    x = width - MARGIN + Math.sin(a) * r; y += r - Math.cos(a) * r; angle = a
  }
  if (dir < 0) { x = width - x; angle = Math.PI - angle }
  if (mirror < 0) { x = width - x; angle = Math.PI - angle }
  return { x, y, angle }
}
export const lapOf = (width) => width - MARGIN * 2 + (Math.PI * ROW) / 2

export function createHunt(stage, { width = 400, random = Math.random, carry = {} } = {}) {
  const plan = STAGES[stage]
  let nextId = 1
  const game = {
    stage, width, time: 0, phase: 'play', score: 0, lives: carry.lives ?? LIVES, power: carry.power ?? 1, spread: carry.spread ?? 1, bombs: carry.bombs ?? 1, shield: false,
    cart: { x: width / 2, vx: 0, safeUntil: 0 }, arrows: [], fires: [], items: [], rocket: null, fireAt: 0.6, combo: 0, comboUntil: 0,
  }
  const kindOf = (i) => (i % 5 === 3 ? 'pearl' : random() < plan.fire ? 'fire' : random() < plan.armor ? 'armor' : 'scale')
  game.snakes = plan.length.map((length, index) => {
    const segments = Array.from({ length }, (_, i) => { const kind = kindOf(i), hp = kind === 'armor' ? plan.hp * 2 : kind === 'fire' ? Math.ceil(plan.hp * 0.7) : plan.hp; return { id: nextId++, kind, hp, max: hp, back: 40 + i * SPACING, hit: -9 } })
    const hp = Math.round((12 + stage * 26) / plan.length.length)
    return { id: index, mirror: index % 2 ? -1 : 1, distance: -70, segments, head: { hp, max: hp, hit: -9 }, rage: 0, state: 'crawl', shotAt: 4 + index * 1.4, aiming: 0, x: -100, y: FIRST_ROW, angle: 0 }
  })
  game.total = game.snakes.reduce((sum, snake) => sum + snake.segments.length, 0)
  game.left = () => game.snakes.reduce((sum, snake) => sum + snake.segments.length, 0)

  const add = (points, x, y, events) => { game.score += points; events.push({ type: 'points', points, x, y }) }
  const dropItem = (x, y) => {
    const pool = [...(game.power < MAX_POWER ? ['power', 'power'] : []), ...(game.spread < 4 ? ['spread', 'spread'] : []), 'bomb', ...(game.shield ? [] : ['shield']), ...(game.lives < LIVES ? ['heart'] : [])]
    game.items = [...game.items, { id: nextId++, kind: pool[Math.floor(random() * pool.length)], x: clamp(x, 26, width - 26), y, sway: random() * 6 }]
  }

  function hurtSegment(snake, segment, damage, events) {
    segment.hp -= damage; segment.hit = game.time
    if (segment.hp > 0) { events.push({ type: 'hit', x: segment.x, y: segment.y, kind: segment.kind }); return }
    if (!snake.segments.includes(segment)) return
    const at = snake.segments.indexOf(segment)
    snake.segments = snake.segments.filter((other) => other !== segment)
    snake.distance -= 16 // 맞으면 주춤 물러난다.
    game.combo = game.time < game.comboUntil ? game.combo + 1 : 1; game.comboUntil = game.time + 1.1
    events.push({ type: 'burst', x: segment.x, y: segment.y, kind: segment.kind, combo: game.combo })
    add(10 * segment.max + (game.combo - 1) * 5, segment.x, segment.y, events)
    if (segment.kind === 'pearl') dropItem(segment.x, segment.y)
    if (segment.kind === 'fire') for (const other of [snake.segments[at - 1], snake.segments[at]].filter(Boolean)) hurtSegment(snake, other, 4 + stage * 2, events)
    if (!snake.segments.length && snake.state !== 'rage') { snake.state = 'rage'; snake.rage = game.time; events.push({ type: 'rage', x: snake.x, y: snake.y }) }
  }
  function hurtHead(snake, damage, events) {
    if (snake.state !== 'rage') { events.push({ type: 'spark', x: snake.x, y: snake.y }); return }
    snake.head.hp -= damage; snake.head.hit = game.time
    if (snake.head.hp > 0) { events.push({ type: 'hit', x: snake.x, y: snake.y, kind: 'head' }); return }
    snake.state = 'gone'
    events.push({ type: 'headdown', x: snake.x, y: snake.y }); add(300 + stage * 100, snake.x, snake.y, events)
    if (game.snakes.every((other) => other.state === 'gone')) { game.phase = 'clear'; game.fires = []; events.push({ type: 'clear' }) }
  }
  function hurtCart(events) {
    if (game.time < game.cart.safeUntil || game.phase !== 'play') return
    game.cart.safeUntil = game.time + 1.8
    if (game.shield) { game.shield = false; events.push({ type: 'guard' }); return }
    game.lives--
    events.push({ type: 'hurt', x: game.cart.x })
    if (game.lives <= 0) { game.phase = 'lost'; events.push({ type: 'lost' }) }
  }

  function moveSnake(snake, dt, events) {
    if (snake.state === 'gone') return
    if (snake.state === 'rage') { // 몸을 잃은 머리가 하늘을 휘젓는다.
      const t = (game.time - snake.rage) * (0.8 + stage * 0.05) + snake.id * 2.2
      const x = width / 2 + Math.sin(t) * (width / 2 - 60) * snake.mirror, y = 170 + Math.sin(t * 2.1) * 75, ease = Math.min(1, dt * 2.4)
      snake.angle = x < snake.x ? Math.PI : 0
      snake.x += (x - snake.x) * ease; snake.y += (y - snake.y) * ease
    } else {
      snake.distance += (lapOf(width) / (plan.row * (width / 380) ** 0.35)) * dt
      Object.assign(snake, pathAt(snake.distance, width, snake.mirror))
      snake.segments.forEach((segment, i) => {
        segment.back += (40 + i * SPACING - segment.back) * Math.min(1, dt * 5)
        Object.assign(segment, pathAt(snake.distance - segment.back, width, snake.mirror))
      })
      if (snake.y > BITE_Y) { snake.distance = -70 - snake.id * 60; events.push({ type: 'bite' }); game.cart.safeUntil = Math.min(game.cart.safeUntil, game.time); hurtCart(events) }
    }
    if (!plan.shots && snake.state !== 'rage') return
    if (!snake.aiming && game.time > snake.shotAt && snake.y < CART_Y - 190 && snake.x > 10 && snake.x < width - 10) { snake.aiming = game.time + 0.55; events.push({ type: 'aim' }) }
    if (snake.aiming && game.time > snake.aiming) {
      const base = Math.atan2(CART_Y - snake.y, game.cart.x - snake.x), count = Math.max(1, plan.shots)
      game.fires = [...game.fires, ...Array.from({ length: count }, (_, i) => { const a = base + (i - (count - 1) / 2) * 0.32, v = 155 + stage * 9; return { id: nextId++, x: snake.x, y: snake.y + 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v } })]
      snake.aiming = 0; snake.shotAt = game.time + (snake.state === 'rage' ? 1.7 : 3.1) * (0.8 + random() * 0.5) - stage * 0.08
      events.push({ type: 'spit' })
    }
  }

  function shoot(events) {
    if (game.time < game.fireAt || !game.snakes.some((snake) => snake.state !== 'gone')) return
    game.fireAt = game.time + 0.3 - game.power * 0.028
    const lanes = [[0], [-9, 9], [-16, 0, 16], [-24, -12, 0, 12, 24]][game.spread - 1]
    game.arrows = [...game.arrows, ...lanes.map((dx) => ({ id: nextId++, x: game.cart.x + dx * 0.7, y: CART_Y - 34, vx: dx * (game.spread > 2 ? 2.4 : 0), vy: -640, damage: game.power }))]
    events.push({ type: 'shoot' })
  }

  function moveArrows(dt, events) {
    game.arrows = game.arrows.filter((arrow) => {
      arrow.x += arrow.vx * dt; arrow.y += arrow.vy * dt
      if (arrow.y < -30) return false
      const fire = game.fires.find((other) => Math.hypot(other.x - arrow.x, other.y - arrow.y) < 17)
      if (fire) { game.fires = game.fires.filter((other) => other !== fire); events.push({ type: 'snuff', x: fire.x, y: fire.y }); add(5, fire.x, fire.y, events); return false }
      for (const snake of game.snakes) {
        if (snake.state === 'gone') continue
        const segment = snake.segments.find((other) => Math.hypot(other.x - arrow.x, other.y - arrow.y) < 20)
        if (segment) { hurtSegment(snake, segment, arrow.damage, events); return false }
        if (Math.hypot(snake.x - arrow.x, snake.y - arrow.y) < 30) { hurtHead(snake, arrow.damage, events); return false }
      }
      return true
    })
  }

  game.bomb = () => {
    if (game.phase !== 'play' || !game.bombs || game.rocket) return false
    game.bombs--; game.rocket = { x: game.cart.x, y: CART_Y - 40, vy: -260 }
    return true
  }
  function moveRocket(dt, events) {
    if (!game.rocket) return
    game.rocket.vy -= 900 * dt; game.rocket.y += game.rocket.vy * dt
    game.rocket.x += (width / 2 - game.rocket.x) * Math.min(1, dt * 1.6)
    if (game.rocket.y > 250) return
    const { x, y } = game.rocket
    game.rocket = null; game.fires = []
    events.push({ type: 'boom', x, y })
    const damage = 5 + stage * 3
    for (const snake of game.snakes) {
      if (snake.state === 'gone') continue
      if (snake.state === 'rage') hurtHead(snake, damage, events)
      else for (const segment of [...snake.segments]) if (segment.y > 0 && segment.x > -20 && segment.x < width + 20 && snake.segments.includes(segment)) hurtSegment(snake, segment, damage, events)
    }
  }

  /** 화면을 돌리면 하던 판을 새 폭에 맞춰 펼친다. */
  game.reshape = (next) => {
    const k = next / width, stretch = lapOf(next) / lapOf(width)
    width = next; game.width = next
    for (const thing of [game.cart, ...game.arrows, ...game.fires, ...game.items, ...(game.rocket ? [game.rocket] : []), ...game.snakes]) thing.x *= k
    for (const snake of game.snakes) if (snake.distance > 0) snake.distance *= stretch
  }

  /** input: { direction, target } */
  game.step = (dt, input = { direction: 0, target: null }) => {
    if (game.phase === 'lost') return []
    const events = [], { cart } = game, before = cart.x
    game.time += dt
    if (input.target !== null && input.target !== undefined) cart.x += clamp(input.target - cart.x, -Math.max(900, width * 1.4) * dt, Math.max(900, width * 1.4) * dt)
    else cart.x += input.direction * Math.max(400, width * 0.55) * dt
    cart.x = clamp(cart.x, 30, width - 30)
    cart.vx += ((cart.x - before) / dt - cart.vx) * Math.min(1, dt * 16)
    if (game.phase === 'play') { shoot(events); for (const snake of game.snakes) moveSnake(snake, dt, events) }
    moveArrows(dt, events); moveRocket(dt, events)
    game.fires = game.fires.filter((fire) => {
      fire.x += fire.vx * dt; fire.y += fire.vy * dt
      if (Math.abs(fire.x - cart.x) < 27 && Math.abs(fire.y - CART_Y) < 25) { hurtCart(events); return false }
      return fire.y < H + 20 && fire.x > -20 && fire.x < width + 20
    })
    game.items = game.items.filter((item) => {
      item.y = Math.min(CART_Y + 6, item.y + 115 * dt)
      item.age = (item.age ?? 0) + (item.y >= CART_Y + 6 ? dt : 0)
      if (Math.hypot(item.x - cart.x, item.y - CART_Y) < 42) {
        if (item.kind === 'power') game.power = Math.min(MAX_POWER, game.power + 1)
        if (item.kind === 'spread') game.spread = Math.min(4, game.spread + 1)
        if (item.kind === 'bomb') game.bombs = Math.min(5, game.bombs + 1)
        if (item.kind === 'shield') game.shield = true
        if (item.kind === 'heart') game.lives = Math.min(LIVES, game.lives + 1)
        events.push({ type: 'item', kind: item.kind, x: item.x, y: item.y })
        return false
      }
      return item.age < 4.5
    })
    return events
  }
  return game
}
