/** 그림일기 속 등장인물. 모두 crayon.js로 그린 손그림이다. 원점은 발밑이나 앉는 자리. */
import { canvasOf } from './arcadeStage.js'
import { crayonFrames, crayonTools, rub } from './crayon.js'
import { GROUND, H, WIRE } from './poopDodge.js'

const INK = '#2e2730', SKIN = '#ffcf9f', BROWN = '#8a5426'

function kid(c, pose) {
  const run = pose === 'a' ? 1 : pose === 'b' ? -1 : 0, hit = pose === 'hit'
  c.line([[-5, -20], [-6 - run * 7, -10], [-7 - run * 9, -1]], '#2f62c4', 6); c.line([[5, -20], [6 + run * 7, -10], [8 + run * 9, -1]], '#2f62c4', 6)
  c.line([[-12 - run * 9, 0], [-4 - run * 9, 0]], INK, 5); c.line([[5 + run * 9, 0], [14 + run * 9, 0]], INK, 5)
  c.line([[-8, -34], [-17, -27 + run * 5], [-21, -20 + run * 8]], SKIN, 4.5); c.line([[8, -34], [17, -27 - run * 5], [21, -20 - run * 8]], SKIN, 4.5)
  c.shape([[-8, -39], [8, -39], [12, -17], [-12, -17]], '#e8392f', { curved: false, width: 2.2 })
  c.line([[-9.5, -30], [9.5, -30]], '#fff4d8', 2.4)
  c.shape(c.oval(0, -52, 15, 14), SKIN, { width: 2.2 })
  c.fill([[-15, -52], [-15, -62], [-7, -68], [6, -68], [15, -62], [15, -52], [9, -59], [-9, -59]], '#2a2126', { curved: false, base: 0.95 })
  if (hit) { for (const x of [-6, 6]) { c.line([[x - 3, -55], [x + 3, -50]], INK, 1.8); c.line([[x + 3, -55], [x - 3, -50]], INK, 1.8) } c.line([[-5, -43], [-2, -45], [1, -43], [5, -45]], INK, 2) } else {
    c.dot(-5, -52, 1.9); c.dot(6, -52, 1.9); c.line([[-4, -46], [1, -43.5], [6, -46.5]], '#c62f22', 2)
    c.dot(-10, -47, 2.2, '#ff9d8c'); c.dot(11, -47, 2.2, '#ff9d8c')
  }
}

export function swirl(c, r, color = BROWN) {
  c.shape(c.oval(0, r * 0.48, r, r * 0.46), color, { width: Math.max(1.6, r * 0.12) })
  c.shape(c.oval(0, -r * 0.02, r * 0.72, r * 0.4), color, { width: Math.max(1.4, r * 0.11) })
  c.shape([[-r * 0.42, -r * 0.3], [-r * 0.2, -r * 0.72], [r * 0.18, -r * 1.02], [r * 0.12, -r * 0.7], [r * 0.44, -r * 0.34], [0, -r * 0.2]], color, { width: Math.max(1.4, r * 0.1) })
  if (r > 11) { c.dot(-r * 0.27, r * 0.3, r * 0.13, '#fff'); c.dot(r * 0.27, r * 0.3, r * 0.13, '#fff'); c.dot(-r * 0.25, r * 0.32, r * 0.07); c.dot(r * 0.29, r * 0.32, r * 0.07); c.line([[-r * 0.18, r * 0.56], [0, r * 0.66], [r * 0.18, r * 0.56]], INK, Math.max(1.2, r * 0.06)) }
}

const sparrow = (c) => {
  c.line([[13, -8], [24, -11]], '#7a4a22', 5)
  c.shape(c.oval(0, -11, 13, 10), '#b0713a', { width: 2 }); c.fill(c.oval(-3, -7, 7, 5), '#f3e3c4')
  c.line([[2, -13], [9, -9], [13, -10]], '#5f3818', 3); c.dot(-7, -14, 1.7); c.dot(-3.5, -9, 1.7, '#5f3818')
  c.shape([[-12, -14], [-19, -11], [-12, -9]], '#f5a21c', { curved: false, width: 1.5 })
  c.line([[-3, -2], [-3, 2]], INK, 1.6); c.line([[4, -2], [4, 2]], INK, 1.6)
}
const pigeon = (c) => {
  c.line([[17, -11], [33, -15]], '#6b7585', 8)
  c.shape(c.oval(2, -14, 19, 13), '#a4afbf', { width: 2.2 }); c.shape(c.oval(-14, -28, 9, 9), '#8492a8', { width: 2.2 })
  c.fill(c.oval(-11, -20, 7, 4), '#3fa374'); c.fill(c.oval(-10, -17, 7, 3), '#a56bb8')
  c.line([[-2, -17], [9, -10], [18, -13]], '#5d6778', 3.6); c.dot(-16, -29, 2.4, '#e8641e'); c.dot(-16, -29, 1.1)
  c.shape([[-22, -29], [-31, -26], [-22, -24]], '#4a4a52', { curved: false, width: 1.5 })
  c.line([[-3, -2], [-3, 3]], '#d8543c', 2); c.line([[6, -2], [6, 3]], '#d8543c', 2)
}
const cloudSeat = (c, w) => { c.shape([[-w, 6], [-w * 0.9, -7], [-w * 0.45, -9], [0, -12], [w * 0.5, -9], [w * 0.92, -6], [w, 7], [w * 0.4, 14], [-w * 0.4, 14]], '#dceaf6', { outline: '#5b86b8', width: 2.4 }) }
const goat = (c) => {
  for (const x of [-15, -7, 8, 16]) c.line([[x, -14], [x, 0]], '#e9e2d4', 4.5)
  c.shape(c.oval(0, -25, 24, 14), '#faf6ea', { width: 2.4 }); c.line([[23, -32], [31, -38]], '#e9e2d4', 5)
  c.shape(c.oval(-26, -42, 11, 9, 0.4), '#faf6ea', { width: 2.4 }); c.line([[-22, -50], [-17, -60], [-9, -61]], '#9a7a4e', 4.5); c.line([[-28, -50], [-26, -62], [-19, -67]], '#9a7a4e', 4.5)
  c.dot(-28, -43, 2); c.dot(-36, -40, 1.2); c.line([[-30, -34], [-32, -22]], '#cfc6b2', 4)
  cloudSeat(c, 34)
}
const cow = (c) => {
  c.shape([[-64, -92], [-54, -124], [0, -142], [54, -124], [64, -92], [42, -100], [21, -92], [0, -100], [-21, -92], [-42, -100]], '#ff6f61', { width: 2.8 })
  c.fill([[-21, -92], [-18, -138], [18, -138], [21, -92], [0, -100]], '#ffe14d', { base: 0.6 })
  for (const x of [-62, -21, 21, 62]) c.line([[x, -92], [x * 0.3, -46]], '#5a5560', 1.6)
  for (const x of [-22, -12, 14, 24]) c.line([[x, -16], [x + (x > 0 ? 3 : -3), 2]], '#fff', 6)
  c.shape(c.oval(0, -28, 35, 19), '#ffffff', { width: 2.6 }); c.fill(c.oval(12, -33, 11, 8), '#322c33'); c.fill(c.oval(-10, -22, 8, 7), '#322c33')
  c.fill(c.oval(6, -10, 8, 5), '#ffb1bb'); c.line([[34, -34], [44, -26], [43, -14]], '#322c33', 2.6)
  c.shape(c.oval(-37, -40, 14, 13), '#ffffff', { width: 2.6 }); c.shape(c.oval(-41, -33, 10, 6.5), '#ffb1bb', { width: 2 })
  c.dot(-44, -33, 1.4); c.dot(-38, -33, 1.4); c.dot(-41, -43, 2.1); c.dot(-32, -43, 2.1); c.line([[-46, -51], [-51, -58]], '#d9c08a', 4); c.line([[-29, -52], [-25, -59]], '#d9c08a', 4)
}
const elephant = (c) => {
  for (const [x, y, color] of [[-46, -152, '#ff5d5d'], [-14, -170, '#ffd23f'], [20, -168, '#4fb5ff'], [50, -148, '#7ed068']]) { c.line([[x, y + 20], [x * 0.2, -74]], '#5a5560', 1.6); c.shape(c.oval(x, y, 20, 24), color, { width: 2.4 }); c.line([[x - 9, y - 10], [x - 5, y - 15]], '#ffffff', 3.5) }
  for (const x of [-30, -12, 20, 38]) { c.line([[x, -24], [x, 0]], '#93a0b5', 14) }
  c.shape(c.oval(6, -42, 50, 33), '#a5b2c7', { width: 3 }); c.line([[55, -46], [66, -34]], '#7d8aa1', 3.5)
  c.shape(c.oval(-42, -56, 27, 25), '#a5b2c7', { width: 3 }); c.shape(c.oval(-24, -58, 17, 22), '#c8a4bd', { width: 2.8 })
  c.line([[-62, -50], [-76, -36], [-78, -16], [-88, -12]], '#7d8aa1', 14); c.line([[-62, -50], [-76, -36], [-78, -16], [-88, -12]], '#a5b2c7', 9)
  c.dot(-52, -60, 2.8); c.line([[-58, -44], [-66, -38]], '#fff8e4', 5); c.dot(-46, -48, 3.4, '#ff9d9d')
}
const umbrella = (c) => {
  c.line([[0, -34], [0, 16]], '#7a4a22', 3); c.line([[0, 16], [4, 21], [9, 17]], '#7a4a22', 3)
  c.shape([[-44, -26], [-36, -48], [-16, -62], [0, -66], [16, -62], [36, -48], [44, -26], [30, -31], [15, -25], [0, -31], [-15, -25], [-30, -31]], '#ffd92e', { width: 2.8 })
  for (const x of [-15, 15]) c.line([[x, -26], [x * 0.7, -48], [0, -65]], '#d99a12', 1.8)
}
const tissue = (c) => {
  c.shape([[4, -14], [24, -12], [22, 6], [13, 4], [6, 8]], '#ffffff', { curved: false, width: 2 })
  c.shape(c.oval(-2, -6, 14, 14), '#ffffff', { width: 2.4 }); c.shape(c.oval(-2, -6, 4.6, 5), '#c99a62', { width: 1.8 }); c.line([[-10, -6], [-2, -14], [6, -7]], '#b9c8d8', 1.6)
}
export const paintShirt = (c, color = '#e8392f') => { c.shape([[-7, -14], [7, -14], [17, -7], [12, 0], [9, -3], [9, 13], [-9, 13], [-9, -3], [-12, 0], [-17, -7]], color, { curved: false, width: 2.4 }); c.line([[-9, 2], [9, 2]], '#fff4d8', 2.6); c.line([[-5, -14], [0, -9], [5, -14]], INK, 2) }

export function createSprites(unit) {
  const make = (w, h, ox, oy, paint) => crayonFrames(w, h, ox, oy, unit, paint)
  const poop = (r, color) => make(r * 2.8, r * 2.8, r * 1.4, r * 1.6, (c) => swirl(c, r, color))
  return {
    kid: Object.fromEntries(['stand', 'a', 'b', 'hit'].map((pose) => [pose, make(66, 80, 33, 74, (c) => kid(c, pose))])),
    sparrow: make(58, 40, 26, 32, sparrow), pigeon: make(78, 58, 38, 48, pigeon), goat: make(96, 96, 48, 76, goat), cow: make(150, 164, 76, 152, cow), elephant: make(190, 210, 104, 200, elephant),
    poops: { sparrow: poop(9, '#a86a30'), pigeon: poop(14, '#8a5426'), goat: make(18, 18, 9, 9, (c) => c.shape(c.oval(0, 0, 6.6, 6), '#54341c', { width: 1.8 })), cow: poop(23, '#7b4a1f'), elephant: poop(46, '#8f5a2a') },
    umbrella: make(100, 96, 50, 70, umbrella), tissue: make(48, 40, 20, 24, tissue), shirt: make(42, 36, 21, 18, (c) => paintShirt(c)),
    splat: make(60, 26, 30, 18, (c) => { c.fill(c.oval(0, 0, 22, 6), BROWN); for (const [x, y] of [[-26, -4], [-15, -12], [12, -11], [25, -5]]) c.dot(x, y, 3, BROWN) }),
  }
}

/** 하늘, 해님, 집, 전봇대. 한 번만 그려 둔다. */
export function paintPage(width, unit) {
  const image = canvasOf(width * unit, H * unit), ctx = image.getContext('2d')
  ctx.scale(unit, unit)
  const c = crayonTools(ctx, 21)
  c.fill([[0, 0], [width, 0], [width, 330], [0, 330]], '#a9d8f5', { curved: false, base: 0.38, gap: 6, wide: 7.5, angle: -0.16 })
  c.fill([[0, 330], [width, 330], [width, 420], [0, 420]], '#cdeaf7', { curved: false, base: 0.3, gap: 7, wide: 6, angle: -0.16 })
  // 모서리에 걸친 해님
  c.shape(c.oval(width - 26, 28, 48, 46), '#ffb52e', { outline: '#e8641e', width: 3 })
  for (let i = 0; i < 7; i++) { const a = 1.45 + i * 0.32; c.line([[width - 26 + Math.cos(a) * 58, 28 + Math.sin(a) * 56], [width - 26 + Math.cos(a) * 80, 28 + Math.sin(a) * 78]], '#f08a1d', 4.5) }
  c.dot(width - 42, 28, 3.2); c.dot(width - 18, 26, 3.2); c.line([[width - 42, 42], [width - 30, 50], [width - 17, 41]], '#c62f22', 3)
  for (const [x, y, s] of [[width * 0.2, 218, 1], [width * 0.66, 262, 0.8], ...(width > 560 ? [[width * 0.44, 196, 1.1]] : [])]) c.shape([[x - 42 * s, y + 8], [x - 34 * s, y - 12 * s], [x - 10 * s, y - 24 * s], [x + 16 * s, y - 18 * s], [x + 40 * s, y - 6 * s], [x + 42 * s, y + 10], [x, y + 14]], '#ffffff', { outline: '#7fb0d8', width: 2.4 })
  // 언덕과 집들
  c.fill([[-20, 470], [width * 0.18, 418], [width * 0.44, 446], [width * 0.72, 410], [width + 20, 452], [width + 20, 520], [-20, 520]], '#a7dc84', { angle: -0.3 })
  const homes = [['#ff8a5c', '#d8432f'], ['#ffe08a', '#3f77c9'], ['#d3b6ec', '#7a4fa8'], ['#aee3dd', '#e08a1e']]
  for (let i = 0; i * 190 + 40 < width; i++) {
    const x = 34 + i * 190, [wall, roof] = homes[i % 4]
    c.shape([[x, 500], [x, 436], [x + 66, 436], [x + 66, 500]], wall, { curved: false }); c.shape([[x - 10, 438], [x + 33, 398], [x + 76, 438]], roof, { curved: false })
    c.shape([[x + 9, 463], [x + 9, 447], [x + 26, 447], [x + 26, 463]], '#dff3ff', { curved: false, width: 2 }); c.line([[x + 17, 447], [x + 17, 463]], INK, 1.6); c.shape([[x + 38, 500], [x + 38, 464], [x + 55, 464], [x + 55, 500]], '#a56b36', { curved: false, width: 2 })
    const tx = x + 124
    c.line([[tx, 500], [tx + 1, 456]], '#8a5a33', 9); c.shape(c.oval(tx, 436, 28, 28, 0, 9), '#58b154', { outline: '#2c7a35' }); for (const [dx, dy] of [[-10, -6], [9, 2], [-2, 12]]) c.dot(tx + dx, 436 + dy, 3.6, '#e8392f')
  }
  // 땅
  c.fill([[0, GROUND - 6], [width, GROUND - 4], [width, H], [0, H]], '#e5b878', { curved: false, base: 0.55, angle: 0.06, gap: 5, wide: 6 })
  c.line(Array.from({ length: 14 }, (_, i) => [(i / 13) * width, GROUND - 4]), '#5da645', 7)
  for (let x = 10; x < width; x += 26) c.line([[x, GROUND - 6], [x + 3, GROUND - 14]], '#3f8f3a', 2.6)
  for (let x = 30; x < width; x += 84) { c.line([[x, GROUND + 26], [x + 15, GROUND + 25]], '#b98544', 3); c.dot(x + 44, GROUND + 38, 2.4, '#b98544') }
  // 전봇대와 전깃줄
  for (const x of [12, width - 12]) { c.line([[x, GROUND - 4], [x, WIRE - 34]], '#8d7a68', 10); c.line([[x - 24, WIRE - 16], [x + 24, WIRE - 16]], '#6f5d4c', 6); c.dot(x, WIRE - 8, 4.4, '#4b5a6b') }
  c.line([[0, WIRE + 1], [width * 0.25, WIRE + 4], [width * 0.5, WIRE + 5], [width * 0.75, WIRE + 4], [width, WIRE + 1]], '#3a3a44', 2.8)
  rub(ctx, image.width, image.height, 0.62)
  return image
}
