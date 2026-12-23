import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CARD_COUNT, FACE_COUNT, MODES, cardGoal, cardPuzzle, slide, destinations, sameBoard, validGoal, makePuzzle, recordRoute, hintMove, boardKey, distanceBound, readProgress, saveProgress } from '../src/lib/buildingPuzzle.js'

test('24 double-sided cards have 48 unique targets with four rails and legal empty spaces', () => {
  assert.equal(CARD_COUNT, 24); assert.equal(FACE_COUNT, 48)
  const targets = new Set()
  for (let i = 0; i < FACE_COUNT; i++) {
    const goal = cardGoal(Math.floor(i / 2), i % 2)
    assert.equal(goal.length, 16)
    assert.ok(validGoal(goal)); assert.deepEqual([...new Set(goal)].sort(), [0, 1, 2, 3])
    for (let col = 0; col < 4; col++) {
      let found = false
      for (let row = 0; row < 4; row++) { const occupied = goal[row * 4 + col] > 0; if (occupied) found = true; else assert.ok(!found) }
    }
    targets.add(boardKey(goal))
  }
  assert.equal(targets.size, FACE_COUNT)
})

test('all 144 face-and-difficulty puzzles have legal solutions and increasing distance bounds', () => {
  for (let i = 0; i < FACE_COUNT; i++) {
    let lastBound = 0
    for (const mode of MODES) {
      const puzzle = cardPuzzle(Math.floor(i / 2), i % 2, mode)
      assert.ok(puzzle)
      assert.ok(!sameBoard(puzzle.start, puzzle.goal))
      assert.deepEqual([...puzzle.start].sort(), [...puzzle.goal].sort())
      const lower = distanceBound(puzzle.start, puzzle.goal)
      assert.ok(lower > lastBound, `face ${i}, ${mode}: ${lower} > ${lastBound}`)
      lastBound = lower
      let route = puzzle.route
      assert.ok(lower <= route.length - 1)
      while (route.length > 1) {
        const move = hintMove(route)
        assert.ok(move)
        const next = slide(route.at(-1), move.from, move.to)
        assert.deepEqual(next, route.at(-2))
        route = recordRoute(route, next)
      }
      assert.deepEqual(route[0], puzzle.goal)
    }
  }
})

test('slides never wrap rows, jump through blocks, or change the original array', () => {
  const board = [1, 2, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  assert.equal(slide(board, 3, 4), null)
  assert.equal(slide(board, 0, 2), null)
  assert.equal(slide(board, 0, 1), null)
  assert.equal(slide(board, 2, 6), null)
  assert.deepEqual(destinations(board, 3), [7, 2])
  const moved = slide(board, 3, 7); assert.equal(moved[3], 0); assert.equal(moved[7], 3); assert.equal(board[3], 3)
})

test('a player detour can be undone and the robot solves original and custom cards', () => {
  const goal = [0, 1, 0, 2, 3, 0, 0, 0, 0, 0, 1, 2, 0, 0, 0, 0]
  for (const design of [goal, [1, ...Array(15).fill(0)], [...Array(15).fill(2), 0]]) {
    const puzzle = makePuzzle(design, 12, 44)
    assert.ok(puzzle)
    const board = puzzle.start
    const from = board.findIndex((v, i) => v && destinations(board, i).length)
    const moved = slide(board, from, destinations(board, from)[0])
    let route = recordRoute(puzzle.route, moved)
    for (let i = 0; i < 200 && route.length > 1; i++) {
      const { from, to } = hintMove(route)
      route = recordRoute(route, slide(route.at(-1), from, to))
    }
    assert.deepEqual(route, [design])
  }
  assert.equal(makePuzzle(Array(16).fill(0), 12, 1), null)
  assert.equal(makePuzzle(Array(16).fill(1), 12, 1), null)
})

test('progress persists by difficulty and tolerates invalid or inaccessible browser storage', () => {
  const storage = { value: null, getItem() { return this.value }, setItem(_key, value) { this.value = value } }
  saveProgress(storage, { easy: [0, 1, 1, 49], medium: [3], hard: [] })
  assert.deepEqual(readProgress(storage), { easy: [0, 1], medium: [3], hard: [] })
  storage.value = 'invalid JSON'
  assert.deepEqual(readProgress(storage), { easy: [], medium: [], hard: [] })
  const blocked = { getItem() { throw Error('blocked') }, setItem() { throw Error('blocked') } }
  assert.deepEqual(readProgress(blocked), { easy: [], medium: [], hard: [] })
  assert.doesNotThrow(() => saveProgress(blocked, {}))
})
