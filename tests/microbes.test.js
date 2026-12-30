import test from 'node:test'
import assert from 'node:assert/strict'
import { createWash, FIELD, FOAM_LIMIT, MICROBES, parseWash, reach, SECONDS, STAGES } from '../src/lib/microbeWash.js'
import { seeded } from '../src/lib/arcadeStage.js'

const DT = 1 / 120
/** 아이처럼 가까운 것부터 천천히 문지른다. speed: 초당 움직이는 거리(시야 반지름 200). */
function play(index, seed, speed = 300, rest = 0) {
  const wash = createWash(index, seeded(seed))
  let x = 0, y = 100, time = 0, pause = 0.6
  const seen = []
  while (wash.view().phase === 'play' && time < 40) {
    time += DT; pause -= DT
    if (pause <= 0) {
      const target = [...wash.germs].filter((germ) => !germ.lift).sort((a, b) => reach(a, x, y).distance - reach(b, x, y).distance)[0]
      if (target) {
        const wobble = target.rad * 0.7 + 6, tx = target.x + Math.sin(time * 21) * wobble, ty = target.y + Math.cos(time * 17) * wobble
        const d = Math.hypot(tx - x, ty - y) || 1, move = Math.min(d, speed * DT)
        x += (tx - x) / d * move; y += (ty - y) / d * move
        wash.drag(x, y)
      }
    }
    for (const event of wash.step(DT)) { seen.push(event); if (event.type === 'lifted') pause = rest }
  }
  return { wash, time, seen }
}

test('몇 번 톡 누르면 작은 미생물이 거품에 싸여 떨어진다', () => {
  const wash = createWash(0, seeded(3)), germ = wash.germs[0], before = wash.germs.length
  const events = []
  for (let i = 0; i < 3; i++) { wash.press(germ.x, germ.y); wash.release(); for (let t = 0; t < 0.6; t += DT) events.push(...wash.step(DT)) }
  assert.equal(wash.germs.length, before - 1)
  assert.deepEqual(events.filter((event) => event.type === 'lifted').map((event) => event.kind), [germ.kind])
})

test('문지르지 않으면 30초 뒤에 늦었다고 한 번만 알린다', () => {
  const wash = createWash(0, seeded(1)), events = []
  for (let t = 0; t < SECONDS + 3; t += DT) events.push(...wash.step(DT))
  assert.equal(events.filter((event) => event.type === 'late').length, 1)
  assert.equal(events.find((event) => event.type === 'late').remaining, 8)
  assert.equal(events.filter((event) => event.type === 'cleared').length, 0)
})

test('끈질긴 무리는 세 겹이고 거품이 모자라면 떨어지지 않는다', () => {
  const wash = createWash(2, seeded(5)), mat = wash.germs.find((germ) => germ.layers)
  wash.press(0, 0)
  for (let t = 0; t < 3; t += DT) wash.step(DT)
  assert.equal(mat.layers, 3)
  const { seen } = play(2, 5)
  assert.equal(seen.filter((event) => event.type === 'layer').length, 2)
  assert.equal(seen.filter((event) => event.type === 'lifted' && event.kind === 'mat').length, 1)
})

test('열여덟 단계 모두 느긋한 손놀림으로도 시간 안에 끝난다', () => {
  const slowest = []
  for (const stage of STAGES) {
    const times = [1, 2, 3, 4, 5].map((seed) => { const { wash, time } = play(stage.index, seed, 260, 0.35); return wash.view().phase === 'clear' ? time : 99 })
    slowest.push(times.sort((a, b) => a - b)[3])
  }
  if (process.env.SHOW) console.log(slowest.map((time) => time.toFixed(1)).join(' '))
  assert.ok(slowest.every((time) => time < SECONDS), slowest.join(' '))
  assert.ok(slowest.at(-1) > slowest[0] * 1.3)
})

test('아무리 빨리 흔들어도 거품 수와 자리는 한도 안이다', () => {
  const wash = createWash(17, seeded(9))
  for (let i = 0; i < 3000; i++) {
    wash.drag(Math.cos(i) * 190, Math.sin(i * 1.3) * 190); wash.step(DT)
    assert.ok(wash.foam.length <= FOAM_LIMIT)
    for (const thing of [...wash.foam, ...wash.germs]) assert.ok(Number.isFinite(thing.x) && Math.hypot(thing.x, thing.y) < FIELD + 60)
  }
})

test('단계마다 부위가 돌아가고 나오는 미생물은 모두 설명이 있다', () => {
  assert.equal(STAGES.length, 18)
  assert.deepEqual(STAGES.slice(6, 12).map((stage) => stage.part), [0, 1, 2, 3, 4, 5])
  assert.deepEqual(STAGES.filter((stage) => stage.mat).map((stage) => stage.index + 1), [3, 6, 9, 12, 15, 18])
  assert.deepEqual(new Set(STAGES.flatMap((stage) => stage.kinds)), new Set(Object.keys(MICROBES)))
  for (const microbe of Object.values(MICROBES)) assert.ok(microbe.name && microbe.fact)
})

test('깨진 저장값은 처음 상태로 읽는다', () => {
  const empty = parseWash({})
  assert.deepEqual(parseWash({ reached: 'x', seen: 3, spare: { a: 1 }, finished: 'yes' }), empty)
  assert.equal(parseWash({ reached: 99 }).reached, 17)
  assert.deepEqual(parseWash({ seen: ['ecoli', 'nope', 'ecoli'] }).seen, ['ecoli'])
})
