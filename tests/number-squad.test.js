import test from 'node:test'
import assert from 'node:assert/strict'
import { equation, noteFor } from '../src/lib/factoryNotes.js'
import { STAGE_COUNT, MAX_COUNT, applyOp, foresee, opLabel, packRobots, courseName, createStage, createRun, stepRun, gateIndex, quizIndex, makeQuiz, mulberry32, readProgress, recordResult, buySkin, unlockedStage, defaultProgress, SAVE_KEY, starsFor } from '../src/lib/numberSquad.js'

const bestX = (run) => {
  const row = run.stage.rows[run.rowIndex]
  if (!row) return 0
  if (row.type === 'gate') {
    const results = row.options.map((op) => foresee(op, run.count, run.stage.rows[run.rowIndex + 1]))
    return results[0] >= results[1] ? -3 : 3
  }
  if (row.type === 'quiz') return [-3.5, 0, 3.5][row.quiz.choices.indexOf(row.quiz.answer)]
  if (row.type === 'hazard') return row.x > 0 ? -4 : 4
  return 0
}

function play(stage, chooseX) {
  const run = createRun(stage)
  for (let i = 0; i < 60 * 240 && !run.result; i++) { stepRun(run, 1 / 60, chooseX(run)); run.events.length = 0 }
  return run
}

test('ops keep the squad between one and the cap', () => {
  assert.equal(applyOp({ kind: 'sub', value: 9 }, 3), 1)
  assert.equal(applyOp({ kind: 'div', value: 2 }, 7), 3)
  assert.equal(applyOp({ kind: 'mul', value: 3 }, 500), MAX_COUNT)
  assert.equal(applyOp({ kind: 'add', value: 5 }, 2), 7)
})

test('every equation on screen is mathematically true', () => {
  const solve = (text) => {
    const [first, ...steps] = text.replace(/−/g, '-').replace(/([+\-×÷]) (?=\d)/g, '$1').split(' ')
    return steps.reduce((value, step) => { const n = Number(step.slice(1)); return step[0] === '+' ? value + n : step[0] === '-' ? value - n : step[0] === '×' ? value * n : value / n }, Number(first))
  }
  const rng = mulberry32(5)
  let equations = 0, uneven = 0, gates = 0
  const check = (note, event, row) => {
    if (!note) return
    if (note.text.includes('=')) {
      equations += 1
      const [left, right] = note.text.split(' = ')
      if (/^\d/.test(left)) assert.equal(solve(left), Number(right), note.text)
      if (event.type === 'gate') assert.equal(Number(right), event.after, note.text)
    } else if (event.type === 'gate' && /÷/.test(note.text) && !/반장/.test(note.text)) {
      uneven += 1
      const [, total, by, share, left] = note.text.match(/(\d+) ÷(\d+) → (\d+)대씩, 남은 (\d+)대는/).map(Number)
      assert.equal(share * by + left, total); assert.equal(share, event.after)
    }
    if (/딱 떨어져요/.test(note.text)) assert.ok(row.options.some((op) => applyOp(op, event.before) === Number(note.text.match(/(\d+)대면/)[1])))
  }
  for (const noise of [0, 0.3, 1]) for (const easy of [true, false]) for (let stage = 1; stage <= STAGE_COUNT; stage++) for (let seed = 1; seed <= 12; seed++) {
    const data = createStage(stage, { easy, seed }), run = createRun(data)
    let at = -1, x = 0
    for (let i = 0; i < 60 * 240 && run.phase === 'run'; i++) {
      if (run.rowIndex !== at) { at = run.rowIndex; x = rng() < noise ? [-3.5, 0, 3.5][Math.floor(rng() * 3)] : bestX(run) }
      stepRun(run, 1 / 60, x)
      for (const event of run.events) if (event.row !== undefined) {
        gates += event.type === 'gate'
        check(noteFor(event, data.rows[event.row], data.rows[event.row + 1]), event, data.rows[event.row])
        // 고르지 않은 문도, 어떤 대수로 지나가도 참이어야 한다.
        if (event.type === 'gate') for (const op of data.rows[event.row].options) check({ text: equation(op, event.before) }, { type: 'gate', before: event.before, after: applyOp(op, event.before) }, data.rows[event.row])
      }
      run.events.length = 0
    }
  }
  assert.ok(gates > 5000 && equations > 10000 && uneven > 0, `${gates} ${equations} ${uneven}`)
  assert.equal(equation({ kind: 'div', value: 2 }, 17), '17 ÷2 → 8대씩, 남은 1대는 내려요')
  assert.equal(equation({ kind: 'sub', value: 3 }, 1), '1 −3 → 반장만 남아요')
  assert.equal(equation({ kind: 'mul', value: 2, then: { kind: 'sub', value: 3 } }, 10), '10 ×2 −3 = 17')
})

test('division gates split evenly on the best path', () => {
  let seen = 0
  for (let stage = 11; stage <= STAGE_COUNT; stage++) for (let seed = 1; seed <= 40; seed++) {
    const run = createRun(createStage(stage, { seed }))
    while (run.phase === 'run') {
      stepRun(run, 1 / 60, bestX(run))
      for (const event of run.events) if (event.type === 'gate' && run.stage.rows[event.row].options.some((op) => op.kind === 'div')) { seen += 1; assert.equal(event.before % 2, 0, `stage ${stage} seed ${seed}`) }
      run.events.length = 0
    }
  }
  assert.ok(seen > 10)
})

test('the result is settled the moment the boss appears', () => {
  for (const choose of [bestX, () => 4]) {
    const run = createRun(createStage(9, { seed: 3 })), log = []
    while (!run.result) { stepRun(run, 1 / 60, choose(run)); log.push(...run.events); run.events.length = 0 }
    const boss = log.find((event) => event.type === 'boss'), end = log.find((event) => event.type === 'end')
    assert.deepEqual({ type: 'end', ...boss.outcome }, end)
  }
})

test('two-step machines work left to right and packers reward an exact fit', () => {
  const op = { kind: 'mul', value: 2, then: { kind: 'sub', value: 3 } }
  assert.equal(applyOp(op, 10), 17)
  assert.equal(opLabel(op), '×2 −3')
  assert.deepEqual(packRobots(20, 5), { count: 25, left: 0, perfect: true, boxes: 4 })
  assert.deepEqual(packRobots(23, 5), { count: 20, left: 3, perfect: false, boxes: 4 })
  assert.equal(packRobots(4, 5).count, 4)
  // 다음이 5대 포장이면 +3보다 +2가 낫다.
  const pack = { type: 'pack', size: 5 }
  assert.ok(foresee({ kind: 'add', value: 2 }, 8, pack) > foresee({ kind: 'add', value: 3 }, 8, pack))
})

test('every packer follows a gate where the smaller number is the right answer', () => {
  let seen = 0
  for (let stage = 1; stage <= STAGE_COUNT; stage++) for (const seed of [1, 5, 9]) {
    const { rows } = createStage(stage, { seed })
    assert.ok(courseName(stage).length > 1)
    rows.forEach((row, i) => {
      if (row.type !== 'pack') return
      seen += 1
      assert.equal(rows[i - 1].type, 'gate')
      assert.ok(rows[i - 1].options.every((op) => op.kind === 'add'))
    })
  }
  assert.ok(seen > 40)
})

test('new robots slow the belt for the assembly arms', () => {
  const run = createRun(createStage(1, { easy: false, seed: 1 }))
  while (run.rowIndex === 0) stepRun(run, 1 / 60, 3)
  assert.ok(run.count > 1 && run.build > 0)
  for (let i = 0; i < 40; i++) stepRun(run, 1 / 60, 3)
  assert.ok(run.speedK < 0.6)
  for (let i = 0; i < 90; i++) stepRun(run, 1 / 60, 3)
  assert.equal(run.build, 0); assert.ok(run.speedK > 0.9)
})

test('lane mapping splits the track for two and three choices', () => {
  assert.deepEqual([gateIndex(-1), gateIndex(1)], [0, 1])
  assert.deepEqual([quizIndex(-4), quizIndex(0), quizIndex(4)], [0, 1, 2])
})

test('every stage is deterministic, well formed and winnable in both modes', () => {
  for (const easy of [true, false]) {
    for (let stage = 1; stage <= STAGE_COUNT; stage++) {
      for (const seed of [1, 2, 3]) {
        const data = createStage(stage, { easy, seed })
        assert.deepEqual(createStage(stage, { easy, seed }), data)
        assert.equal(data.rows[0].type, 'gate')
        assert.equal(data.rows.at(-1).type, 'gate')
        assert.ok(data.rows.at(-1).options.some((op) => op.kind === 'add' || op.kind === 'mul'))
        assert.ok(data.rows.filter((row) => row.type === 'gate' && row.options.every((op) => op.kind === 'sub' || op.kind === 'div')).length <= 1)
        for (const row of data.rows) {
          if (row.type === 'quiz') {
            assert.equal(new Set(row.quiz.choices).size, 3)
            assert.ok(row.quiz.choices.includes(row.quiz.answer))
          }
        }
        assert.ok(data.bossHp <= data.best && data.best <= MAX_COUNT)
        const run = play(data, bestX)
        assert.equal(run.result.win, true, `stage ${stage} seed ${seed}`)
        assert.equal(run.result.stars, 3)
        assert.ok(run.count <= data.best, `stage ${stage}: ${run.count} > ${data.best}`)
        assert.equal(run.result.goodPicks, run.result.picks)
      }
    }
  }
})

test('poor choices never drop below Ian alone and lose to the boss', () => {
  const data = createStage(6, { easy: false, seed: 4 })
  const run = play(data, (state) => -bestX(state) || 4)
  assert.ok(run.count >= 1)
  assert.equal(run.result.win, run.count >= data.bossHp)
  if (!run.result.win) assert.equal(run.result.stars, 0)
})

test('quizzes always have one right answer among three unique choices', () => {
  const rng = mulberry32(9)
  for (let tier = 0; tier < 4; tier++) for (let i = 0; i < 200; i++) {
    const quiz = makeQuiz(tier, rng)
    assert.equal(quiz.choices.filter((value) => value === quiz.answer).length, 1)
    assert.equal(new Set(quiz.choices).size, 3)
    assert.ok(quiz.choices.every((value) => value >= 0))
  }
})

test('holding the brake slows the run and releasing it speeds back up', () => {
  const stage = createStage(1, { easy: false, seed: 2 })
  const fast = createRun(stage), slow = createRun(stage)
  for (let i = 0; i < 120; i++) { stepRun(fast, 1 / 60, 0); stepRun(slow, 1 / 60, 0, true) }
  assert.ok(slow.z < fast.z * 0.5 && slow.z > 0, `${slow.z} vs ${fast.z}`)
  assert.equal(slow.braking, true)
  const before = slow.z
  for (let i = 0; i < 120; i++) stepRun(slow, 1 / 60, 0)
  assert.ok(slow.z - before > before && slow.braking === false)
})

test('stars reward staying close to the best possible squad', () => {
  assert.deepEqual([starsFor(20, 20), starsFor(13, 20), starsFor(8, 20)], [3, 2, 1])
})

test('progress is sanitized, unlocks in order and buys skins once', () => {
  const storage = { getItem: () => JSON.stringify({ stars: [3, 9, 'x'], coins: 80.7, skins: ['leaf', 'hack'], skin: 'hack', easy: false }) }
  const progress = readProgress(storage)
  assert.deepEqual(progress.stars.slice(0, 3), [3, 3, 0])
  assert.deepEqual([progress.coins, progress.skins, progress.skin, progress.easy], [80, ['basic', 'leaf'], 'basic', false])
  assert.equal(unlockedStage(progress), 3)
  assert.deepEqual(readProgress({ getItem: () => '{broken' }), defaultProgress())
  const after = recordResult(progress, 3, { stars: 2, coins: 50 })
  assert.deepEqual([after.stars[2], after.coins, progress.coins], [2, 130, 80])
  assert.equal(recordResult(after, 3, { stars: 1, coins: 0 }).stars[2], 2)
  const bought = buySkin(after, 'coral')
  assert.deepEqual([bought.coins, bought.skin, bought.skins.includes('coral')], [10, 'coral', true])
  assert.equal(buySkin(bought, 'gold'), bought)
  assert.equal(buySkin(bought, 'leaf').coins, 10)
  assert.equal(typeof SAVE_KEY, 'string')
})
