/** 가게 앞면을 납작하게 그린다. 무대가 이 그림을 비스듬히 눕혀 벽에 붙인다. */
import { FLOOR_H, SHOPS } from './stackTower.js'
import { canvasOf } from './arcadeStage.js'

export const SIGN_FONT = '"Do Hyeon", "Apple SD Gothic Neo", sans-serif'
const TAU = Math.PI * 2
const SIGN_H = 17

const box = (c, color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h) }
const dot = (c, color, x, y, r) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill() }
const line = (c, color, width, ...points) => {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'
  c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke()
}
const person = (c, x, y, shirt, hair = '#33251d') => { dot(c, '#f2c49b', x, y - 11, 3.2); c.fillStyle = hair; c.beginPath(); c.arc(x, y - 12, 3.4, Math.PI, TAU); c.fill(); c.fillStyle = shirt; c.beginPath(); c.roundRect(x - 3.6, y - 8, 7.2, 9, 2.4); c.fill() }

/** 창 안 풍경. (0,0)은 창 아래 가운데, 폭 약 40·높이 24. */
const INSIDE = {
  snack: (c) => { box(c, '#c98b4c', -20, -7, 40, 7); box(c, '#b7bec4', -15, -10, 30, 4); for (let i = -12; i < 14; i += 5) dot(c, i % 2 ? '#e33b24' : '#ff6a45', i, -10, 2.4); person(c, 13, -9, '#ffffff'); line(c, '#ffffffb0', 1.2, [-9, -14], [-7, -18], [-9, -21]); line(c, '#ffffffb0', 1.2, [0, -14], [2, -18], [0, -21]) },
  taekwondo: (c) => { box(c, '#3e78c9', -20, -3, 40, 3); person(c, -8, -4, '#ffffff'); line(c, '#ffffff', 3, [-7, -7], [2, -13]); line(c, '#ffffff', 3, [-9, -4], [-10, 0]); box(c, '#111', -12, -8, 8, 1.6); box(c, '#caa06a', 7, -16, 9, 7); line(c, '#8a6333', 0.8, [11.5, -16], [11.5, -9]) },
  piano: (c) => { box(c, '#15161a', -16, -16, 24, 16); box(c, '#ffffff', -14, -8, 20, 3); for (let i = -12; i < 5; i += 3) box(c, '#111', i, -8, 1.2, 1.8); person(c, 14, -3, '#e8545f', '#55331c'); dot(c, '#15161a', -8, -20, 1.6); line(c, '#15161a', 0.9, [-6.6, -20], [-6.6, -25]) },
  bakery: (c) => { box(c, '#a8683a', -20, -13, 40, 2); box(c, '#a8683a', -20, -4, 40, 4); for (const [x, y] of [[-14, -14], [-5, -14], [5, -14], [14, -14], [-11, -5], [0, -5], [11, -5]]) { c.fillStyle = '#e2a04a'; c.beginPath(); c.ellipse(x, y, 4.2, 3, 0, Math.PI, TAU); c.fill(); line(c, '#b06d26', 0.7, [x - 1.5, y - 2.6], [x - 0.5, y - 0.8]) } },
  stationery: (c) => { ['#ef4136', '#ffc61a', '#1f9d55', '#2a62c9', '#f27ab0'].forEach((color, i) => { box(c, color, -18 + i * 8, -15, 3.4, 13); c.fillStyle = '#f6dcb3'; c.beginPath(); c.moveTo(-18 + i * 8, -15); c.lineTo(-14.6 + i * 8, -15); c.lineTo(-16.3 + i * 8, -20); c.fill() }); box(c, '#a56b36', -20, -4, 40, 4) },
  hair: (c) => { c.fillStyle = '#dff1f7'; c.beginPath(); c.ellipse(-8, -14, 7, 9, 0, 0, TAU); c.fill(); person(c, -8, -4, '#8bd0c4', '#c23b20'); person(c, 6, -2, '#2b2b33'); line(c, '#66707a', 1.4, [10, -12], [16, -17]); line(c, '#66707a', 1.4, [10, -16], [16, -11]) },
  dentist: (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-9, -19); c.quadraticCurveTo(0, -24, 9, -19); c.quadraticCurveTo(12, -11, 6, -2); c.quadraticCurveTo(4, 0, 2.5, -7); c.quadraticCurveTo(0, -10, -2.5, -7); c.quadraticCurveTo(-4, 0, -6, -2); c.quadraticCurveTo(-12, -11, -9, -19); c.fill(); line(c, '#2a3b47', 1, [-3, -13], [0, -11], [3, -13]); dot(c, '#2a3b47', -3, -16, 0.9); dot(c, '#2a3b47', 3, -16, 0.9) },
  comics: (c) => { for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) box(c, ['#e23d3d', '#ffc61a', '#2a62c9', '#39a55b', '#f4f0e4'][(i * 3 + row * 2) % 5], -19 + i * 4.3, -22 + row * 10, 3.4, 8); person(c, 9, -1, '#ff7a1a'); box(c, '#fff', 4, -6, 9, 4) },
  flowers: (c) => { [['#f0506e', -14], ['#ffd23f', -5], ['#ffffff', 5], ['#f58ec0', 14]].forEach(([color, x], i) => { line(c, '#2f8b4a', 1.4, [x, -5], [x, -13 - (i % 2) * 3]); for (let k = 0; k < 5; k++) dot(c, color, x + Math.cos(k * 1.257) * 2.7, -15 - (i % 2) * 3 + Math.sin(k * 1.257) * 2.7, 2.1); dot(c, '#a35b13', x, -15 - (i % 2) * 3, 1.5); box(c, '#b7603a', x - 3.5, -6, 7, 6) }) },
  glasses: (c) => { for (const x of [-7.5, 7.5]) { dot(c, '#bfe6f5', x, -11, 5.8); c.strokeStyle = '#1b1d25'; c.lineWidth = 2; c.beginPath(); c.arc(x, -11, 5.8, 0, TAU); c.stroke() } line(c, '#1b1d25', 2, [-1.8, -12], [1.8, -12]); line(c, '#1b1d25', 2, [-13.3, -12], [-18, -15]); line(c, '#1b1d25', 2, [13.3, -12], [18, -15]) },
  pool: (c) => { box(c, '#38b8e8', -22, -14, 44, 14); for (let y = -10; y < 0; y += 5) line(c, '#c9f1ff', 1, [-20, y], [-14, y - 1.6], [-8, y], [-2, y - 1.6], [4, y], [10, y - 1.6], [16, y], [20, y - 1]); dot(c, '#f2c49b', -4, -14, 3.4); c.fillStyle = '#e8353f'; c.beginPath(); c.arc(-4, -15, 3.6, Math.PI, TAU); c.fill(); line(c, '#f2c49b', 2.2, [-1, -13], [6, -18], [9, -13]) },
  books: (c) => { for (let i = 0; i < 11; i++) box(c, ['#823a2f', '#d9b24a', '#2f5d8a', '#5c7c3e', '#efe6d2'][(i * 2) % 5], -20 + i * 3.7, -20 + (i % 3), 3, 12 - (i % 3)); box(c, '#7a4b28', -21, -8, 42, 2); person(c, -8, 0, '#5c2f7d', '#dadada') },
  cat: (c) => { for (const [x, color] of [[-10, '#e59545'], [9, '#4b4b55']]) { c.fillStyle = color; c.beginPath(); c.ellipse(x, -4, 6, 5, 0, 0, TAU); c.fill(); dot(c, color, x, -11, 4.6); c.beginPath(); c.moveTo(x - 4.4, -12); c.lineTo(x - 3.6, -18); c.lineTo(x - 0.6, -14.5); c.moveTo(x + 4.4, -12); c.lineTo(x + 3.6, -18); c.lineTo(x + 0.6, -14.5); c.fill(); dot(c, '#fff8d0', x - 1.7, -11.4, 1); dot(c, '#fff8d0', x + 1.7, -11.4, 1); line(c, color, 2, [x + 5, -3], [x + 9, -7]) } },
  bikes: (c) => { for (const x of [-9, 9]) { c.strokeStyle = '#23262e'; c.lineWidth = 1.8; c.beginPath(); c.arc(x, -7, 6, 0, TAU); c.stroke(); dot(c, '#23262e', x, -7, 1.2) } line(c, '#e23d3d', 2, [-9, -7], [-4, -15], [5, -15], [9, -7]); line(c, '#e23d3d', 2, [-4, -15], [0, -7], [5, -15]); line(c, '#23262e', 1.6, [5, -15], [4, -19], [8, -20]); line(c, '#23262e', 2.4, [-6.5, -16.5], [-2, -16.5]) },
}

/** 벽 한 면을 굽는다. side가 'left'면 간판이 달린 앞면, 'right'면 실외기가 달린 옆면. */
export function paintWall(shopIndex, side, width, unit) {
  const shop = SHOPS[shopIndex], image = canvasOf(width * unit, FLOOR_H * unit), c = image.getContext('2d')
  c.scale(unit, unit)
  const front = side === 'left'
  box(c, front ? '#eef0ea' : '#c9d0d0', 0, 0, width, FLOOR_H)
  // 작은 타일 줄눈
  c.fillStyle = front ? '#d7dcd6' : '#b5bdbe'
  for (let y = 4; y < FLOOR_H; y += 5) c.fillRect(0, y, width, 0.6)
  box(c, front ? '#b9beb6' : '#99a2a4', 0, FLOOR_H - 3, width, 3)

  const windowTop = front ? SIGN_H + 3 : 10, windowH = FLOOR_H - windowTop - 5
  const bays = Math.max(1, Math.round(width / (front ? 50 : 40))), bay = width / bays
  for (let i = 0; i < bays; i++) {
    const w = bay - (front ? 7 : 13), x = i * bay + (bay - w) / 2
    if (w < 5) continue
    c.save()
    box(c, front ? '#3c4650' : '#555f68', x - 1.6, windowTop - 1.6, w + 3.2, windowH + 3.2)
    c.beginPath(); c.rect(x, windowTop, w, windowH); c.clip()
    const glow = c.createLinearGradient(0, windowTop, 0, windowTop + windowH)
    glow.addColorStop(0, front ? '#fff3cd' : '#8fb7c9'); glow.addColorStop(1, front ? '#ffdf97' : '#c8dfe4')
    c.fillStyle = glow; c.fillRect(x, windowTop, w, windowH)
    if (front && w > 20) { c.translate(x + w / 2, windowTop + windowH); INSIDE[shop.icon](c, i) }
    else if (!front) { c.fillStyle = '#ffffff66'; c.beginPath(); c.moveTo(x + w * 0.2, windowTop + windowH); c.lineTo(x + w * 0.5, windowTop); c.lineTo(x + w * 0.72, windowTop); c.lineTo(x + w * 0.42, windowTop + windowH); c.fill() }
    c.restore()
    if (!front) box(c, '#555f68', x + w / 2 - 0.7, windowTop, 1.4, windowH)
  }
  if (front) {
    box(c, shop.sign, 0, 1.5, width, SIGN_H)
    box(c, '#0000002e', 0, SIGN_H, width, 1.8)
    box(c, '#ffffff50', 0, 1.5, width, 1.2)
    c.fillStyle = shop.ink; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = `15px ${SIGN_FONT}`
    const room = width - 8, wide = c.measureText(shop.name).width
    c.save(); c.translate(width / 2, 1.5 + SIGN_H / 2 + 0.8); c.scale(Math.min(1.12, room / wide), Math.min(1, (room / wide) * 1.5)); c.fillText(shop.name, 0, 0); c.restore()
  } else if (width > 44) {
    // 한국 상가 옆벽의 실외기와 돌출 간판
    for (let i = 0; i < bays; i += 2) { const x = i * bay + bay - 6; box(c, '#e9ecec', x - 6, FLOOR_H - 17, 13, 11); dot(c, '#8c979b', x - 0.5, FLOOR_H - 11.5, 4); dot(c, '#c4cccd', x - 0.5, FLOOR_H - 11.5, 1.4); box(c, '#7f898c', x - 7, FLOOR_H - 6, 15, 1.6) }
    box(c, shop.sign, 3, 4, 7, 32); box(c, '#ffffff66', 3, 4, 1.2, 32)
  }
  return image
}
