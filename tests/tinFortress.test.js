import test from 'node:test'
import assert from 'node:assert/strict'
import { blastDamage, carve, createMatch, FIELDS, FLOOR, FUEL, heightAt, makeGround, TANK, trace, WEAPONS } from '../src/lib/tin.js'
import { createRival, RIVALS, solve } from '../src/lib/tinRival.js'
import { parseTin, recordWin } from '../src/lib/tinSave.js'
import { seeded } from '../src/lib/arcadeStage.js'

const DT = 1 / 120
const run = (match, seconds, each) => { const events = []; for (let t = 0; t < seconds; t += DT) { each?.(); events.push(...match.step(DT)) } return events }
const shoot = (match, { angle, power, weapon = 'ball' }) => {
  match.pick(weapon); match.aim(angle); assert.equal(match.windUp(), true)
  const events = []
  while (match.power < power) events.push(...match.step(DT))
  match.release()
  for (let i = 0; i < 2400 && ['flight', 'settle'].includes(match.phase); i++) events.push(...match.step(DT))
  return events
}
const types = (events) => events.map((event) => event.type)

test('every battlefield is playable: level parking, hills in view, reachable target', () => {
  for (const field of FIELDS) for (const width of [440, 700, 860]) for (let seed = 1; seed < 12; seed++) {
    const ground = makeGround(width, field, seeded(seed))
    assert.equal(ground.length, width + 1)
    assert.ok(ground.every((y) => y >= 236 && y <= 404))
    assert.ok(Math.abs(ground[TANK.edge - 30] - ground[TANK.edge + 30]) < 1)
    const match = createMatch({ width, field, seed })
    for (const turn of [0, 1]) assert.ok(solve(match, turn).cost < 16, `${field} ${width} ${seed}`)
  }
})

test('winding builds power, a light touch does not fire, letting go fires exactly once', () => {
  const match = createMatch({ seed: 3 })
  match.windUp(); run(match, 0.1); assert.equal(match.release(), false); assert.equal(match.phase, 'aim')
  match.windUp(); const clicks = run(match, 1).filter((event) => event.type === 'click')
  assert.ok(match.power > 40 && match.power < 52); assert.ok(clicks.length >= 8)
  assert.equal(match.release(), true); assert.equal(match.release(), false)
  assert.equal(match.shells.length, 1)
  assert.deepEqual(types(match.step(DT)), ['fire'])
})

test('winding works while the toys are still dropping onto the stage', () => {
  const match = createMatch({ seed: 3 })
  for (const tank of match.tanks) tank.y -= 160
  match.step(DT); assert.equal(match.windUp(), true)
  run(match, 1); assert.equal(match.release(), true); assert.equal(match.shells.length, 1)
})

test('winding stops at full and can be cancelled without spending anything', () => {
  const match = createMatch({ seed: 3 })
  match.pick('jack'); match.windUp(); run(match, 5)
  assert.equal(match.power, 100)
  match.cancel()
  assert.equal(match.phase, 'aim'); assert.equal(match.tanks[0].ammo.jack, 1); assert.equal(match.shells.length, 0)
})

test('the preview line and the real shell land in the same place', () => {
  const match = createMatch({ seed: 5, rival: 'rhino' })
  const shot = { angle: 60, power: 55 }, guess = trace(match, 0, shot, { dt: DT })
  const blast = shoot(match, shot).find((event) => event.type === 'blast')
  assert.ok(Math.abs(blast.x - guess.x) < 8, `${blast.x} ${guess.x}`)
})

test('a hit dents where it landed, digs the ground and passes the turn', () => {
  const match = createMatch({ seed: 9 }), before = match.ground
  const events = shoot(match, solve(match, 0)), hit = events.find((event) => event.type === 'hit')
  assert.equal(hit.turn, 1); assert.ok(hit.damage >= 25); assert.ok(Math.abs(hit.dx) <= TANK.half && hit.dy <= -4 && hit.dy >= -TANK.tall)
  assert.equal(match.tanks[1].hp, 100 - hit.damage)
  assert.ok(match.ground.some((y, x) => y > before[x] + 3))
  assert.equal(match.turn, 1); assert.equal(match.phase, 'aim')
  assert.equal(match.tanks[1].y, heightAt(match.ground, match.tanks[1].x))
})

test('my own shells never hurt me, and nothing digs through the floor', () => {
  const match = createMatch({ seed: 9 })
  shoot(match, { angle: 88, power: 20 })
  assert.equal(match.tanks[0].hp, 100)
  let ground = match.ground
  for (let i = 0; i < 9; i++) ground = carve(ground, 300, FLOOR, 90)
  assert.ok(ground.every((y) => y <= FLOOR - 14))
})

test('special toys: marbles split into five, the rocket bends toward the target, ammo runs out', () => {
  const match = createMatch({ seed: 4 })
  const events = shoot(match, { angle: 62, power: 60, weapon: 'marbles' })
  assert.equal(types(events).filter((type) => type === 'split').length, 1)
  assert.equal(types(events).filter((type) => ['blast', 'lost'].includes(type)).length, 5)
  const plain = trace(match, 0, { angle: 60, power: 45 }), rocket = trace(match, 0, { angle: 60, power: 45, weapon: 'rocket' }), target = match.tanks[1].x
  assert.ok(Math.abs(rocket.x - target) < Math.abs(plain.x - target))
  const own = createMatch({ seed: 4 }); own.tanks[0].ammo.jack = 0
  assert.equal(own.pick('jack'), false); assert.equal(own.tanks[0].weapon, 'ball')
  shoot(own, { angle: 88, power: 30, weapon: 'banana' }); assert.equal(own.tanks[0].ammo.banana, WEAPONS.banana.amount - 1)
  assert.ok(blastDamage('ball', match.tanks[1], match.tanks[1].x, match.tanks[1].y - 30) > blastDamage('ball', match.tanks[1], match.tanks[1].x + 50, match.tanks[1].y))
})

test('driving uses fuel, stops at the edge, and nothing works out of turn', () => {
  const match = createMatch({ seed: 2 })
  match.drive(1); const events = run(match, 4)
  assert.ok(Math.abs(match.tanks[0].x - TANK.edge - FUEL) < 1); assert.deepEqual(types(events), ['empty'])
  match.windUp(); run(match, 0.5); match.release(); match.step(DT)
  const angle = match.tanks[0].angle
  match.aim(10); match.drive(-1); assert.equal(match.pick('jack'), false); assert.equal(match.windUp(), false)
  assert.equal(match.tanks[0].angle, angle); assert.equal(match.tanks[0].drive, 0)
})

test('both players shoot in the same wind and it stays inside the limit', () => {
  const match = createMatch({ seed: 8, rival: 'beetle' }), seen = []
  for (let i = 0; i < 24 && match.phase !== 'over'; i++) { seen.push(match.wind); shoot(match, { angle: 88, power: 20 }) }
  for (let i = 0; i + 1 < seen.length; i += 2) assert.equal(seen[i], seen[i + 1])
  assert.ok(seen.every((wind) => Math.abs(wind) <= 4)); assert.ok(new Set(seen).size > 1)
})

/** 사람 흉내: 처음엔 크게 빗나가고 쏠수록 맞춰 가는 아이. */
function duel(kind, seed, player) {
  const match = createMatch({ rival: kind, seed, width: seed % 2 ? 440 : 860, field: FIELDS[seed % 3] }), rival = createRival(kind, seed), random = seeded(seed + 99)
  let miss = player.miss * (random() < 0.5 ? -1 : 1), power = null, events = []
  for (let i = 0; i < 120 * 900 && match.phase !== 'over'; i++) {
    if (match.turn === 1) rival.act(match, DT)
    else if (match.phase === 'aim') {
      const answer = solve(match, 0)
      power = Math.max(15, Math.min(100, answer.power * (1 + miss + (random() + random() - 1) * player.floor))); miss *= player.learn
      match.aim(answer.angle); match.windUp()
    } else if (match.phase === 'wind' && match.power >= power) match.release()
    events.push(...match.step(DT))
  }
  return { winner: match.winner, shots: match.tanks[0].shots, seconds: match.time, events, match }
}

test('rivals get harder in order and no match drags on', () => {
  const child = { miss: 0.22, learn: 0.75, floor: 0.07 }, rates = {}
  for (const kind of RIVALS) {
    const games = Array.from({ length: 24 }, (_, i) => duel(kind, i + 1, child))
    assert.ok(games.every((game) => game.winner !== null), kind)
    rates[kind] = games.filter((game) => game.winner === 0).length / games.length
    if (process.env.SHOW) console.log(kind, '아이 승률', rates[kind].toFixed(2), '발사', (games.reduce((sum, game) => sum + game.shots, 0) / 24).toFixed(1), '계산 시간(초)', (games.reduce((sum, game) => sum + game.seconds, 0) / 24).toFixed(0), '최대', Math.max(...games.map((game) => game.shots)))
  }
  assert.ok(rates.duck >= 0.7 && rates.duck > rates.beetle && rates.beetle > rates.rhino, JSON.stringify(rates))
  assert.ok(rates.rhino >= 0.1)
})

test('every rival closes in shot by shot and seldom sends one off the screen', () => {
  for (const kind of RIVALS) {
    const early = [0, 0], late = [0, 0]
    let lost = 0, all = 0
    for (let seed = 1; seed <= 40; seed++) {
      const match = createMatch({ rival: kind, seed, width: seed % 2 ? 440 : 700, field: FIELDS[seed % 3] }), rival = createRival(kind, seed)
      let shot = 0, box = early, hit = false
      for (let i = 0; i < 120 * 300 && shot < 11; i++) {
        match.tanks[0].hp = 100
        if (match.turn === 1) rival.act(match, DT); else if (match.phase === 'aim') { match.aim(45); match.windUp() } else if (match.phase === 'wind' && match.power >= 100) match.release()
        for (const event of match.step(DT)) {
          if (event.type === 'fire' && event.turn === 1) { box = ++shot <= 4 ? early : late; box[1]++; all++; hit = false }
          if (event.type === 'hit' && event.turn === 0 && !hit) { hit = true; box[0]++ }
          if (event.type === 'lost' && match.turn === 1) lost++
        }
      }
    }
    assert.ok(late[0] / late[1] > early[0] / early[1] + 0.05, `${kind} ${early} ${late}`)
    assert.ok(lost / all < 0.33, `${kind} 화면 밖 ${lost / all}`)
  }
})

test('the match ends once, with exactly one winner', () => {
  const { events, winner, match } = duel('duck', 3, { miss: 0, learn: 1, floor: 0 })
  assert.equal(winner, 0)
  assert.equal(types(events).filter((type) => type === 'over').length, 1); assert.equal(types(events).filter((type) => type === 'broken').length, 1)
  assert.deepEqual(run(match, 2), [])
})

test('saves survive damage and keep the best win', () => {
  assert.deepEqual(parseTin({ rival: 'x', wins: { duck: -2, beetle: 'a' }, quick: 4 }), { rival: 'duck', wins: { duck: 0, beetle: 0, rhino: 0 }, quick: { duck: 0, beetle: 0, rhino: 0 } })
  assert.deepEqual(parseTin(null).wins.duck, 0)
  let save = parseTin({ rival: 'rhino', wins: { rhino: 2 }, quick: { rhino: 5 } })
  save = { ...save, ...recordWin(save, 'rhino', 7) }; assert.deepEqual([save.wins.rhino, save.quick.rhino], [3, 5])
  save = { ...save, ...recordWin(save, 'rhino', 4) }; assert.equal(save.quick.rhino, 4)
  save = { ...save, ...recordWin(save, 'duck', 6) }; assert.equal(save.quick.duck, 6)
})

/** 브라우저 없이 무대를 돌리는 가짜 캔버스. 없는 그림을 붙이려 하면 진짜처럼 오류를 낸다. */
function fakeBrowser() {
  const context = (canvas) => new Proxy({ canvas }, {
    get(target, key) {
      if (key in target) return target[key]
      if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(200) })
      if (key === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
      if (/Gradient/.test(key)) return () => ({ addColorStop() {} })
      return (image) => { if (key === 'drawImage') { if (!image) throw new TypeError('그림이 없다'); canvas.pasted.push(image) } }
    },
    set(target, key, value) { target[key] = value; return true },
  })
  globalThis.document = { createElement: () => { const canvas = { width: 1, height: 1, pasted: [] }; canvas.getContext = () => canvas.context ??= context(canvas); return canvas } }
  globalThis.window = { matchMedia: () => ({ matches: false }) }
}

test('a match started the moment the menu appears still gets its whole control panel', async () => {
  fakeBrowser()
  const { createTinStage } = await import('../src/lib/tinStage.js')
  for (const [wait, first] of [[0, 'duck'], [1, 'rhino'], [6, 'friend']]) {
    const stage = createTinStage(), screen = document.createElement('canvas'), ctx = screen.getContext('2d')
    let loading = 0
    const frame = () => { stage.step(DT); stage.step(DT); stage.animate(); screen.pasted.length = 0; stage.draw(ctx) }
    stage.layout({ width: 390, height: 723, dpr: 2 }); stage.show('duck'); stage.watchProgress((value) => { loading = value })
    for (let i = 0; i < 9000 && loading !== null; i++) frame()
    assert.equal(loading, null)
    for (let i = 0; i < wait; i++) frame()
    stage.start(first)
    for (let i = 0; i < 9000 && !stage.human(); i++) { assert.equal(stage.game().phase, 'aim'); frame() }
    for (let i = 0; i < 240; i++) frame()
    assert.equal(loading, null)
    const quiet = screen.pasted.length
    assert.ok(quiet >= 30, `붙인 그림 ${quiet}`) // 조종판이 비면 20장이 안 된다.
    const match = stage.game()
    match.windUp(); while (match.power < 50) frame()
    assert.equal(match.release(), true); for (let i = 0; i < 240; i++) frame()
    // 노는 중에 화면을 돌려도 다시 다 갖춰진다.
    stage.layout({ width: 844, height: 333, dpr: 2 }); for (let i = 0; i < 9000 && (loading !== null || i < 3); i++) frame()
    assert.ok(screen.pasted.length >= 30)
  }
})
