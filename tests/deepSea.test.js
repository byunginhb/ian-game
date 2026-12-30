import test from 'node:test'
import assert from 'node:assert/strict'
import { CREATURES, DEPTHS, NUMBER_WORDS, QUESTIONS, ZONES, breathe, choose, creatureOf, makeChoices, makeProblem, mergeSave, next, nextLevel, startDive, starsFor, zoneOf } from '../src/lib/deepSea.js'
import { GAP_X, GAP_Y, jellyAt, placeJellies, swim } from '../src/lib/deepSeaSwim.js'
import { seeded } from '../src/lib/arcadeStage.js'

const solve = ({ a, b, op }) => (op === '+' ? a + b : op === '×' ? a * b : a - b)

test('every problem is solvable and its answer has an English word', () => {
  const random = seeded(7)
  for (let level = 0; level < 30; level++) for (let i = 0; i < 300; i++) {
    const problem = makeProblem(level, random)
    assert.equal(solve(problem), problem.answer)
    assert.ok(problem.a >= 0 && problem.b >= 0 && NUMBER_WORDS[problem.answer])
    if (zoneOf(level) === 0) assert.equal(problem.op, '+')
    if (zoneOf(level) === 1) assert.equal(problem.op, '−')
    if (zoneOf(level) === 3) assert.equal(problem.op, '×')
  }
})

test('four different choices always include the answer', () => {
  const random = seeded(3)
  for (let answer = 0; answer <= 20; answer++) for (let i = 0; i < 60; i++) {
    const choices = makeChoices(answer, random)
    assert.equal(new Set(choices).size, 4)
    assert.ok(choices.includes(answer) && choices.every((value) => value >= 0 && value <= 20))
  }
})

test('a dive is five questions; three right answers pass, three misses end it', () => {
  const play = (answers) => {
    let dive = startDive(0, seeded(1))
    for (const right of answers) {
      const wrong = dive.choices.find((value) => value !== dive.problem.answer)
      dive = choose(dive, right ? dive.problem.answer : wrong)
      assert.equal(choose(dive, dive.problem.answer), dive) // 연출 중 두 번 누르기는 세지 않는다
      dive = next(dive, seeded(2))
    }
    return dive
  }
  assert.deepEqual([play([1, 1, 1, 1, 1]), play([1, 0, 1, 1, 1]), play([0, 1, 1, 0, 1])].map((dive) => [dive.status, starsFor(dive.correct)]), [['passed', 3], ['passed', 2], ['passed', 1]])
  const lost = play([1, 0, 0, 0])
  assert.deepEqual([lost.status, lost.lives, lost.log.length], ['failed', 0, 4])
  assert.equal(play([1]).question, 1)
  assert.equal(QUESTIONS, 5)
})

test('running out of oxygen counts as one miss', () => {
  let dive = startDive(29, seeded(1))
  assert.equal(dive.timeLeft, ZONES[5].seconds)
  dive = breathe(dive, 7.9)
  assert.equal(dive.status, 'asking')
  dive = breathe(dive, 1)
  assert.deepEqual([dive.status, dive.lives, dive.timeLeft], ['missed', 2, 0])
  assert.equal(breathe(dive, 5), dive)
})

test('depth only increases and every level meets one creature', () => {
  assert.equal(DEPTHS.length, 30)
  assert.ok(DEPTHS.every((depth, i) => !i || depth > DEPTHS[i - 1]))
  for (let level = 0; level < 30; level++) {
    assert.ok(creatureOf(level))
    assert.equal(zoneOf(creatureOf(level).levels[0]), zoneOf(level))
  }
  assert.equal(CREATURES.flatMap((creature) => creature.levels).length, 30)
})

test('old stars and cleared levels carry over, broken saves do not break', () => {
  const save = mergeSave({ stars: [0, 3], seen: ['whale', 'ghost'] }, [0, 1, 6, 99, 'x'], { 1: 2, 6: 2, 7: 9 })
  assert.deepEqual([save.stars[0], save.stars[1], save.stars[6], save.stars[7], save.stars.length], [1, 3, 2, 3, 30])
  assert.deepEqual(save.seen, ['whale', 'angler', 'gulper'])
  assert.equal(nextLevel(save.stars), 2)
  for (const broken of [{}, null, { stars: 'x', seen: 4 }, { stars: [-1, 'a', 2.5, null] }]) {
    const fixed = mergeSave(broken, 'x', null)
    assert.ok(fixed.stars.every((value) => value === 0) && fixed.seen.length === 0)
  }
  assert.equal(nextLevel(DEPTHS.map(() => 1)), 0)
})

test('jellyfish stay inside the window and never cover each other', () => {
  for (const view of [{ x: 195, y: 199, r: 176, bell: 53 }, { x: 160, y: 160, r: 140, bell: 43 }, { x: 720, y: 420, r: 380, bell: 95 }]) for (const speed of [0.4, 1]) {
    const random = seeded(view.r)
    let jellies = placeJellies([1, 2, 3, 4], view, random), travelled = 0
    for (let i = 0; i < 120 * 40; i++) {
      const before = jellies[0]
      jellies = swim(jellies, view, speed, 1 / 120, random)
      travelled += Math.hypot(jellies[0].x - before.x, jellies[0].y - before.y)
      if (i < 120) continue
      for (const a of jellies) {
        assert.ok(Math.hypot(a.x - view.x, a.y - view.y) <= view.r - view.bell + 1)
        for (const b of jellies) if (a !== b) assert.ok(Math.hypot((a.x - b.x) / (view.bell * GAP_X), (a.y - b.y) / (view.bell * GAP_Y)) > 0.93)
      }
    }
    assert.ok(travelled > view.r) // 가만히 떠 있지 않다
    assert.equal(jellyAt(jellies, view, jellies[2].x + 5, jellies[2].y - 5)?.value, 3)
    assert.equal(jellyAt(jellies, view, view.x + view.r * 2, view.y), null)
  }
})
