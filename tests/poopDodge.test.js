import test from 'node:test'
import assert from 'node:assert/strict'
import { BIRDS, GROUND, LIVES, PLAYER, createPoopDodge, gapAt, widthFor } from '../src/lib/poopDodge.js'
import { STEP, seeded } from '../src/lib/arcadeStage.js'

const run = (game, seconds, input) => { const events = []; for (let i = 0; i < seconds / STEP; i++) events.push(...game.step(STEP, input)); return events }
const quiet = (game) => { game.birds = []; game.poops = []; game.items = []; return game }
const poop = (game, patch) => ({ id: 900 + Math.round(patch.x), kind: 'pigeon', x: game.player.x, y: PLAYER.top - 60, r: 14, v: 220, spin: 0, passed: false, bounced: 0, ...patch })

test('똥에 맞으면 옷 한 벌이 더러워지고 잠깐은 다시 맞지 않는다', () => {
  const game = quiet(createPoopDodge({ random: seeded(1) }))
  game.poops = [poop(game, {}), poop(game, { y: PLAYER.top - 90 })]
  assert.equal(run(game, 0.8).filter(({ type }) => type === 'hit').length, 1)
  assert.equal(game.lives, LIVES - 1)
})

test('피하면 점수가 오르고, 스치듯 피하면 더 오른다', () => {
  const far = quiet(createPoopDodge({ random: seeded(2) }))
  far.poops = [poop(far, { x: far.player.x + 120 })]
  run(far, 0.7); assert.equal(far.score, BIRDS.pigeon.points); assert.equal(far.close, 0)
  const near = quiet(createPoopDodge({ random: seeded(2) }))
  near.poops = [poop(near, { x: near.player.x + 36 })]
  run(near, 0.7); assert.equal(near.score, BIRDS.pigeon.points + 2); assert.equal(near.close, 1)
})

test('우산은 똥을 튕겨 내고 다치지 않게 한다', () => {
  const game = quiet(createPoopDodge({ random: seeded(3) }))
  game.items = [{ id: 1, kind: 'umbrella', x: game.player.x, y: PLAYER.top, landedAt: null }]
  run(game, 0.1); assert.ok(game.player.umbrellaUntil > game.time)
  game.poops = [poop(game, {})]
  assert.ok(run(game, 0.8).some(({ type }) => type === 'bounce'))
  assert.equal(game.lives, LIVES); assert.equal(game.score, 2)
})

test('세 번 맞으면 끝나고 무엇에 맞았는지 기억한다', () => {
  const game = quiet(createPoopDodge({ random: seeded(4) }))
  for (let i = 0; i < LIVES; i++) { quiet(game); game.player.safeUntil = 0; game.poops = [poop(game, { kind: 'cow', r: 23 })]; run(game, 0.5) }
  assert.ok(game.over); assert.equal(game.killer, 'cow'); assert.deepEqual(game.step(STEP), [])
})

test('아이는 화면 밖으로 나가지 않고, 방향키와 손가락을 모두 따른다', () => {
  const game = quiet(createPoopDodge({ random: seeded(5) }))
  run(game, 0.3, { direction: 1, target: null }); assert.ok(game.player.x > 280)
  game.player.safeUntil = Infinity
  run(game, 3, { direction: -1, target: null }); assert.equal(game.player.x, PLAYER.w)
  run(game, 2, { direction: 0, target: 9999 }); assert.equal(game.player.x, game.width - PLAYER.w)
})

test('동물은 정해진 때에 차례로 등장하고, 싸기 전에 반드시 떤다', () => {
  const game = createPoopDodge({ random: seeded(6) })
  const arrivals = {}
  for (let i = 0; i < 70 / STEP; i++) {
    const straining = new Set(game.birds.filter(({ state }) => state === 'strain').map(({ kind }) => kind))
    game.lives = LIVES
    for (const event of game.step(STEP)) { if (event.type === 'arrive') arrivals[event.kind] = Math.round(game.time); if (event.type === 'drop') assert.ok(straining.has(event.kind)) }
  }
  assert.deepEqual(arrivals, { pigeon: 7, goat: 20, cow: 36, elephant: 56 })
})

test('넓은 화면에서는 같은 폭당 같은 양이 떨어진다', () => {
  assert.ok(Math.abs(gapAt(10, 400) * 400 - gapAt(10, 800) * 800) < 1e-9)
  assert.equal(widthFor(320, 511), 360); assert.equal(widthFor(9000, 300), 1240)
})

test('봇이 한참 놀아도 모든 값이 정상이고 언젠가 끝난다', () => {
  for (const seed of [11, 12, 13]) {
    const random = seeded(seed), game = createPoopDodge({ width: 500, random })
    for (let i = 0; i < 240 / STEP && !game.over; i++) game.step(STEP, { direction: 0, target: 250 + Math.sin(i / 90) * 200 })
    assert.ok(game.over)
    assert.ok([game.score, game.player.x, ...game.poops.flatMap(({ x, y }) => [x, y])].every(Number.isFinite))
    assert.ok(game.poops.length < 60 && game.puddles.length <= 14 && game.poops.every(({ y }) => y < GROUND + 200))
  }
})

test('화면을 돌리면 하던 판이 새 폭에 맞춰 펼쳐진다', () => {
  const game = createPoopDodge({ width: 1000, random: seeded(7) }); run(game, 12)
  game.lives = LIVES; game.reshape(380); game.player.safeUntil = Infinity
  assert.ok([game.player, ...game.birds.filter(({ state }) => state !== 'leave' && state !== 'arrive'), ...game.poops, ...game.items].every(({ x }) => x >= 0 && x <= 380))
  run(game, 3, { direction: 0, target: 9999 }); assert.equal(game.player.x, 380 - PLAYER.w)
})
