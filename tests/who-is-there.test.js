import assert from 'node:assert/strict'
import test from 'node:test'
import { MODES, WORLDS, makeRounds, roundReducer, startRound, summarize } from '../src/lib/whoIsThere.js'

function reveal(mode, now = 1000) {
  return roundReducer(roundReducer(startRound(), { type: 'ready' }), {
    type: 'visitor', now, limit: MODES[mode].time, visitors: ['villain'],
  })
}

test('each themed layout has a real hiding place, a distractor, and one eventual villain', () => {
  for (const value of [0, .42, .97]) {
    const rounds = makeRounds('all', () => value)
    assert.equal(rounds.length, 8)
    for (const round of rounds) {
      assert.equal(round.covers.length, 3)
      assert.ok(round.covers.some((choice) => choice.safe))
      assert.ok(round.covers.some((choice) => !choice.safe))
      assert.equal(round.visitors.at(-1), 'villain')
      assert.equal(round.visitors.filter((visitor) => visitor === 'villain').length, 1)
      assert.equal(new Set(round.visitors).size, round.visitors.length)
    }
    for (const world of WORLDS) {
      assert.deepEqual(makeRounds(world.id, () => value), rounds.filter((round) => round.world.id === world.id))
    }
  }
})

test('merely looking around is safe, but hiding from a hornless visitor costs the round', () => {
  const choose = { type: 'choose', slot: 0, cover: { safe: true }, now: 1300, limit: 5000 }
  const idle = startRound()
  const listen = roundReducer(idle, { type: 'ready' })
  assert.equal(roundReducer(idle, choose), idle)
  assert.equal(roundReducer(listen, choose), listen)
  const friend = roundReducer(listen, { type: 'visitor', visitors: ['bori'] })
  assert.equal(friend.deadline, null)
  assert.equal(roundReducer(friend, choose).result.kind, 'early')
  assert.equal(roundReducer(friend, { type: 'leave' }).phase, 'listen')
})

test('both difficulties allow the last millisecond and reject choices at the deadline', () => {
  for (const [mode, { time }] of Object.entries(MODES)) {
    const round = reveal(mode)
    const choose = { type: 'choose', slot: 1, cover: { safe: true }, limit: time }
    assert.equal(round.deadline, 1000 + time)
    assert.equal(roundReducer(round, { type: 'timeout', now: round.deadline - 1 }), round)
    assert.equal(roundReducer(round, { ...choose, now: round.deadline - 1 }).result.kind, 'success')
    assert.equal(roundReducer(round, { ...choose, now: round.deadline }).result.kind, 'timeout')
    assert.equal(roundReducer(round, { type: 'timeout', now: round.deadline }).result.kind, 'timeout')
    const missed = roundReducer(round, { ...choose, cover: { safe: false }, now: 1200 })
    assert.equal(missed.result.kind, 'miss')
    assert.equal(roundReducer(missed, { ...choose, now: 1200 }), missed)
  }
})

test('score counts only successful hides and splits the streak after a miss', () => {
  const outcomes = [
    { kind: 'success', elapsed: 520 }, { kind: 'miss', elapsed: 200 }, { kind: 'success', elapsed: 740 },
    { kind: 'success', elapsed: 420 }, { kind: 'timeout' }, { kind: 'success', elapsed: 610 },
  ]
  assert.deepEqual(summarize(outcomes), { stars: 4, longest: 2, fastest: 420 })
})
