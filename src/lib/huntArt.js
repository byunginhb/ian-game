/** 일월오봉도 병풍, 민화풍 이무기, 신기전 화차. 색은 단청의 오방색만 쓴다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { CART_Y, H } from './missileShoot.js'

const TAU = Math.PI * 2
export const INK = '#1a1f33'
const GOLD = '#e0b454'

export function paintScreen(width, tall, unit) {
  const image = canvasOf(width * unit, tall * unit), c = image.getContext('2d'), random = seeded(8)
  c.scale(unit, unit)
  const sky = c.createLinearGradient(0, 0, 0, 470)
  sky.addColorStop(0, '#132a4c'); sky.addColorStop(0.6, '#1f5169'); sky.addColorStop(1, '#3a7f7c')
  c.fillStyle = sky; c.fillRect(0, 0, width, H)
  c.globalAlpha = 0.07; c.fillStyle = '#fff' // 비단 올
  for (let y = 0; y < H; y += 3) c.fillRect(0, y, width, 1)
  c.globalAlpha = 1
  const disc = (x, y, r, color, rim) => { c.fillStyle = rim; c.beginPath(); c.arc(x, y, r + 4, 0, TAU); c.fill(); c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill() }
  disc(width * 0.17, 92, 36, '#f7f3e4', '#b9c9d6'); disc(width * 0.83, 92, 36, '#d63a2b', '#f0b13c')
  // 구름 띠
  for (const [x, y, s] of [[0.34, 60, 1], [0.66, 128, 1.1], [0.08, 190, 0.9], [0.94, 214, 0.9]]) {
    c.lineWidth = 2
    for (const [dx, dy, r] of [[-46, 0, 13], [-24, -9, 18], [4, -5, 21], [30, 0, 16], [52, 4, 11]]) { c.beginPath(); c.arc(width * x + dx * s, y + dy * s, r * s, Math.PI * 0.95, TAU * 1.03); c.fillStyle = '#e9e2c81f'; c.fill(); c.strokeStyle = '#e9e2c866'; c.stroke() }
  }
  // 다섯 봉우리: 겹겹의 윤곽과 금빛 능선
  const peak = (cx, top, half, color, deep) => {
    const base = 520, points = [[cx - half, base], [cx - half * 0.8, top + (base - top) * 0.55], [cx - half * 0.42, top + (base - top) * 0.3], [cx - half * 0.2, top + 12], [cx, top], [cx + half * 0.22, top + 14], [cx + half * 0.45, top + (base - top) * 0.33], [cx + half * 0.78, top + (base - top) * 0.58], [cx + half, base]]
    const trace = (k) => { c.beginPath(); points.forEach(([x, y], i) => { const px = cx + (x - cx) * k, py = base + (y - base) * k; if (i) { const [qx, qy] = points[i - 1]; c.quadraticCurveTo(cx + (qx - cx) * k + (i % 2 ? 6 : -3), py - (py - (base + (qy - base) * k)) * 0.25, px, py) } else c.moveTo(px, py) }) }
    trace(1); const paint = c.createLinearGradient(0, top, 0, base); paint.addColorStop(0, color); paint.addColorStop(1, deep); c.fillStyle = paint; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke()
    for (const [k, alpha] of [[0.93, 0.8], [0.8, 0.4], [0.64, 0.3], [0.47, 0.22]]) { trace(k); c.strokeStyle = GOLD; c.globalAlpha = alpha; c.lineWidth = 1.6; c.stroke() }
    c.globalAlpha = 1
  }
  const w = width
  peak(w * 0.06, 296, w * 0.22, '#2f6d92', '#1d4a63'); peak(w * 0.94, 296, w * 0.22, '#2f6d92', '#1d4a63')
  peak(w * 0.27, 256, w * 0.23, '#338066', '#1f5650'); peak(w * 0.73, 256, w * 0.23, '#338066', '#1f5650'); peak(w * 0.5, 212, w * 0.27, '#2e6796', '#1f5561')
  for (const x of [0.385, 0.615]) { // 폭포
    c.fillStyle = '#dcecec'; c.beginPath(); c.moveTo(w * x - 5, 392); c.lineTo(w * x + 5, 392); c.lineTo(w * x + 11, 520); c.lineTo(w * x - 11, 520); c.fill()
    c.strokeStyle = '#6aa3b5'; c.lineWidth = 1.4; for (const d of [-4, 0, 4]) { c.beginPath(); c.moveTo(w * x + d * 0.6, 396); c.lineTo(w * x + d * 1.5, 518); c.stroke() }
  }
  // 비늘 모양 물결
  for (let row = 0; row < 5; row++) for (let i = -1; i < width / 38 + 1; i++) {
    const x = i * 38 + (row % 2) * 19, y = 500 + row * 14
    for (const [r, color] of [[22, '#e9f1ea'], [18.5, '#1f5f78'], [13, '#e9f1ea'], [11, '#2b7a8c'], [6, '#e9f1ea'], [4.4, '#1f5f78']]) { c.fillStyle = color; c.beginPath(); c.arc(x, y + 12, r, Math.PI, TAU); c.fill() }
  }
  // 붉은 줄기 소나무
  for (const side of [-1, 1]) {
    const x = side < 0 ? 14 : width - 14
    c.lineCap = 'round'
    for (const [color, lw] of [[INK, 17], ['#a8452f', 12]]) { c.strokeStyle = color; c.lineWidth = lw; c.beginPath(); c.moveTo(x, 560); c.bezierCurveTo(x - side * 14, 480, x + side * 12, 430, x - side * 10, 356); c.stroke(); c.lineWidth = lw * 0.5; c.beginPath(); c.moveTo(x - side * 4, 440); c.lineTo(x - side * 42, 402); c.stroke() }
    for (const [dx, dy, r] of [[-10, -218, 30], [-34, -168, 22], [14, -190, 25], [-2, -146, 20]]) { const px = x - side * -dx * 1, py = 560 + dy; c.fillStyle = INK; c.beginPath(); c.ellipse(px, py, r * 1.25 + 2, r * 0.72 + 2, 0, 0, TAU); c.fill(); c.fillStyle = '#2c6b46'; c.beginPath(); c.ellipse(px, py, r * 1.25, r * 0.72, 0, 0, TAU); c.fill(); c.strokeStyle = '#7fb069'; c.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; c.beginPath(); c.moveTo(px, py + r * 0.4); c.lineTo(px + Math.cos(a) * r * 1.1, py + r * 0.4 + Math.sin(a) * r * 0.9); c.stroke() } }
  }
  // 성벽
  const wall = CART_Y + 17
  c.fillStyle = '#cfc4a6'; c.fillRect(0, wall, width, tall - wall)
  for (let row = 0; row < (tall - wall) / 13; row++) for (let i = -1; i < width / 40 + 1; i++) { const x = i * 40 + (row % 2) * 20, y = wall + 6 + row * 13; c.fillStyle = ['#b9ad8e', '#c4b898', '#aea283'][Math.floor(random() * 3)]; c.beginPath(); c.roundRect(x + 1.5, y, 37, 11, 3); c.fill() }
  c.fillStyle = INK; c.fillRect(0, wall - 2, width, 3); c.fillStyle = '#b7322a'; c.fillRect(0, wall + 1, width, 5)
  for (let x = 0; x < width; x += 26) { c.fillStyle = ['#2f8f6f', GOLD, '#2e6796'][(x / 26) % 3]; c.fillRect(x + 4, wall + 1, 18, 5) }
  return image
}

const canvasFor = (size, unit, paint) => { const image = canvasOf(size * unit, size * unit), c = image.getContext('2d'); c.scale(unit, unit); c.translate(size / 2, size / 2); paint(c); return Object.assign(image, { size }) }

function segmentArt(c, kind, [main, belly, fin]) {
  const r = 18
  // 등지느러미
  c.fillStyle = INK; c.beginPath(); c.moveTo(-14, -12); c.quadraticCurveTo(-8, -32, 6, -30); c.quadraticCurveTo(0, -22, 12, -12); c.fill()
  c.fillStyle = fin; c.beginPath(); c.moveTo(-11, -13); c.quadraticCurveTo(-6, -27, 2, -27); c.quadraticCurveTo(-2, -20, 9, -12); c.fill()
  c.fillStyle = INK; c.beginPath(); c.arc(0, 0, r + 2.4, 0, TAU); c.fill()
  c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip()
  c.fillStyle = kind === 'armor' ? '#8b93a1' : kind === 'fire' ? '#b7322a' : main; c.fillRect(-r, -r, r * 2, r * 2)
  if (kind === 'scale' || kind === 'pearl') {
    c.strokeStyle = '#0000003a'; c.lineWidth = 1.6
    for (let row = -2; row < 2; row++) for (let i = -3; i < 4; i++) { const x = i * 11 + (row & 1) * 5.5, y = row * 8; c.beginPath(); c.arc(x, y, 6, 0, Math.PI); c.stroke() }
    c.fillStyle = belly; c.beginPath(); c.ellipse(0, r * 1.02, r * 1.2, r * 0.62, 0, 0, TAU); c.fill(); c.strokeStyle = '#0000002e'; for (let x = -14; x < 15; x += 7) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x, 20); c.stroke() }
  }
  if (kind === 'armor') { c.fillStyle = '#b9c0cb'; c.fillRect(-r, -r, r * 2, 10); c.fillStyle = '#5c6472'; for (const [x, y] of [[-10, -9], [10, -9], [-10, 9], [10, 9]]) { c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill() } c.fillRect(-r, -1.5, r * 2, 3) }
  if (kind === 'fire') { c.fillStyle = GOLD; c.fillRect(-r, -11, r * 2, 4); c.fillRect(-r, 8, r * 2, 4); c.fillStyle = '#fff3c4'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, k = i % 2 ? 2.6 : 7; c.lineTo(Math.cos(a) * k, Math.sin(a) * k) } c.fill() }
  c.fillStyle = '#ffffff40'; c.beginPath(); c.ellipse(-5, -10, 10, 4.5, -0.3, 0, TAU); c.fill()
  c.restore()
  if (kind === 'pearl') { const glow = c.createRadialGradient(-2, -3, 1, 0, 0, 10); glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.55, '#bff0ff'); glow.addColorStop(1, '#4fb4d8'); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, 11.4, 0, TAU); c.fill(); c.fillStyle = glow; c.beginPath(); c.arc(0, 0, 9.8, 0, TAU); c.fill() }
}

/** 민화 호랑이처럼 부리부리하고 어딘가 우스운 얼굴. 오른쪽을 본다. */
function headArt(c, [main, belly, fin], mood) {
  const line = (paint, lw = 3) => { c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; paint(); c.stroke() }
  const shape = (color, paint, lw) => { paint(); c.fillStyle = color; c.fill(); line(paint, lw) }
  // 불꽃 갈기
  for (let i = 0; i < 6; i++) { const a = 2.1 + i * 0.42, x = -10 + Math.cos(a) * 22, y = -2 + Math.sin(a) * 22; shape(i % 2 ? GOLD : fin, () => { c.beginPath(); c.moveTo(x - Math.sin(a) * 9, y + Math.cos(a) * 9); c.quadraticCurveTo(x + Math.cos(a) * 20 + 6, y + Math.sin(a) * 20, x + Math.cos(a) * 30, y + Math.sin(a) * 26); c.quadraticCurveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 16, x + Math.sin(a) * 9, y - Math.cos(a) * 9) }, 2.4) }
  // 아래턱
  const gape = mood === 'aim' ? 11 : mood === 'rage' ? 7 : 2
  shape(belly, () => { c.beginPath(); c.moveTo(-14, 14); c.quadraticCurveTo(8, 30 + gape, 36, 16 + gape); c.quadraticCurveTo(38, 9 + gape, 30, 8 + gape); c.lineTo(-6, 8) })
  if (gape > 4) { c.fillStyle = '#7d1420'; c.beginPath(); c.moveTo(0, 8); c.lineTo(34, 7); c.lineTo(31, 12 + gape); c.quadraticCurveTo(12, 20 + gape, 0, 14); c.fill(); if (mood === 'aim') { c.fillStyle = '#ffb52e'; c.beginPath(); c.arc(24, 13, 7, 0, TAU); c.fill(); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(24, 13, 3.4, 0, TAU); c.fill() } }
  // 얼굴
  shape(main, () => { c.beginPath(); c.moveTo(-26, 8); c.quadraticCurveTo(-32, -20, -8, -27); c.quadraticCurveTo(10, -30, 18, -14); c.quadraticCurveTo(36, -16, 42, -3); c.quadraticCurveTo(44, 8, 34, 10); c.quadraticCurveTo(10, 14, -4, 14); c.quadraticCurveTo(-20, 18, -26, 8) })
  c.strokeStyle = '#00000038'; c.lineWidth = 1.8; for (const [x, y] of [[-18, -8], [-19, 2], [-11, 7]]) { c.beginPath(); c.arc(x, y, 5.5, 0, Math.PI); c.stroke() }
  c.fillStyle = '#fffdf0'; for (const x of [6, 14, 22, 30]) { c.beginPath(); c.moveTo(x - 3, 11.6); c.lineTo(x + 3, 11); c.lineTo(x, 18); c.fill() }
  shape(fin, () => { c.beginPath(); c.ellipse(36, -7, 8.5, 7, 0.1, 0, TAU) }, 2.4); c.fillStyle = INK; c.beginPath(); c.arc(38.5, -5.5, 2.2, 0, TAU); c.fill()
  // 구름 눈썹과 왕방울 눈
  for (const [x, y, r] of [[-8, -15, 10], [13, -15, 8.4]]) {
    shape('#fffdf0', () => { c.beginPath(); c.arc(x, y, r, 0, TAU) }, 2.6)
    c.fillStyle = GOLD; c.beginPath(); c.arc(x + 1.5, y + 1, r * 0.62, 0, TAU); c.fill()
    c.fillStyle = INK; c.beginPath(); c.arc(x + 2.4, y + 1.4, r * 0.34, 0, TAU); c.fill()
  }
  for (const [x, y, k] of [[-10, -28, 1], [15, -26, 0.85]]) { c.strokeStyle = INK; c.lineWidth = 8 * k; c.lineCap = 'round'; c.beginPath(); const dip = mood === 'calm' ? 0 : 5; c.moveTo(x - 9 * k, y + (x < 0 ? -dip * 0.4 : dip)); c.lineTo(x + 9 * k, y + (x < 0 ? dip : -dip * 0.4)); c.stroke(); c.strokeStyle = belly; c.lineWidth = 4.4 * k; c.stroke() }
  // 수염
  line(() => { c.beginPath(); c.moveTo(34, 2); c.bezierCurveTo(48, 6, 40, 26, 52, 30) }, 2.6)
}

export function createImugiSprites(stage, look, unit) {
  return {
    segments: Object.fromEntries(['scale', 'armor', 'pearl', 'fire'].map((kind) => [kind, canvasFor(72, unit, (c) => segmentArt(c, kind, look))])),
    heads: Object.fromEntries(['calm', 'aim', 'rage'].map((mood) => [mood, canvasFor(132, unit, (c) => headArt(c, look, mood))])),
  }
}

/** (0,0)은 바퀴 가운데 바닥 근처. 화살 통이 하늘을 향한다. */
export function drawCart(c, { roll, lean, recoil, shield, time }) {
  c.save(); c.rotate(lean)
  c.save(); c.translate(0, recoil)
  c.fillStyle = INK; c.beginPath(); c.roundRect(-25, -38, 50, 36, 5); c.fill()
  c.fillStyle = '#b7322a'; c.beginPath(); c.roundRect(-23, -36, 46, 32, 4); c.fill(); c.fillStyle = GOLD; c.fillRect(-23, -24, 46, 3); c.fillRect(-23, -11, 46, 3)
  for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) { c.fillStyle = INK; c.beginPath(); c.arc(-17.5 + i * 7, -30 + row * 12.6, 2.5, 0, TAU); c.fill() }
  for (let i = 0; i < 6; i++) { const x = -17.5 + i * 7; c.fillStyle = '#e8dcb8'; c.fillRect(x - 1, -45, 2, 9); c.fillStyle = '#dfe5ea'; c.beginPath(); c.moveTo(x - 3, -44); c.lineTo(x, -51); c.lineTo(x + 3, -44); c.fill() }
  c.restore()
  c.fillStyle = INK; c.fillRect(-34, -8, 68, 7); c.fillStyle = '#a8703a'; c.fillRect(-33, -7, 66, 4.6)
  for (const x of [-25, 25]) {
    c.save(); c.translate(x, 2); c.rotate(roll)
    c.fillStyle = INK; c.beginPath(); c.arc(0, 0, 14.5, 0, TAU); c.fill(); c.fillStyle = '#c98f4e'; c.beginPath(); c.arc(0, 0, 12.4, 0, TAU); c.fill(); c.fillStyle = '#e9d9ae'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill()
    c.strokeStyle = '#8b5a2b'; c.lineWidth = 2.6; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; c.beginPath(); c.moveTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5); c.lineTo(-Math.cos(a) * 9.5, -Math.sin(a) * 9.5); c.stroke() }
    c.fillStyle = '#b7322a'; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill(); c.restore()
  }
  // 벙거지 쓴 꼬마 포수
  c.fillStyle = '#2e6796'; c.beginPath(); c.roundRect(-8, -14, 16, 13, 4); c.fill(); c.fillStyle = '#f6cda2'; c.beginPath(); c.arc(0, -18, 7.4, 0, TAU); c.fill()
  c.fillStyle = INK; c.beginPath(); c.arc(-2.8, -17.5, 1.2, 0, TAU); c.arc(2.8, -17.5, 1.2, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0, -23, 12, 2.6, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -24, 6.4, Math.PI, TAU); c.fill(); c.fillStyle = '#d63a2b'; c.beginPath(); c.arc(0, -31, 2.6, 0, TAU); c.fill()
  c.restore()
  if (shield) { c.strokeStyle = `rgba(191,240,255,${0.75 + 0.2 * Math.sin(time * 6)})`; c.lineWidth = 3.4; c.fillStyle = '#bff0ff26'; c.beginPath(); c.arc(0, -18, 45, 0, TAU); c.fill(); c.stroke() }
}

export function drawHuntItem(c, kind) {
  // 색실을 감은 한지 등
  c.fillStyle = INK; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill()
  c.fillStyle = { power: '#d63a2b', spread: '#2e6796', bomb: '#dda12a', shield: '#2f8f6f', heart: '#e27a93' }[kind]; c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.fill()
  c.strokeStyle = '#ffffff66'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.stroke()
  c.fillStyle = c.strokeStyle = '#fffdf0'; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'
  const arrow = (x, y, s) => { c.beginPath(); c.moveTo(x, y + 8 * s); c.lineTo(x, y - 6 * s); c.moveTo(x - 4 * s, y - 2 * s); c.lineTo(x, y - 7 * s); c.lineTo(x + 4 * s, y - 2 * s); c.stroke() }
  if (kind === 'power') { arrow(0, 0, 1.25) }
  if (kind === 'spread') { arrow(-6, 1, 0.75); arrow(0, -1, 0.95); arrow(6, 1, 0.75) }
  if (kind === 'bomb') { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, k = i % 2 ? 4 : 11; c.lineTo(Math.cos(a) * k, Math.sin(a) * k) } c.fill() }
  if (kind === 'shield') { c.beginPath(); c.moveTo(0, -9); c.lineTo(8, -6); c.quadraticCurveTo(8, 5, 0, 10); c.quadraticCurveTo(-8, 5, -8, -6); c.closePath(); c.fill() }
  if (kind === 'heart') { c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-14, -2, -6, -12, 0, -4); c.bezierCurveTo(6, -12, 14, -2, 0, 8); c.fill() }
}
