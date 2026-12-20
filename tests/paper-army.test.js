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
assert.deepEqual(sanitize({ box: [100, 200, 800, 900] }).box, [100, 200, 800, 900])
assert.deepEqual(sanitize({ box: [300, 330, 300, 700] }).box, [0, 330, 1000, 700], '틀린 축만 전체로')

console.log('통과')
