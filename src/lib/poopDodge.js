/** 똥 피하기 규칙. 폭은 화면에 따라 달라지고 높이는 늘 560이다. */
export const H = 560
export const GROUND = 506 // 발이 닿는 높이
export const WIRE = 96 // 새들이 앉는 전깃줄
export const LIVES = 3
export const UMBRELLA_TIME = 6
export const PLAYER = { w: 17, top: GROUND - 62 }
export const widthFor = (width, height) => Math.max(360, Math.min(1240, (width / height) * H))

/** warn: 싸기 전에 몸을 떠는 시간, r: 똥 크기, speed: 떨어지는 속도, from: 처음 나타나는 때(초) */
export const BIRDS = {
  sparrow: { from: 0, warn: 0.45, r: 9, speed: 230, points: 1 },
  pigeon: { from: 7, warn: 0.6, r: 14, speed: 205, points: 1 },
  goat: { from: 20, warn: 0.7, r: 7, speed: 215, points: 1 }, // 콩알 같은 똥을 우수수
  cow: { from: 36, warn: 0.9, r: 23, speed: 190, points: 2 },
  elephant: { from: 56, warn: 1.5, r: 46, speed: 250, points: 5 },
}
export const levelAt = (time) => Math.min(1, time / 110)
/** 동물이 똥을 싸는 평균 간격. 화면이 넓으면 그만큼 자주 떨어져야 난이도가 같다. */
export const gapAt = (time, width) => ((0.95 - 0.55 * levelAt(time)) * 400) / width

const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

export function createPoopDodge({ width = 400, random = Math.random } = {}) {
  let nextId = 1, gapLeft = 1.4, itemLeft = 7
  const introduced = new Set(['sparrow'])
  const game = {
    width, time: 0, score: 0, dodged: 0, close: 0, lives: LIVES, over: false, killer: null,
    player: { x: width / 2, vx: 0, facing: 1, safeUntil: 0, umbrellaUntil: 0, slowUntil: 0, stride: 0 },
    birds: [], poops: [], items: [], puddles: [],
  }
  const perch = () => {
    // 이미 앉은 새와 겹치지 않는 자리를 고른다.
    let best = 0, room = -1
    for (let i = 0; i < 8; i++) {
      const x = 26 + random() * (width - 52), gap = Math.min(width, ...game.birds.filter((bird) => bird.kind === 'sparrow' || bird.kind === 'pigeon').map((bird) => Math.abs(bird.home - x)))
      if (gap > room) { room = gap; best = x }
    }
    return best
  }
  const addBird = (kind, aim) => {
    const wired = kind === 'sparrow' || kind === 'pigeon'
    const side = random() < 0.5 ? -1 : 1
    let home = aim === undefined ? perch() : clamp(aim, 30, width - 30)
    if (wired && game.birds.some((bird) => bird.seat === WIRE && Math.abs(bird.home - home) < 36)) home = perch()
    const y = wired ? WIRE : { goat: 150, cow: 168, elephant: 176 }[kind]
    const bird = { id: nextId++, kind, home, x: home + side * (wired ? 120 : width * 0.75 + 80), y: wired ? -50 : y, seat: y, side, state: 'arrive', until: 0, shots: kind === 'goat' ? 2 : kind === 'cow' ? 2 : 1 }
    game.birds = [...game.birds, bird]
    return bird
  }

  function release(bird, events) {
    const { r, speed } = BIRDS[bird.kind]
    const boost = 1 + levelAt(game.time) * 0.45
    const make = (dx, delay = 0, size = r) => ({ id: nextId++, kind: bird.kind, x: clamp(bird.x + dx, size, width - size), y: bird.seat + 14 - delay, r: size, v: speed * boost, spin: random() * 6, passed: false, bounced: 0 })
    const fresh = bird.kind === 'goat' ? [-44, -22, 0, 22, 44].map((dx) => make(dx + (random() - 0.5) * 14, random() * 46)) : [make(0)]
    game.poops = [...game.poops, ...fresh]
    events.push({ type: 'drop', kind: bird.kind })
  }

  function moveBirds(dt, events) {
    for (const bird of game.birds) {
      if (bird.state === 'arrive') {
        bird.x += (bird.home - bird.x) * Math.min(1, dt * 3.4); bird.y += (bird.seat - bird.y) * Math.min(1, dt * 4)
        if (Math.abs(bird.home - bird.x) < 3) Object.assign(bird, { state: 'rest', until: game.time + 0.3 + random() * 0.6 })
      } else if (bird.state === 'rest' && game.time >= bird.until) {
        Object.assign(bird, { state: 'strain', until: game.time + BIRDS[bird.kind].warn })
        if (bird.kind === 'elephant') events.push({ type: 'warn' })
      } else if (bird.state === 'strain' && game.time >= bird.until) {
        release(bird, events); bird.shots--
        const again = bird.shots > 0
        if (again) bird.home = clamp(game.player.x + (random() - 0.5) * 120, 40, width - 40)
        Object.assign(bird, { state: again ? 'arrive' : 'leave', until: 0 })
      } else if (bird.state === 'leave') {
        bird.y -= 150 * dt; bird.x += bird.side * 210 * dt
      }
    }
    game.birds = game.birds.filter((bird) => bird.y > -140 && bird.x > -width - 200 && bird.x < width * 2 + 200)
  }

  function spawn(dt, events) {
    for (const [kind, { from }] of Object.entries(BIRDS)) {
      if (game.time >= from && !introduced.has(kind)) { introduced.add(kind); addBird(kind, game.player.x); events.push({ type: 'arrive', kind }) }
    }
    gapLeft -= dt
    if (gapLeft <= 0) {
      gapLeft = gapAt(game.time, width) * (0.7 + random() * 0.6)
      const kinds = [...introduced], roll = random()
      const heavy = kinds.filter((kind) => !['sparrow', 'pigeon'].includes(kind) && !game.birds.some((bird) => bird.kind === kind))
      const kind = heavy.length && roll < 0.2 ? heavy[Math.floor(random() * heavy.length)] : introduced.has('pigeon') && roll < 0.58 ? 'pigeon' : 'sparrow'
      // 가만히 서 있으면 안전한 자리가 생기지 않도록 셋 중 하나는 아이 머리 위를 노린다.
      addBird(kind, random() < 0.36 ? game.player.x + (random() - 0.5) * 50 : undefined)
    }
    itemLeft -= dt
    if (itemLeft <= 0) {
      itemLeft = 8 + random() * 4
      const kind = random() < 0.42 ? 'umbrella' : game.lives < LIVES && random() < 0.4 ? 'shirt' : 'tissue'
      game.items = [...game.items, { id: nextId++, kind, x: 30 + random() * (width - 60), y: -20, landedAt: null }]
    }
  }

  function movePlayer(dt, input) {
    const { player } = game, slow = game.time < player.slowUntil ? 0.55 : 1
    const top = 370 * slow
    let wish = input.direction * top
    if (input.target !== null && input.target !== undefined) wish = clamp((input.target - player.x) * 14, -top * 1.15, top * 1.15)
    player.vx += (wish - player.vx) * Math.min(1, dt * 20)
    player.x = clamp(player.x + player.vx * dt, PLAYER.w, width - PLAYER.w)
    if (Math.abs(player.vx) > 25) { player.facing = Math.sign(player.vx); player.stride += Math.abs(player.vx) * dt }
  }

  function movePoops(dt, events) {
    const { player } = game, covered = game.time < player.umbrellaUntil, safe = game.time < player.safeUntil
    const splat = (poop) => {
      events.push({ type: 'splat', x: poop.x, r: poop.r, kind: poop.kind })
      if (poop.r > 12) game.puddles = [...game.puddles, { id: poop.id, x: poop.x, r: poop.r, until: game.time + 3.2 }].slice(-14)
    }
    game.poops = game.poops.filter((poop) => {
      if (poop.bounced) { // 우산에 튕긴 똥은 포물선을 그리며 날아간다.
        poop.v += 900 * dt; poop.y += poop.v * dt; poop.x += poop.bounced * dt
        return poop.y < H + 60
      }
      poop.y += poop.v * dt
      const dx = Math.abs(poop.x - player.x)
      if (covered && dx < 40 + poop.r * 0.6 && poop.y + poop.r > PLAYER.top - 34 && poop.y < PLAYER.top + 10) {
        poop.bounced = (poop.x >= player.x ? 1 : -1) * (150 + random() * 130); poop.v = -260
        game.score += 2; events.push({ type: 'bounce', x: poop.x, y: poop.y })
        return true
      }
      if (!safe && !covered && poop.y + poop.r * 0.75 > PLAYER.top && poop.y < GROUND && dx < PLAYER.w * 0.7 + poop.r * 0.78) {
        game.lives--
        player.safeUntil = game.time + 1.8
        splat(poop)
        if (game.lives <= 0) { game.over = true; game.killer = poop.kind }
        events.push({ type: 'hit', kind: poop.kind, over: game.over })
        return false
      }
      if (poop.y + poop.r < GROUND) return true
      if (!poop.passed && !safe && dx < PLAYER.w + poop.r + 13) { game.close++; game.score += 2; events.push({ type: 'close', x: player.x }) }
      game.dodged++; game.score += BIRDS[poop.kind].points
      splat(poop)
      return false
    })
  }

  function moveItems(dt, events) {
    const { player } = game
    game.items = game.items.filter((item) => {
      if (item.landedAt === null) { item.y += 105 * dt; if (item.y >= GROUND - 14) { item.y = GROUND - 14; item.landedAt = game.time } }
      if (Math.abs(item.x - player.x) < 32 && item.y > PLAYER.top - 12) {
        if (item.kind === 'umbrella') player.umbrellaUntil = game.time + UMBRELLA_TIME
        else if (item.kind === 'shirt') game.lives = Math.min(LIVES, game.lives + 1)
        else game.score += 10
        events.push({ type: 'pick', kind: item.kind, x: item.x, y: item.y })
        return false
      }
      return item.landedAt === null || game.time - item.landedAt < 4
    })
    game.puddles = game.puddles.filter((puddle) => puddle.until > game.time)
    if (game.puddles.some((puddle) => Math.abs(puddle.x - player.x) < puddle.r + 6)) player.slowUntil = game.time + 0.12
  }

  /** input: { direction: -1|0|1, target: 손가락 위치 또는 null } */
  game.step = (dt, input = { direction: 0, target: null }) => {
    if (game.over) return []
    const events = []
    game.time += dt
    movePlayer(dt, input)
    spawn(dt, events)
    moveBirds(dt, events)
    movePoops(dt, events)
    if (!game.over) moveItems(dt, events)
    return events
  }
  /** 화면을 돌리면 하던 판을 새 폭에 맞춰 펼친다. */
  game.reshape = (next) => {
    const k = next / width
    width = next; game.width = next
    game.player.x *= k
    for (const list of [game.birds, game.poops, game.items, game.puddles]) for (const thing of list) { thing.x *= k; if (thing.home) thing.home *= k }
  }
  for (const spot of [0.22, 0.55, 0.8]) addBird('sparrow', width * spot)
  return game
}
