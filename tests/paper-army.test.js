import assert from 'node:assert/strict'
import { removeBackground } from '../src/pages/paperCutout.js'
import { sanitize } from '../api/origami.js'

const W = 60, H = 60
function scene(paint) {
  const px = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [r, g, b] = paint(x, y)
    px.set([r, g, b, 255], (y * W + x) * 4)
  }
  return px
}
const alpha = (px, x, y) => px[(y * W + x) * 4 + 3]
const inSquare = (x, y) => x >= 18 && x < 42 && y >= 18 && y < 42
// 살짝 얼룩덜룩한 나무색 책상
const desk = (x, y) => [180 + ((x * 7 + y * 3) % 9), 140 + ((x + y) % 7), 100 + ((x * 3) % 6)]

// 책상 위 빨간 색종이 + 작은 얼룩 하나
const px = scene((x, y) => (inSquare(x, y) ? [220, 30, 40] : x === 5 && y === 5 ? [10, 10, 10] : desk(x, y)))
assert.equal(removeBackground(px, W, H), true)
assert.equal(alpha(px, 0, 0), 0, '모서리 배경은 지워져야 함')
assert.equal(alpha(px, 50, 30), 0, '옆 배경은 지워져야 함')
assert.equal(alpha(px, 30, 30), 255, '작품 가운데는 남아야 함')
assert.equal(alpha(px, 5, 5), 0, '작은 얼룩은 지워져야 함')
assert.equal(alpha(px, 18, 30), 130, '경계는 반투명')

// 배경과 구분이 안 되는 사진은 손대지 않는다
const flat = scene(desk)
assert.equal(removeBackground(flat, W, H), false)
assert.equal(alpha(flat, 0, 0), 255)

// 서버가 모델의 이상한 답을 게임용 값으로 다듬는지
const s = sanitize({ name: '  ', element: '우주', energy: 999, power: -5, skill: 'abc', box: [900, 0, 100, 1000] })
assert.equal(s.element, '바람')
assert.deepEqual([s.energy, s.power, s.skill, s.defense, s.speed, s.luck], [100, 40, 60, 60, 60, 60])
assert.ok(s.defenseReason && s.speedReason && s.luckReason)
assert.deepEqual(s.box, [0, 0, 1000, 1000])
assert.equal(s.name, '이름 없는 용사')
const english = sanitize({ element: '물' }, true)
assert.equal(english.name, 'Mystery Hero')
assert.equal(english.element, '물')
assert.doesNotMatch(english.ultimate, /[가-힣]/)
assert.deepEqual(sanitize({ box: [100, 200, 800, 900] }).box, [100, 200, 800, 900])
assert.deepEqual(sanitize({ box: [300, 330, 300, 700] }).box, [0, 330, 1000, 700], '틀린 축만 전체로')

console.log('통과')

// 분할 모델 결과 다듬기: 흐릿한 찌꺼기와 작은 조각은 지우고 큰 덩어리만 남긴다
{
  const { keepMainParts } = await import('../src/pages/paperCutout.js')
  const w = 40, h = 40, px = new Uint8ClampedArray(w * h * 4)
  const set = (x0, y0, x1, y1, a) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px[(y * w + x) * 4 + 3] = a }
  set(10, 10, 30, 30, 255) // 주인공
  set(2, 2, 4, 4, 255)     // 작은 조각
  set(0, 30, 9, 40, 255)   // 옆에 같이 찍힌 조금 작은 장난감
  set(32, 32, 38, 38, 50)  // 흐릿한 찌꺼기
  assert.equal(keepMainParts(px, w, h), true)
  assert.deepEqual([px[(20 * w + 20) * 4 + 3], px[(3 * w + 3) * 4 + 3], px[(35 * w + 35) * 4 + 3], px[(35 * w + 4) * 4 + 3]], [255, 0, 0, 0])
  assert.equal(px[(10 * w + 10) * 4 + 3], 255, '모델 결과의 경계는 건드리지 않는다')
  assert.equal(keepMainParts(new Uint8ClampedArray(w * h * 4), w, h), false)
  console.log('다듬기 통과')
}

// 속성표: 모두 둘을 이기고 둘에게 지며, 서로 이기는 짝은 없고, 서버가 같은 속성을 받아들인다
{
  const { EL, MOVES, ULT_KIND } = await import('../src/pages/paperElements.js')
  const names = Object.keys(EL)
  const KINDS = ['shot', 'bolt', 'whip', 'sky', 'rain', 'sweep', 'erupt', 'swirl', 'dash']
  for (const n of names) {
    assert.equal(EL[n].beats.length, 2, n)
    for (const b of EL[n].beats) {
      assert.ok(EL[b] && b !== n, `${n}→${b}`)
      assert.ok(!EL[b].beats.includes(n), `${n}↔${b}`)
    }
    assert.equal(names.filter((m) => EL[m].beats.includes(n)).length, 2, `${n}에게 이기는 속성 수`)
    assert.equal(MOVES[n].length, 3, n)
    for (const [, kind] of MOVES[n]) assert.ok(KINDS.includes(kind), `${n} ${kind}`)
    assert.ok(KINDS.includes(ULT_KIND[n]) && ULT_KIND[n] !== 'dash', n)
    assert.equal(sanitize({ element: n }).element, n)
  }
}

// 레이스: 연습 병사 여섯이면 1등이 약 25초에 들어오고, 모두 등수를 받는다
{
  const { makeTrack, createRace, stepRace } = await import('../src/pages/paperRaceSim.js')
  const track = makeTrack()
  const stats = [[72, 60, 64, 78, 66, 70], [58, 70, 48, 92, 76, 62], [80, 62, 78, 55, 58, 66], [60, 74, 52, 84, 70, 74], [66, 76, 56, 80, 72, 64], [88, 58, 92, 42, 62, 68]]
    .map(([energy, power, defense, speed, skill, luck]) => ({ energy, power, defense, speed, skill, luck }))
  let seed = 7
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let k = 0; k < 30; k++) {
    const st = createRace(track, stats, rng)
    while (!st.done && st.t < 90) stepRace(st, 1 / 60)
    assert.ok(st.done && st.winTime > 21 && st.winTime < 30, `우승 시간 ${st.winTime}`)
    assert.deepEqual(st.racers.map((r) => r.place).sort(), [1, 2, 3, 4, 5, 6])
  }
}
