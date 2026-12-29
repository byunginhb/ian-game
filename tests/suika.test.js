import test from 'node:test'
import assert from 'node:assert/strict'
import { BOX, FRUITS, MAX_SHAKES, PUNCH_POINTS, STEP, WATERMELON, createSuika, mergePoints, readSnapshot } from '../src/lib/suika.js'
import { layoutStage } from '../src/lib/suikaStage.js'

function seeded(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const run = (game, seconds) => {
  const events = []
  for (let i = 0; i < seconds / STEP; i++) events.push(...game.step())
  return events
}
const deepestOverlap = (game) => {
  let worst = 0
  game.fruits.forEach((a, i) => {
    worst = Math.max(worst, a.r - a.x, a.x + a.r - BOX.width, a.y + a.r - BOX.height)
    game.fruits.slice(i + 1).forEach((b) => { worst = Math.max(worst, a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y)) })
  })
  return worst
}

test('같은 과일이 닿으면 다음 과일 하나가 되고 점수를 얻는다', () => {
  const game = createSuika({ random: seeded(1) })
  game.spawn(3, 180, 480); game.spawn(3, 255, 480)
  game.fruits[0].vx = 200
  const merges = run(game, 1).filter((event) => event.type === 'merge')
  assert.equal(merges.length, 1)
  assert.deepEqual(game.fruits.map((f) => f.level), [4])
  assert.equal(game.score, mergePoints(4))
  assert.equal(game.made[4], 1)
})

test('다른 과일은 합쳐지지 않고 쌓인다', () => {
  const game = createSuika({ random: seeded(2) })
  game.spawn(5, 210, 300); game.spawn(4, 214, 150)
  run(game, 3)
  assert.equal(game.fruits.length, 2)
  assert.equal(game.score, 0)
})

test('연달아 합치면 콤보만큼 점수가 커진다', () => {
  const game = createSuika({ random: seeded(3) })
  game.spawn(0, 180, 504); game.spawn(0, 211, 504); game.spawn(1, 210, 440)
  const merges = run(game, 1.5).filter((event) => event.type === 'merge')
  assert.deepEqual(merges.map(({ level, combo, points }) => [level, combo, points]), [[1, 1, 1], [2, 2, 6]])
})

test('따로따로 합친 것은 빨라도 콤보가 아니다', () => {
  const game = createSuika({ random: seeded(15) })
  game.spawn(0, 40, 504); game.spawn(0, 71, 504); run(game, 0.2)
  game.spawn(3, 300, 485); game.spawn(3, 369, 485)
  assert.deepEqual(run(game, 0.3).filter((event) => event.type === 'merge').map(({ combo }) => combo), [1])
})

test('수박 두 통이 만나면 화채가 되어 상자에서 사라진다', () => {
  const game = createSuika({ random: seeded(4) })
  game.spawn(WATERMELON, 105, 418); game.spawn(WATERMELON, 308, 418)
  const events = run(game, 1)
  assert.equal(events.filter((event) => event.type === 'punch').length, 1)
  assert.equal(game.fruits.length, 0)
  assert.equal(game.score, PUNCH_POINTS)
})

test('비탈에 닿은 과일은 미끄러지지 않고 구른다', () => {
  const game = createSuika({ random: seeded(5) })
  game.spawn(8, 90, 441); game.spawn(1, 118, 250)
  run(game, 1.2)
  assert.ok(Math.abs(game.fruits[1].angle) > 1, `angle ${game.fruits[1].angle}`)
})

test('꽉 찬 상자도 서로 파고들지 않고 조용히 멈춘다', () => {
  for (const seed of [11, 12, 13]) {
    const random = seeded(seed)
    const game = createSuika({ random })
    // 같은 과일끼리 만나지 않는 순서로 채워 순수한 쌓기 안정성만 본다.
    const levels = [9, 7, 8, 5, 6, 3, 4, 2, 1, 0]
    for (const level of levels) { game.spawn(level, 60 + random() * 300, -110); run(game, 0.8) }
    run(game, 4)
    assert.ok(deepestOverlap(game) < 2.5, `seed ${seed} overlap ${deepestOverlap(game)}`)
    const fastest = Math.max(...game.fruits.map((f) => Math.hypot(f.vx, f.vy)))
    assert.ok(fastest < 12, `seed ${seed} speed ${fastest}`)
  }
})

test('큰 과일이 태어나도 위에 얹힌 과일을 상자 밖으로 쏘아 올리지 않는다', () => {
  for (const level of [6, 8, 9]) {
    const game = createSuika({ random: seeded(14) })
    const { radius } = FRUITS[level], above = FRUITS[level - 1].radius
    const floor = BOX.height - radius, rest = floor - Math.sqrt((radius + above) ** 2 - radius ** 2)
    game.spawn(level, 210 - radius, floor); game.spawn(level, 210 + radius, floor)
    const top = game.spawn(level - 1, 210, rest)
    let highest = rest, merged = false
    for (let i = 0; i < 2 / STEP; i++) { merged ||= game.step().some((event) => event.type === 'merge'); highest = Math.min(highest, top.y) }
    assert.ok(merged)
    assert.ok(rest - highest < 140, `level ${level} 튀어 오른 높이 ${rest - highest}`)
  }
})

test('놓은 뒤 잠깐은 다시 놓을 수 없고, 벽 밖으로 나가지 않는다', () => {
  const game = createSuika({ random: seeded(6) })
  const level = game.current, upcoming = game.next
  const fruit = game.drop(-500)
  assert.ok(fruit.x >= FRUITS[level].radius)
  assert.equal(game.current, upcoming)
  assert.equal(game.drop(200), null)
  run(game, 0.5)
  assert.ok(game.drop(200))
})

test('넘친 채로 3초가 지나야 끝나고, 떨어지는 중인 과일은 세지 않는다', () => {
  const game = createSuika({ random: seeded(7) })
  for (const [level, y] of [[10, 418], [9, 226], [8, 58]]) game.spawn(level, 210, y)
  // 가운데로 세운 탑은 벽에 기대며 무너지므로 위쪽이 넘치도록 옆을 막는다.
  for (const f of game.fruits) f.x = 210
  let elapsed = 0
  while (!game.over && elapsed < 12) { game.fruits.forEach((f) => { f.x = 210; f.vx = 0 }); game.step(); elapsed += STEP }
  assert.ok(game.over)
  assert.ok(elapsed > 3.5, `elapsed ${elapsed}`)
  assert.equal(game.drop(100), null)
})

test('흔들기는 횟수를 쓰고 과일을 상자 안에 남긴다', () => {
  const game = createSuika({ random: seeded(8) })
  assert.equal(game.shake(), false, '빈 상자는 흔들지 않는다')
  for (const [level, x] of [[4, 60], [5, 160], [6, 280]]) game.spawn(level, x, 400)
  run(game, 1)
  const before = game.fruits.map((f) => f.x)
  assert.equal(game.shake(), true)
  assert.equal(game.shakes, 1)
  run(game, 2.5)
  assert.ok(game.fruits.some((f, i) => Math.abs(f.x - before[i]) > 3))
  assert.ok(deepestOverlap(game) < 2.5)
})

test('참외 이상을 만들면 흔들기를 하나 더 받되 최대치를 넘지 않는다', () => {
  const game = createSuika({ random: seeded(9) })
  for (let i = 0; i < 3; i++) { game.spawn(7, 126, 451); game.spawn(7, 262, 451); run(game, 0.4); game.fruits = [] }
  assert.equal(game.shakes, MAX_SHAKES)
})

test('저장한 판을 그대로 이어 할 수 있고 손상된 저장은 버린다', () => {
  const game = createSuika({ random: seeded(10) })
  for (let i = 0; i < 6; i++) { game.drop(60 + i * 60); run(game, 0.8) }
  const saved = JSON.parse(JSON.stringify(game.snapshot()))
  const resumed = createSuika({ snapshot: readSnapshot(saved) })
  assert.deepEqual(resumed.snapshot(), saved)
  for (const broken of [null, 'x', {}, { ...saved, score: -1 }, { ...saved, current: 9 }, { ...saved, fruits: [[99, 1, 1, 0]] }, { ...saved, fruits: [[1, null, 1, 0]] }, { ...saved, made: [] }]) assert.equal(readSnapshot(broken), null)
})

test('화채로 상자가 비어도 점수는 이어진다', () => {
  const empty = { ...createSuika({ random: seeded(16) }).snapshot(), fruits: [] }
  assert.equal(readSnapshot({ ...empty, score: 0 }), null)
  assert.equal(readSnapshot({ ...empty, score: 700 }).score, 700)
})

test('어떤 창 크기에서도 상자가 화면 안에 놀 만한 크기로 들어간다', () => {
  for (const [width, height] of [[375, 363], [412, 343], [500, 393], [320, 511], [390, 787], [844, 333], [768, 967], [1024, 711], [900, 900], [1440, 943], [2560, 1300]]) {
    const { scale, left, top } = layoutStage(width, height)
    const label = `${width}x${height}`
    assert.ok(scale * BOX.width >= 100, `${label} 상자 폭 ${scale * BOX.width}`)
    assert.ok(left >= 0 && left + BOX.width * scale <= width, label)
    assert.ok(top > 0 && top + BOX.height * scale <= height, label)
  }
})

test('봇이 아무렇게나 두어도 판이 끝까지 안전하게 진행된다', () => {
  const scores = [21, 22, 23, 24, 25].map((seed) => {
    const random = seeded(seed)
    const game = createSuika({ random })
    for (let i = 0; i < 400 && !game.over; i++) { game.drop(random() * BOX.width); run(game, 0.6) }
    assert.ok(game.fruits.every((f) => [f.x, f.y, f.angle].every(Number.isFinite)))
    assert.ok(game.over, '무작위 봇은 언젠가 넘친다')
    return game.score
  })
  assert.ok(Math.min(...scores) > 150, `scores ${scores}`)
})
