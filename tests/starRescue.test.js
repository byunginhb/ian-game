import test from 'node:test'
import assert from 'node:assert/strict'
import { EDGE, SKIES, SPOOLS, createRescue, fieldFor } from '../src/lib/starRescue.js'
import { createPilot } from '../src/lib/rescuePilot.js'
import { STEP, seeded } from '../src/lib/arcadeStage.js'

const SCREENS = [[320, 449], [390, 725], [844, 271], [1440, 881]]
const run = (game, seconds, hold) => { const events = []; for (let i = 0; i < seconds / STEP; i++) events.push(...game.step(STEP, hold)); return events }

test('별자리 자료가 온전하고 천 안에 들어간다', () => {
  for (const [width, height] of SCREENS) SKIES.forEach((sky, mission) => {
    const { W, H, slots, buttons, stars, holes } = createRescue(mission, fieldFor(width, height))
    assert.ok(sky.lines.flat().every((i) => i >= 0 && i < sky.stars.length), sky.id)
    assert.equal(new Set(sky.lines.flat()).size, sky.stars.length, `${sky.id} 이어지지 않은 별`)
    assert.equal(stars.length, slots.length)
    for (const { x, y } of [...slots, ...buttons, ...stars, ...holes]) assert.ok(x > EDGE && x < W - EDGE && y > EDGE && y < H - EDGE, sky.id)
    for (const hole of holes) for (const other of [...slots, ...buttons]) assert.ok(Math.hypot(hole.x - other.x, hole.y - other.y) > 40, `${sky.id} 구멍이 너무 가깝다`)
  })
})

test('첫 단추에 매달려 기다리다가, 눌렀다 떼면 날아간다', () => {
  const game = createRescue(0)
  run(game, 3, false); assert.equal(game.phase, 'parked'); assert.equal(game.time, 0)
  run(game, 0.2, true); assert.equal(game.phase, 'fly'); assert.ok(game.rope)
  assert.ok(run(game, 0.1, false).some(({ type }) => type === 'release')); assert.equal(game.rope, null)
})

test('실에 매달리면 단추에서 늘 같은 거리로 돈다', () => {
  const game = createRescue(1); run(game, 0.5, true)
  const { anchor, r } = game.rope, gaps = []
  for (let i = 0; i < 240; i++) { game.step(STEP, true); gaps.push(Math.hypot(game.ship.x - anchor.x, game.ship.y - anchor.y)) }
  assert.ok(gaps.every((gap) => Math.abs(gap - r) < 14), `${Math.min(...gaps)}~${Math.max(...gaps)} / ${r}`)
})

test('별을 주우면 꼬리에 달리고, 빈자리 곁을 지나면 꿰매진다', () => {
  const game = createRescue(0); run(game, 0.05, true); run(game, 0.02, false)
  const star = game.stars[0]; Object.assign(game.ship, { x: star.x, y: star.y }); game.moths.length = 0
  assert.ok(game.step(STEP, false).some(({ type }) => type === 'pick')); assert.equal(game.tail.length, 1)
  Object.assign(game.ship, { x: game.slots[2].x, y: game.slots[2].y })
  assert.ok(run(game, 0.05, false).some(({ type, slot }) => type === 'sew' && slot === 2))
  assert.equal(game.tail.length, 0); assert.equal(game.sewn, 1)
})

test('구멍에 빠지면 실패 하나를 잃고 별은 떨어질 뿐 사라지지 않는다', () => {
  const game = createRescue(2); run(game, 0.05, true); run(game, 0.02, false); game.moths.length = 0
  for (const star of game.stars.slice(0, 3)) { star.state = 'tail'; game.tail.push(star) }
  const fall = () => { game.ship.safeUntil = 0; Object.assign(game.ship, { x: game.holes[0].x + 3, y: game.holes[0].y }); return game.step(STEP, false).map(({ type }) => type) }
  assert.ok(fall().includes('hurt'))
  assert.equal(game.spools, SPOOLS - 1); assert.equal(game.tail.length, 1)
  assert.ok(game.stars.every(({ state }) => ['lost', 'tail'].includes(state)))
  fall(); assert.ok(fall().includes('failed')); assert.equal(game.phase, 'failed')
})

test('시범 비행이 어느 화면에서나 열 별자리를 모두 완성할 수 있다', () => {
  for (const [width, height] of SCREENS) SKIES.forEach((sky, mission) => {
    const game = createRescue(mission, fieldFor(width, height)), pilot = createPilot()
    for (let t = 0; t < 240 && game.phase !== 'complete'; t += STEP) { game.spools = SPOOLS; game.step(STEP, pilot(game, STEP) || game.phase === 'parked') }
    assert.equal(game.phase, 'complete', `${width}x${height} ${sky.id}: ${game.sewn}/${game.slots.length}`)
    assert.ok(game.medals >= 1 && game.medals <= 3)
  })
})

test('화면을 돌려도 꿰맨 별은 그대로이고 끝까지 완성할 수 있다', () => {
  SKIES.forEach((sky, mission) => {
    const game = createRescue(mission, fieldFor(844, 271)), pilot = createPilot()
    const fly = () => { game.spools = SPOOLS; game.step(STEP, pilot(game, STEP) || game.phase === 'parked') }
    for (let t = 0; t < 120 && game.sewn < 2; t += STEP) fly()
    const { sewn } = game, field = fieldFor(390, 725); game.reshape(field)
    assert.equal(game.sewn, sewn)
    assert.ok([...game.slots, ...game.buttons, ...game.stars, game.ship].every(({ x, y }) => x > 0 && x < field.W && y > 0 && y < field.H))
    for (let t = 0; t < 240 && game.phase !== 'complete'; t += STEP) fly()
    assert.equal(game.phase, 'complete', sky.id)
  })
})

test('구석에 끼어도 로켓이 멈춰 있지 않는다', () => {
  for (let seed = 0; seed < 60; seed++) {
    const mission = seed % SKIES.length, game = createRescue(mission, fieldFor(390, 725)), random = seeded(seed)
    let still = 0, hold = true, at = 0
    for (let t = 0; t < 60 && game.phase !== 'complete'; t += STEP) {
      if (t > at) { hold = !hold; at = t + 0.1 + random() * 1.5 }
      const { x, y } = game.ship; game.spools = SPOOLS; game.step(STEP, hold)
      still = Math.hypot(game.ship.x - x, game.ship.y - y) < 0.05 ? still + STEP : 0
      assert.ok(game.phase !== 'fly' || still < 0.4, `씨앗 ${seed}`)
    }
  }
})
