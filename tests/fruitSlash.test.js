import test from 'node:test'
import assert from 'node:assert/strict'
import { BULB, COMBO_GAP, createRound, distanceTo, FRUITS, parseSave, ROUND, RUSH, SLOW_LENGTH, slowScale } from '../src/lib/fruitRules.js'
import { seeded } from '../src/lib/arcadeStage.js'

const STEP = 1 / 120
const round = (random = () => 0.5) => createRound({ width: 375, height: 695, random })
const run = (game, seconds) => { const events = []; for (let t = 0; t < seconds; t += STEP) events.push(...game.step(STEP)); return events }
const kinds = (events) => events.map(({ type }) => type)

test('a fast swipe cuts everything on its path, however far apart the two samples are', () => {
  const game = round()
  for (const x of [80, 180, 280]) game.put({ kind: 'orange', x, y: 300 })
  game.put({ kind: 'orange', x: 180, y: 500 })
  const events = game.slash(1, -200, 310, 900, 290)
  assert.equal(events.filter(({ type }) => type === 'cut').length, 3)
  assert.equal(game.view().items.length, 1)
})

test('the cut keeps the angle and the off-centre distance of the finger', () => {
  const game = round()
  game.put({ kind: 'kiwi', x: 100, y: 100 })
  const [cut] = game.slash(1, 40, 110, 160, 110)
  assert.equal(cut.angle, 0)
  assert.ok(Math.abs(cut.offset - 10 / FRUITS.kiwi.radius) < 1e-9)
})

test('scores, combo bonus and combo timeout', () => {
  const game = round()
  for (const x of [60, 160, 260]) game.put({ kind: 'orange', x, y: 300 })
  game.slash(1, 0, 300, 375, 300)
  assert.equal(game.view().score, 10 + 10 + (10 + 12))
  assert.equal(game.view().combo, 3)
  assert.ok(kinds(run(game, SLOW_LENGTH + COMBO_GAP + 0.1)).includes('calm'))
  assert.equal(game.view().combo, 0)
})

test('three at once start one high-speed shot, then it rests', () => {
  const game = round()
  for (const x of [60, 160, 260]) game.put({ kind: 'lemon', x, y: 300 })
  assert.equal(kinds(game.slash(1, 0, 300, 375, 300)).filter((type) => type === 'slow').length, 1)
  run(game, 0.2)
  assert.ok(game.pace() < 0.06)
  const before = game.view().left
  run(game, 0.2)
  assert.ok(before - game.view().left < 0.03, 'the clock slows down too')
  for (const x of [60, 160, 260]) game.put({ kind: 'lemon', x, y: 300 })
  assert.ok(!kinds(game.slash(2, 0, 300, 375, 300)).includes('slow'))
})

test('two fingers cut on their own', () => {
  const game = round()
  game.put({ kind: 'kiwi', x: 60, y: 200 }); game.put({ kind: 'kiwi', x: 300, y: 200 })
  game.slash(1, 60, 120, 60, 280); game.slash(2, 300, 120, 300, 280)
  assert.equal(game.view().items.length, 0)
  assert.equal(game.view().combo, 2)
})

test('a bulb costs points but never goes below zero, and ends the combo', () => {
  const game = round()
  game.put({ kind: 'orange', x: 100, y: 100 }); game.slash(1, 0, 100, 160, 100)
  game.put({ kind: 'bulb', x: 100, y: 300 })
  const [event] = game.slash(1, 0, 300, 200, 300)
  assert.deepEqual([event.type, event.lost, game.view().score, game.view().combo], ['bulb', 10, 0, 0])
  assert.equal(BULB.score, -25)
})

test('a tap without movement cuts nothing, a fruit entering a fresh trail is cut', () => {
  const game = round()
  game.put({ kind: 'orange', x: 100, y: 100 })
  assert.deepEqual(game.slash(1, 100, 100, 100, 100), [])
  const late = game.put({ kind: 'orange', x: 250, y: 380, vy: -1500 })
  game.slash(1, 200, 300, 300, 300)
  assert.ok(run(game, 0.08).some((event) => event.type === 'cut' && event.item === late))
})

test('a whole round: 30 seconds, bulbs never in the rush, ends once', () => {
  for (const seed of [1, 2, 3, 4]) {
    const game = round(seeded(seed)), events = run(game, ROUND + 1)
    const rush = events.findIndex(({ type }) => type === 'rush')
    assert.ok(rush > 0)
    assert.ok(events.slice(rush).every((event) => event.type !== 'launch' || event.item.kind !== 'bulb'))
    assert.ok(events.filter(({ type }) => type === 'launch').slice(0, 3).every(({ item }) => item.kind !== 'bulb'))
    assert.ok(events.slice(rush).filter(({ type }) => type === 'launch').length > 60)
    assert.equal(kinds(events).filter((type) => type === 'over').length, 1)
    assert.ok(game.view().over && game.step(1).length === 0 && game.slash(1, 0, 0, 9, 9).length === 0)
  }
  assert.equal(RUSH, 5)
})

test('fruit reaches the stage on tall, wide and short screens', () => {
  for (const [width, height] of [[375, 695], [811, 320], [667, 390], [1100, 600]]) {
    const game = createRound({ width, height, random: seeded(7) }), top = new Map()
    for (let i = 0; i < 20 * 120; i++) { game.step(STEP); for (const item of game.view().items) top.set(item.id, Math.min(top.get(item.id) ?? 9999, item.y)) }
    const peaks = [...top.values()].slice(0, 15)
    assert.ok(peaks.every((y) => y < height * 0.6 && y > 0), `${width}x${height} ${peaks.map(Math.round)}`)
  }
})

test('everything launched is reported cut or gone: a stage that follows the events matches the rules', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const game = round(seeded(seed)), flying = new Set()
    while (!game.view().over) {
      const events = game.step(STEP)
      if (seed % 2 && game.view().items[0]?.y < 400) { const { x, y } = game.view().items[0]; events.push(...game.slash(1, x - 80, y, x + 80, y)) }
      for (const { type, item } of events) { if (type === 'launch') flying.add(item.id); if (['cut', 'bulb', 'gone'].includes(type)) assert.ok(flying.delete(item.id), type) }
      assert.deepEqual([...flying].sort(), game.view().items.map(({ id }) => id).sort())
    }
  }
})

test('bulbs in the air when the rush starts go out, cannot be cut and fall away', () => {
  const game = round()
  while (game.view().left > RUSH + STEP * 1.5) game.step(STEP)
  const bulb = game.put({ kind: 'bulb', x: 180, y: 250, vy: -60, gravity: 460 })
  const at = bulb.y
  while (!game.view().rush) game.step(STEP)
  assert.ok(bulb.off && Math.abs(bulb.y - at) < 5, 'it does not jump or vanish')
  assert.ok(game.slash(1, 60, bulb.y, 300, bulb.y).every(({ type }) => type !== 'bulb'))
  assert.ok(run(game, 3).some((event) => event.type === 'gone' && event.item === bulb))
})

test('the clock waits for the first fruit', () => {
  let ready = []
  const game = createRound({ width: 375, height: 695, ready: () => ready })
  assert.deepEqual(run(game, 5), []); assert.equal(game.view().left, ROUND)
  ready = ['orange']
  assert.ok(run(game, 1).some(({ type }) => type === 'launch')); assert.ok(game.view().left < ROUND)
})

test('only fruit that is ready gets thrown, others join later', () => {
  let ready = ['orange']
  const game = createRound({ width: 375, height: 695, random: seeded(3), ready: () => ready }), kindsOf = (events) => new Set(events.filter(({ type }) => type === 'launch').map(({ item }) => item.kind))
  assert.deepEqual([...kindsOf(run(game, 10))], ['orange'])
  ready = ['orange', 'kiwi', 'gold', 'bulb']
  const later = kindsOf(run(game, 14))
  assert.ok(later.has('kiwi') && later.has('bulb') && !later.has('watermelon'))
})

test('turning the screen keeps fruit on stage', () => {
  const game = round(), item = game.put({ kind: 'orange', x: 300, y: 600, vx: 10, vy: -400, gravity: 400 })
  game.resize({ width: 811, height: 320 })
  assert.ok(item.x < 811 && item.x > 600 && item.y < 320)
})

test('slow curve, distance and saves', () => {
  assert.equal(slowScale(-1), 1); assert.equal(slowScale(SLOW_LENGTH), 1); assert.ok(Math.abs(slowScale(0.2) - 0.045) < 1e-9)
  assert.equal(distanceTo(0, 5, -10, 0, 10, 0), 5); assert.equal(distanceTo(3, 4, 0, 0, 0, 0), 5)
  assert.deepEqual(parseSave({ best: 40 }, 90), { best: 90 }); assert.deepEqual(parseSave({ best: 'x' }, 0), { best: 0 }); assert.deepEqual(parseSave(null, 5), { best: 5 }); assert.deepEqual(parseSave({ best: -3.5 }), { best: 0 })
})
