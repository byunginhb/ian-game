/**
 * 별빛 구조대 규칙. 밤하늘은 커다란 천이다. 떨어진 별을 주워 꼬리에 달고,
 * 빈 별자리 곁을 지나면 다시 꿰매진다. 누르는 동안에는 실이 단추에 걸려 빙글 돈다.
 */
import { localize } from './locale.js'
import { seeded } from './arcadeStage.js'

export const SPOOLS = 3
export const REACH = 235 // 실이 닿는 거리
export const PICK = 42
export const SEW = 60
export const EDGE = 24
const AREA = 430000, PULL = 120, CORE = 21, TAU = Math.PI * 2

/** 폭·높이는 화면 비율을 따르되 넓이는 늘 같다. 어떤 기기에서도 난이도가 비슷하다. */
export function fieldFor(width, height) {
  const aspect = Math.max(0.48, Math.min(2.3, width / height)), W = Math.sqrt(AREA * aspect)
  return { W, H: AREA / W }
}

/** stars·lines는 별자리, figure는 완성했을 때 나타나는 펠트 그림의 윤곽. 좌표는 0~100. */
export const SKIES = [
  { id: 'cassiopeia', name: localize('카시오페이아자리', 'Cassiopeia'), figureName: localize('왕비의 왕관', 'The queen’s crown'), fact: localize('더블유(W) 모양이라 북쪽 하늘에서 찾기 쉬워요.', 'It is shaped like a W, so it is easy to spot in the north.'),
    stars: [[5, 30], [28, 75], [50, 42], [74, 85], [96, 32]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]], color: '#e6a72e', sharp: true, figure: [[-6, 14], [26, 54], [50, 10], [76, 56], [106, 14], [98, 108], [2, 108]] },
  { id: 'delphinus', name: localize('돌고래자리', 'Delphinus'), figureName: localize('뛰어오르는 돌고래', 'A leaping dolphin'), fact: localize('작지만 귀여운 여름 별자리예요. 다이아몬드 모양을 찾아보세요.', 'A small summer constellation. Look for the little diamond.'),
    stars: [[14, 42], [38, 20], [56, 40], [34, 56], [84, 92]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4]], color: '#4f9fb8', eye: [8, 38], figure: [[-10, 52], [0, 34], [16, 18], [38, 6], [52, -12], [60, 8], [78, 32], [90, 60], [94, 80], [114, 84], [102, 98], [97, 118], [84, 102], [70, 80], [52, 72], [38, 90], [35, 70], [12, 62]] },
  { id: 'cygnus', name: localize('백조자리', 'Cygnus'), figureName: localize('날개 편 백조', 'A flying swan'), fact: localize('은하수 위를 날아가는 백조예요. 십자가처럼 생겼어요.', 'A swan flying along the Milky Way. It looks like a cross.'),
    stars: [[50, 0], [50, 32], [50, 66], [50, 104], [4, 20], [96, 20]], lines: [[0, 1], [1, 2], [2, 3], [4, 1], [1, 5]], color: '#dfe6ea', eye: [50, 100], figure: [[50, -16], [62, 0], [59, 18], [80, 4], [114, 8], [102, 28], [78, 40], [60, 48], [57, 74], [60, 94], [55, 108], [50, 124], [45, 108], [40, 94], [43, 74], [40, 48], [22, 40], [-2, 28], [-14, 8], [20, 4], [41, 18], [38, 0]] },
  { id: 'lyra', name: localize('거문고자리', 'Lyra'), figureName: localize('작은 하프', 'A little harp'), fact: localize('가장 밝은 별은 직녀성이에요. 칠월 칠석 이야기의 그 직녀지요.', 'Its brightest star is Vega, the weaver in an old Korean love story.'),
    stars: [[72, 2], [58, 34], [34, 40], [24, 88], [48, 82]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]], color: '#c96f4a', figure: [[-2, -8], [12, -14], [22, 4], [22, 24], [40, 30], [58, 22], [62, -6], [74, -16], [90, -8], [88, 28], [76, 66], [66, 96], [38, 110], [12, 98], [2, 64], [-4, 28]] },
  { id: 'bigdipper', name: localize('북두칠성', 'The Big Dipper'), figureName: localize('커다란 국자', 'A giant ladle'), fact: localize('국자 끝 두 별을 이어 다섯 배쯤 가면 북극성이 있어요.', 'Follow the two stars at the end of the cup to find the North Star.'),
    stars: [[0, 8], [22, 0], [40, 14], [58, 24], [62, 62], [98, 64], [104, 24]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], color: '#8b6bb1', figure: [[-14, 2], [0, -6], [24, -15], [46, 0], [62, 11], [84, 16], [118, 8], [116, 44], [110, 76], [84, 88], [58, 80], [46, 60], [43, 36], [32, 28], [18, 14], [0, 21], [-13, 16]] },
  { id: 'lepus', name: localize('토끼자리', 'Lepus'), figureName: localize('귀 쫑긋 토끼', 'A bunny'), fact: localize('겨울밤 오리온의 발밑에 웅크리고 숨어 있어요.', 'It hides at Orion’s feet on winter nights.'),
    stars: [[29, -20], [49, -22], [40, 20], [64, 44], [94, 58], [86, 88], [48, 84]], lines: [[0, 2], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], color: '#e3a0a4', eye: [31, 16], figure: [[22, -42], [33, -40], [39, -6], [42, -42], [54, -42], [56, -4], [62, 14], [60, 28], [80, 32], [102, 46], [114, 54], [108, 68], [102, 76], [104, 98], [84, 104], [38, 104], [32, 94], [44, 84], [38, 60], [40, 44], [24, 40], [16, 24], [22, 4], [28, -6]] },
  { id: 'canismajor', name: localize('큰개자리', 'Canis Major'), figureName: localize('사냥개', 'The big dog'), fact: localize('가슴에 있는 시리우스는 밤하늘에서 가장 밝은 별이에요.', 'Sirius, on its chest, is the brightest star in the night sky.'),
    stars: [[24, 30], [4, 10], [52, 40], [82, 52], [108, 28], [18, 86], [88, 98]], lines: [[1, 0], [0, 2], [2, 3], [3, 4], [0, 5], [3, 6]], color: '#a8713f', eye: [7, 4], figure: [[-20, 14], [-12, 0], [0, -6], [4, -22], [16, -8], [30, 0], [36, 16], [58, 24], [82, 34], [100, 18], [116, 10], [116, 30], [98, 52], [97, 74], [102, 108], [80, 110], [74, 78], [60, 64], [42, 60], [34, 74], [30, 98], [6, 96], [12, 64], [8, 36], [-2, 28], [-18, 24]] },
  { id: 'leo', name: localize('사자자리', 'Leo'), figureName: localize('봄의 사자', 'The spring lion'), fact: localize('봄 하늘의 왕이에요. 물음표를 뒤집은 모양이 갈기랍니다.', 'The king of the spring sky. Its mane is a backwards question mark.'),
    stars: [[4, 32], [14, 8], [32, 8], [38, 34], [30, 60], [82, 50], [110, 64], [86, 80]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [5, 6], [6, 7], [7, 4]], color: '#dd8f2f', eye: [6, 20], figure: [[-14, 28], [-10, 4], [6, -12], [28, -14], [50, 0], [56, 22], [82, 32], [108, 42], [124, 22], [134, 28], [120, 54], [118, 74], [106, 88], [108, 112], [90, 112], [86, 94], [60, 84], [48, 88], [48, 112], [30, 112], [26, 86], [12, 72], [-4, 56], [-12, 44]] },
  { id: 'orion', name: localize('오리온자리', 'Orion'), figureName: localize('사냥꾼 오리온', 'Orion the hunter'), fact: localize('나란히 있는 별 셋이 오리온의 허리띠예요. 우리 옛 별자리로는 삼수라고 해요.', 'Look for the three stars in a row. They are the hunter’s belt.'),
    stars: [[24, 20], [72, 24], [48, 0], [40, 56], [50, 53], [60, 50], [26, 98], [78, 94]], lines: [[2, 0], [2, 1], [0, 3], [3, 4], [4, 5], [5, 1], [3, 6], [5, 7]], color: '#b84c3e', eye: [44, -4], figure: [[36, -18], [60, -18], [65, 2], [62, 12], [82, 13], [95, -2], [88, -30], [106, -33], [113, 4], [94, 34], [74, 44], [74, 62], [84, 84], [96, 108], [66, 110], [52, 76], [46, 78], [36, 112], [8, 110], [20, 82], [28, 58], [26, 42], [10, 52], [-6, 68], [-16, 56], [2, 34], [14, 14], [34, 11], [31, 0]] },
  { id: 'scorpius', name: localize('전갈자리', 'Scorpius'), figureName: localize('꼬리 든 전갈', 'The scorpion'), fact: localize('빨간 별 안타레스는 전갈의 심장이에요. 여름밤 남쪽에 보여요.', 'The red star Antares is its heart. Look south on summer nights.'),
    stars: [[2, 26], [12, -8], [22, 14], [36, 28], [44, 46], [50, 68], [64, 88], [88, 88], [102, 70], [92, 54]], lines: [[0, 2], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]], color: '#c23f56', tube: true },
]

/** 임무마다 단추·구멍·나방 수. 뒤로 갈수록 바쁘다. */
const planOf = (mission) => ({ buttons: 5 + (mission % 3 === 2 ? 1 : 0), holes: [0, 0, 1, 1, 1, 2, 2, 2, 3, 3][mission], moths: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4][mission], speed: 188 + mission * 6 })
export const parOf = (mission) => 16 + SKIES[mission].stars.length * 5
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

/** 별자리를 모양 그대로 줄여 천 가운데에 놓는다. */
export function placeSky(mission, W, H) {
  const { stars, figure = stars } = SKIES[mission]
  const all = [...figure, ...stars], xs = all.map(([x]) => x), ys = all.map(([, y]) => y)
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
  const k = Math.min((W * 0.72) / w, (H * 0.66) / h)
  return { k, ox: (W - w * k) / 2 - x0 * k, oy: (H - h * k) / 2 - y0 * k }
}

export function createRescue(mission, { W = 464, H = 927, seed = mission * 13 + 5 } = {}) {
  const random = seeded(seed), plan = planOf(mission)
  let sky = placeSky(mission, W, H)
  const taken = []
  /** 서로 멀찍이 떨어진 자리를 고른다. */
  const scatter = (margin, weight = () => 0) => {
    let best = null, most = -Infinity
    for (let i = 0; i < 60; i++) {
      const x = margin + random() * (W - margin * 2), y = margin + random() * (H - margin * 2)
      const room = Math.min(...taken.map((spot) => Math.hypot(spot.x - x, spot.y - y) - spot.r), 400) + weight(x, y)
      if (room > most) { most = room; best = { x, y } }
    }
    return best
  }
  const claim = (spot, r) => { taken.push({ ...spot, r }); return spot }
  const slots = SKIES[mission].stars.map(([x, y], i) => ({ id: i, ...claim({ x: sky.ox + x * sky.k, y: sky.oy + y * sky.k }, 34), star: null, at: 0 }))
  const home = claim({ x: W * 0.5, y: H - Math.min(120, H * 0.2) }, 60)
  const buttons = [home, ...Array.from({ length: plan.buttons - 1 }, () => claim(scatter(78), 66))].map((spot, i) => ({ id: `b${i}`, ...spot, look: i % 5 }))
  const holes = Array.from({ length: plan.holes }, (_, i) => ({ id: `h${i}`, ...claim(scatter(70, (x, y) => -Math.max(0, 230 - Math.hypot(x - home.x, y - home.y))), 70) }))
  const stars = slots.map((_, i) => { const spot = claim(scatter(46), 30); return { id: i, ...spot, look: i % 4, state: 'lost', drift: random() * TAU } })
  const moths = Array.from({ length: plan.moths }, (_, i) => { const spot = scatter(90, (x, y) => -Math.max(0, 260 - Math.hypot(x - home.x, y - home.y))); return { id: i, cx: spot.x, cy: spot.y, ax: 60 + random() * 70, ay: 50 + random() * 60, t: random() * TAU, rate: 0.55 + random() * 0.35, x: spot.x, y: spot.y } })

  const game = {
    mission, W, H, sky, slots, buttons, holes, stars, moths, time: 0, phase: 'parked', spools: SPOOLS, hurts: 0, sewn: 0, score: 0,
    ship: { x: home.x + 74, y: home.y, vx: 0, vy: -1, safeUntil: 0 }, rope: { anchor: buttons[0], r: 74, angle: 0, sign: -1 }, trail: [], tail: [], hookAt: 0,
  }
  const { ship } = game

  /** 실을 걸 수 있는 가장 좋은 단추. 앞쪽에 있는 것을 조금 더 좋아한다. 꿰맨 별에도 걸린다. */
  game.target = () => {
    let best = null, least = Infinity
    const speed = Math.hypot(ship.vx, ship.vy) || 1
    for (const anchor of [...buttons, ...slots.filter((slot) => slot.star)]) {
      const dx = anchor.x - ship.x, dy = anchor.y - ship.y, gap = Math.hypot(dx, dy)
      if (gap > REACH || gap < 1) continue
      const cost = gap - (45 * (dx * ship.vx + dy * ship.vy)) / (gap * speed)
      if (cost < least) { least = cost; best = anchor }
    }
    return best
  }
  function hook(events) {
    const anchor = game.target()
    if (!anchor) return
    const dx = ship.x - anchor.x, dy = ship.y - anchor.y
    game.rope = { anchor, r: clamp(Math.hypot(dx, dy), 48, REACH), angle: Math.atan2(dy, dx), sign: dx * ship.vy - dy * ship.vx >= 0 ? 1 : -1 }
    events.push({ type: 'hook', x: anchor.x, y: anchor.y })
  }

  function fly(dt, events) {
    const { rope } = game
    if (rope) {
      const speed = plan.speed * 1.12, turn = (rope.sign * speed * dt) / rope.r
      const x = rope.anchor.x + Math.cos(rope.angle + turn) * rope.r, y = rope.anchor.y + Math.sin(rope.angle + turn) * rope.r
      if (x < EDGE || x > W - EDGE || y < EDGE || y > H - EDGE) { if (rope.stuck) { game.rope = null; game.hookAt = game.time + 0.3; return } // 구석에 끼면 실을 놓는다.
        rope.sign *= -1; rope.stuck = true; events.push({ type: 'bump' }); return }
      rope.stuck = false
      rope.angle += turn
      // 갑자기 순간 이동하지 않도록 실이 당겨지는 만큼만 따라붙는다.
      ship.x += (x - ship.x) * Math.min(1, dt * 26); ship.y += (y - ship.y) * Math.min(1, dt * 26)
      ship.vx = -Math.sin(rope.angle) * rope.sign * speed; ship.vy = Math.cos(rope.angle) * rope.sign * speed
      return
    }
    for (const hole of holes) {
      const dx = hole.x - ship.x, dy = hole.y - ship.y, gap = Math.hypot(dx, dy) || 1
      if (gap < PULL && game.time > ship.safeUntil) { const force = 430 * (1 - gap / PULL); ship.vx += (dx / gap) * force * dt; ship.vy += (dy / gap) * force * dt }
    }
    const speed = Math.hypot(ship.vx, ship.vy) || 1, ease = 1 + (plan.speed / speed - 1) * Math.min(1, dt * 4)
    ship.vx *= ease; ship.vy *= ease
    ship.x += ship.vx * dt; ship.y += ship.vy * dt
    for (const [axis, size] of [['x', W], ['y', H]]) {
      const v = axis === 'x' ? 'vx' : 'vy'
      if (ship[axis] < EDGE) { ship[axis] = EDGE; ship[v] = Math.abs(ship[v]); events.push({ type: 'bump' }) }
      if (ship[axis] > size - EDGE) { ship[axis] = size - EDGE; ship[v] = -Math.abs(ship[v]); events.push({ type: 'bump' }) }
    }
  }

  function hurt(from, events) {
    if (game.time < ship.safeUntil) return
    game.spools--; game.hurts++; ship.safeUntil = game.time + 2.2; game.rope = null
    const dx = ship.x - from.x, dy = ship.y - from.y, gap = Math.hypot(dx, dy) || 1
    ship.vx = (dx / gap) * plan.speed * 1.5 || plan.speed; ship.vy = (dy / gap) * plan.speed * 1.5
    // 놀란 별 둘까지 꼬리에서 떨어진다. 잃어버리지는 않는다.
    for (const star of game.tail.splice(-2)) Object.assign(star, { state: 'lost', x: clamp(star.x + (random() - 0.5) * 110, 46, W - 46), y: clamp(star.y + (random() - 0.5) * 110, 46, H - 46), freeAt: game.time + 0.8 })
    events.push({ type: 'hurt', x: ship.x, y: ship.y })
    if (game.spools <= 0) { game.phase = 'failed'; events.push({ type: 'failed' }) }
  }

  function carry(dt, events) {
    for (const star of stars) {
      if (star.state === 'lost') {
        star.drift += dt
        const dx = ship.x - star.x, dy = ship.y - star.y, gap = Math.hypot(dx, dy) || 1
        if (star.freeAt > game.time) continue
        if (gap < PICK) { star.state = 'tail'; game.tail.push(star); events.push({ type: 'pick', x: star.x, y: star.y, count: game.tail.length }) } else if (gap < 92) { star.x += (dx / gap) * 85 * dt; star.y += (dy / gap) * 85 * dt }
      }
    }
    game.trail.unshift({ x: ship.x, y: ship.y }); if (game.trail.length > 420) game.trail.length = 420
    game.tail.forEach((star, i) => {
      // 지나온 자취를 따라 30칸 간격으로 줄줄이 매달린다.
      let left = 30 * (i + 1), spot = game.trail.at(-1)
      for (let n = 1; n < game.trail.length; n++) { left -= Math.hypot(game.trail[n].x - game.trail[n - 1].x, game.trail[n].y - game.trail[n - 1].y); if (left <= 0) { spot = game.trail[n]; break } }
      star.x += (spot.x - star.x) * Math.min(1, dt * 16); star.y += (spot.y - star.y) * Math.min(1, dt * 16)
    })
    if (!game.tail.length) return
    const slot = slots.find((other) => !other.star && Math.hypot(other.x - ship.x, other.y - ship.y) < SEW)
    if (!slot) return
    const star = game.tail.shift()
    Object.assign(star, { state: 'sewn', fromX: star.x, fromY: star.y })
    slot.star = star; slot.at = game.time; game.sewn++
    events.push({ type: 'sew', x: slot.x, y: slot.y, count: game.sewn, slot: slot.id })
    if (game.sewn === slots.length) {
      game.phase = 'complete'; game.rope = null
      const seconds = Math.ceil(game.time), swift = seconds <= parOf(mission)
      game.medals = 1 + Number(game.hurts === 0) + Number(swift)
      events.push({ type: 'complete', medals: game.medals, clean: game.hurts === 0, swift, seconds })
    }
  }

  /** 화면을 돌리면 별자리는 모양 그대로 다시 놓고, 나머지는 새 비율로 옮긴다. */
  game.reshape = (next) => {
    const kx = next.W / W, ky = next.H / H
    W = next.W; H = next.H; sky = placeSky(mission, W, H)
    Object.assign(game, { W, H, sky, trail: [] })
    for (const thing of [ship, ...buttons, ...holes, ...stars]) { thing.x = clamp(thing.x * kx, 46, W - 46); thing.y = clamp(thing.y * ky, 46, H - 46) }
    for (const moth of moths) { moth.cx *= kx; moth.cy *= ky }
    slots.forEach((slot, i) => { const [x, y] = SKIES[mission].stars[i]; slot.x = sky.ox + x * sky.k; slot.y = sky.oy + y * sky.k })
    // 옮기다가 별자리나 단추를 덮은 구멍은 메운다.
    holes.splice(0, holes.length, ...holes.filter((hole) => [...slots, ...buttons].every((spot) => Math.hypot(spot.x - hole.x, spot.y - hole.y) > 62)))
    game.rope = game.phase === 'parked' ? { anchor: buttons[0], r: 74, angle: 0, sign: -1 } : null
  }

  /** hold: 누르고 있는가 */
  game.step = (dt, hold) => {
    if (game.phase === 'failed') return []
    const events = []
    if (game.phase === 'parked') { if (hold) game.phase = 'fly' } else game.time += dt
    if (game.phase === 'fly') { if (hold && !game.rope && game.time >= game.hookAt) hook(events); if (!hold && game.rope) { game.rope = null; events.push({ type: 'release' }) } }
    fly(dt, events)
    for (const moth of moths) { moth.t += dt * moth.rate; moth.x = clamp(moth.cx + Math.sin(moth.t) * moth.ax, 30, W - 30); moth.y = clamp(moth.cy + Math.sin(moth.t * 1.7) * moth.ay, 30, H - 30) }
    if (game.phase !== 'fly') return events
    for (const hole of holes) if (Math.hypot(hole.x - ship.x, hole.y - ship.y) < CORE) hurt(hole, events)
    for (const moth of moths) if (Math.hypot(moth.x - ship.x, moth.y - ship.y) < 30) hurt(moth, events)
    if (game.phase === 'fly') carry(dt, events)
    return events
  }
  return game
}
