import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace, cruiseFor, parseSave, PLAYER, POOL, RACE, recordOf, TURN_CUE, TYPES, verdict } from '../src/lib/swimRules.js'
import { seeded } from '../src/lib/arcadeStage.js'

const DT = 1 / 120
/** 정해진 박자로 헤엄치는 로봇. beat는 이상적인 박자의 몇 배로 젓는지. */
function swim({ type = 'child', round = 0, beat = 1, react = 0.2, turn = true, spurtAt = 40, seed = 1, sides = ['left', 'right'], limit = 120 } = {}) {
  const race = createRace({ type, round, random: seeded(seed) }), log = []
  let wait = 0, i = 0
  for (let t = 0; t < limit && race.me.finish === null; t += DT) {
    log.push(...race.step(DT))
    const { me } = race
    if (race.status === 'racing' && me.mode === 'block' && race.time >= react) race.act()
    if (me.mode !== 'swim') { wait = 0; continue }
    if (race.action() === 'turn') { if (turn && POOL - me.d < 1.8) race.act(); if (!beat) continue } else if (me.d > spurtAt && race.actionReady()) race.act()
    wait -= DT
    if (beat && wait <= 0) { race.stroke(sides[i++ % sides.length]); wait = race.rule.tempo * beat }
  }
  return { race, log, time: race.me.finish, place: race.rank() }
}

test('rhythm beats mashing, and mashing beats one arm', () => {
  for (const type of ['child', 'adult']) {
    const steady = swim({ type }).time, mash = swim({ type, beat: 0.25 }).time, lazy = swim({ type, beat: 2.5 }).time, single = swim({ type, beat: 1, sides: ['left'] }).time
    assert.ok(steady + 2 < mash, `${type}: ${steady} < ${mash}`)
    assert.ok(steady + 2 < lazy); assert.ok(mash < single)
  }
})

test('every round can be won by good rhythm, and the final needs it', () => {
  for (const type of ['child', 'adult']) for (let round = 0; round < 3; round++) for (let seed = 1; seed < 6; seed++) {
    assert.equal(swim({ type, round, seed }).place, 1, `${type} ${round} ${seed}`)
  }
  assert.ok(swim({ round: 0, beat: 0.25 }).place <= 3, 'a small child who just mashes still gets through the heat')
  assert.ok(swim({ round: 2, beat: 0.25 }).place > 1)
})

test('a fast reaction, a timed turn and a late spurt each save time', () => {
  const best = swim().time
  assert.ok(best < swim({ react: 0.9 }).time - 0.3)
  assert.ok(best < swim({ turn: false }).time - 0.2)
  assert.ok(best < swim({ spurtAt: 99 }).time - 0.2)
  assert.ok(best < swim({ spurtAt: 0 }).time - 0.05)
})

test('the world record can be broken only by a near perfect swim', () => {
  for (const type of ['child', 'adult']) {
    const { time } = swim({ type, round: 2 })
    assert.ok(time < TYPES[type].record && time > TYPES[type].record - 1.2, `${type} ${time}`)
    assert.ok(swim({ type, round: 2, react: 0.7, turn: false, spurtAt: 99 }).time > TYPES[type].record)
  }
})

test('the record line and rivals keep their promised times', () => {
  const race = createRace({ record: 25, random: seeded(3) })
  assert.ok(race.recordAt(24.7) < RACE); assert.equal(race.recordAt(25.2), RACE); assert.equal(race.recordAt(-1), 0)
  assert.ok(cruiseFor(24) > cruiseFor(30))
})

test('jumping early costs time but never ends the race; doing nothing still dives and floats home', () => {
  const race = createRace({ random: seeded(2) })
  assert.equal(race.stroke('left'), true); assert.equal(race.early, true)
  const types = []
  while (race.status === 'set' || race.time < 1) types.push(...race.step(DT).map((event) => event.type))
  assert.ok(types.includes('early')); assert.notEqual(race.me.mode, 'block')
  assert.equal(race.dive, 'late')
  const idle = swim({ beat: 0, react: 99, turn: false })
  assert.ok(idle.time > 40 && idle.time < 100, String(idle.time))
})

test('the middle button turns near the wall, otherwise spurts once when full', () => {
  const race = createRace({ random: seeded(5) })
  assert.equal(race.action(), 'dive')
  while (race.me.mode !== 'swim') race.step(DT)
  assert.equal(race.action(), 'spurt'); assert.equal(race.act(), false)
  race.energy = 1
  assert.equal(race.act(), true); assert.equal(race.act(), false)
  while (POOL - race.me.d > TURN_CUE - 0.05) race.step(DT)
  assert.equal(race.action(), 'turn'); assert.equal(race.act(), true); assert.equal(race.turnPress, 'good'); assert.equal(race.action(), 'spurt')
})

test('the pressed arm is the one that moves', () => {
  const race = createRace({ random: seeded(5) })
  while (race.me.mode !== 'swim') race.step(DT)
  for (const side of ['right', 'left', 'right', 'right', 'left']) {
    race.stroke(side)
    for (let t = 0; t < 0.6; t += DT) race.step(DT)
    if (race.lastSide === side) assert.equal(Math.round(race.me.phase / Math.PI) % 2 === 0, side === 'right')
  }
})

test('after the turn either arm may go first', () => {
  for (const last of ['left', 'right']) {
    const race = createRace({ random: seeded(5) })
    let side = last === 'left' ? 'right' : 'left', wait = 0
    while (race.me.mode !== 'turn') { race.step(DT); if (race.me.mode === 'swim' && (wait -= DT) <= 0) { race.stroke(side); side = side === 'left' ? 'right' : 'left'; wait = race.rule.tempo } }
    race.lastSide = last // 벽에 닿기 직전에 저은 팔
    while (race.me.mode !== 'swim') race.step(DT)
    const { v } = race.me
    race.stroke(last)
    assert.deepEqual(race.step(DT).filter((event) => event.player).map(({ type, grade }) => [type, grade]), [['stroke', 'perfect']])
    assert.ok(race.me.v > v * 0.98); assert.equal(race.lastSide, last)
  }
})

test('results list everyone in order with times; splits and reactions are kept', () => {
  const { race, log } = swim()
  const table = race.results()
  assert.equal(table.length, 6); assert.equal(new Set(table.map((row) => row.id)).size, 6)
  for (let i = 1; i < 6; i++) assert.ok(table[i].time >= table[i - 1].time)
  assert.equal(table.findIndex((row) => row.player) + 1, race.place)
  assert.ok(race.racers[PLAYER].split > 5 && race.racers[PLAYER].split < race.me.finish)
  assert.equal(log.filter((event) => event.type === 'touch' && event.player).length, 1)
})

test('who goes through', () => {
  assert.deepEqual([verdict(0, 1), verdict(1, 3), verdict(0, 4), verdict(2, 1), verdict(2, 2), verdict(2, 5)], ['advance', 'advance', 'out', 'champion', 'medal', 'out'])
})

test('saves survive nonsense and beaten records become the line to chase', () => {
  assert.deepEqual(parseSave(null), { wins: 0, best: { child: null, adult: null }, type: null })
  assert.deepEqual(parseSave({ wins: -3, best: { child: 'x', adult: 21.9 }, type: 'toString' }), { wins: 0, best: { child: null, adult: 21.9 }, type: null })
  assert.deepEqual(recordOf('child', 22.1), { time: 22.1, mine: true }); assert.equal(recordOf('child', 30).mine, false); assert.equal(recordOf('child', null).time, TYPES.child.record)
})
