/** 천, 펠트, 단추, 실. 모든 가장자리에는 바느질 자국이 있다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { SKIES } from './starRescue.js'

const TAU = Math.PI * 2
export const THREAD = '#f6ecd2'
export const STAR_COLORS = ['#f2b632', '#ef7d57', '#7cc6a4', '#f4e3b2']
const BUTTONS = ['#d94f45', '#3f9a8c', '#e9a83a', '#e7e0cf', '#7a6cb8']

function tint(hex, by) { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map((s) => Math.max(0, Math.min(255, ((n >> s) & 255) + by))).join(',')})` }

/** 굵은 모직 짜임 한 조각 */
function weave(base) {
  const tile = canvasOf(48, 48), c = tile.getContext('2d'), random = seeded(17)
  c.fillStyle = base; c.fillRect(0, 0, 48, 48)
  for (let y = 0; y < 48; y += 4) for (let x = 0; x < 48; x += 4) { const over = (x + y) % 8 === 0; c.fillStyle = tint(base, (over ? 11 : -7) + (random() - 0.5) * 11); c.beginPath(); c.roundRect(x + 0.3, y + 0.3, 3.5, 3.5, 1.2); c.fill() }
  return tile
}

export function paintCloth(width, height, dpr, field) {
  const image = canvasOf(width * dpr, height * dpr), c = image.getContext('2d'), random = seeded(3)
  c.scale(dpr, dpr)
  c.fillStyle = c.createPattern(weave('#2c3f77'), 'repeat'); c.fillRect(0, 0, width, height)
  const vignette = c.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.2, width / 2, height / 2, Math.max(width, height) * 0.72)
  vignette.addColorStop(0, '#5a6fb800'); vignette.addColorStop(1, '#0d1538b0'); c.fillStyle = vignette; c.fillRect(0, 0, width, height)
  // 십자수로 놓은 먼 별
  c.lineCap = 'round'
  for (let i = 0; i < (width * height) / 5200; i++) { const x = random() * width, y = random() * height, s = 1.4 + random() * 2; c.strokeStyle = ['#c8d3f2', '#f2d58a', '#9fb4ea'][i % 3]; c.globalAlpha = 0.3 + random() * 0.4; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.stroke() }
  c.globalAlpha = 1
  // 천의 솔기
  const { x, y, w, h } = field
  c.strokeStyle = '#121b45'; c.lineWidth = 5; c.beginPath(); c.roundRect(x + 6, y + 6, w - 12, h - 12, 20); c.stroke()
  c.strokeStyle = '#d9a441'; c.lineWidth = 2.6; c.setLineDash([11, 7]); c.beginPath(); c.roundRect(x + 11, y + 11, w - 22, h - 22, 16); c.stroke(); c.setLineDash([])
  return image
}

export function stitch(c, points, { color = THREAD, width = 3.4, dash = [10, 6], closed = false } = {}) {
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash(dash)
  const trace = (dx, dy) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy))); if (closed) c.closePath() }
  trace(0.8, 1.8); c.strokeStyle = '#0a103080'; c.lineWidth = width; c.stroke(); trace(0, 0); c.strokeStyle = color; c.stroke()
  c.restore()
}

function smoothPath(c, points, sharp) {
  c.beginPath()
  if (sharp) { points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); return }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  c.moveTo(...mid(points.at(-1), points[0]))
  points.forEach((point, i) => c.quadraticCurveTo(...point, ...mid(point, points[(i + 1) % points.length])))
  c.closePath()
}
function figurePath(c, sky, at) {
  if (sky.tube) { c.beginPath(); for (const [a, b] of sky.lines) { c.moveTo(...at(sky.stars[a])); c.lineTo(...at(sky.stars[b])) } } else smoothPath(c, sky.figure.map(at), sky.sharp)
}

/** 완성 그림: 펠트를 오려 붙이고 가장자리를 꿰맸다. */
export function paintFigure(mission, W, H, sky, unit) {
  const image = canvasOf(W * unit, H * unit), c = image.getContext('2d'), data = SKIES[mission], random = seeded(mission + 60)
  c.scale(unit, unit); c.lineJoin = c.lineCap = 'round'
  const at = ([x, y]) => [sky.ox + x * sky.k, sky.oy + y * sky.k], fat = 30
  const layer = (color, grow, dx = 0, dy = 0) => { c.save(); c.translate(dx, dy); figurePath(c, data, at); if (data.tube) { c.strokeStyle = color; c.lineWidth = fat + grow; c.stroke() } else { c.fillStyle = color; c.fill(); if (grow > 0) { c.strokeStyle = color; c.lineWidth = grow; c.stroke() } } c.restore() }
  layer('#0a103070', 10, 3, 6); layer(tint(data.color, -34), 9); layer(data.color, 5)
  // 펠트 보풀
  c.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 2600; i++) { const x = random() * W, y = random() * H, a = random() * TAU; c.strokeStyle = random() < 0.5 ? '#ffffff20' : '#0000001c'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.stroke() }
  c.globalCompositeOperation = 'source-over'
  c.strokeStyle = THREAD; c.lineWidth = 2.6; c.setLineDash([8, 7])
  if (data.tube) { for (const side of [-1, 1]) { c.beginPath(); for (const [a, b] of data.lines) { const [x1, y1] = at(data.stars[a]), [x2, y2] = at(data.stars[b]), l = Math.hypot(x2 - x1, y2 - y1), nx = (-(y2 - y1) / l) * side * (fat / 2 - 4), ny = ((x2 - x1) / l) * side * (fat / 2 - 4); c.moveTo(x1 + nx, y1 + ny); c.lineTo(x2 + nx, y2 + ny) } c.stroke() } } else { c.save(); figurePath(c, data, at); c.clip(); figurePath(c, data, at); c.setLineDash([]); c.strokeStyle = data.color; c.lineWidth = 9; c.stroke(); c.restore(); c.save(); const [mx, my] = at([data.figure.reduce((s, [x]) => s + x, 0) / data.figure.length, data.figure.reduce((s, [, y]) => s + y, 0) / data.figure.length]); c.translate(mx, my); c.scale(0.955, 0.955); c.translate(-mx, -my); figurePath(c, data, at); c.stroke(); c.restore() }
  c.setLineDash([])
  if (data.tube) for (const [x, y] of [data.stars[0], data.stars[1]]) { const [px, py] = at([x, y]); for (const s of [-1, 1]) { c.fillStyle = tint(data.color, -12); c.beginPath(); c.ellipse(px - 12, py + s * 12, 17, 8, s * 0.5, 0, TAU); c.fill() } }
  if (data.eye) { const [x, y] = at(data.eye); c.fillStyle = '#1a1f3a'; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 2, y - 2, 1.8, 0, TAU); c.fill() }
  return image
}

/** 재봉 초크로 그어 둔 밑그림 */
export function chalkFigure(c, mission, sky) {
  const at = ([x, y]) => [sky.ox + x * sky.k, sky.oy + y * sky.k], data = SKIES[mission]
  c.save(); c.strokeStyle = '#b9c8f240'; c.lineWidth = data.tube ? 26 : 2.4; c.lineCap = c.lineJoin = 'round'
  if (data.tube) c.strokeStyle = '#b9c8f216'; else c.setLineDash([3, 8])
  figurePath(c, data, at); c.stroke(); c.restore()
}

function starPath(c, r, soft = 0.52) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, k = i % 2 ? r * soft : r; if (i) c.lineTo(Math.cos(a) * k, Math.sin(a) * k); else c.moveTo(Math.cos(a) * k, Math.sin(a) * k) } c.closePath() }

/** mood: sleep | awake | proud */
export function drawStar(c, look, r, mood, blink) {
  const color = STAR_COLORS[look]
  c.lineJoin = 'round'
  c.save(); c.translate(1.5, 3); starPath(c, r); c.fillStyle = c.strokeStyle = '#0a103066'; c.lineWidth = r * 0.42; c.stroke(); c.fill(); c.restore()
  starPath(c, r); c.fillStyle = c.strokeStyle = tint(color, -32); c.lineWidth = r * 0.44; c.stroke(); c.fill()
  starPath(c, r * 0.96); c.fillStyle = c.strokeStyle = color; c.lineWidth = r * 0.3; c.stroke(); c.fill()
  starPath(c, r * 0.9); c.strokeStyle = '#fffaf0c0'; c.lineWidth = Math.max(1, r * 0.07); c.setLineDash([r * 0.2, r * 0.17]); c.stroke(); c.setLineDash([])
  c.strokeStyle = c.fillStyle = '#3a2430'; c.lineWidth = Math.max(1.2, r * 0.1); c.lineCap = 'round'
  if (mood === 'sleep' || blink) for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 0.28, r * 0.02, r * 0.13, 0.15, Math.PI - 0.15); c.stroke() } else for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 0.28, r * 0.02, r * 0.11, 0, TAU); c.fill() }
  c.beginPath(); if (mood === 'sleep') c.arc(0, r * 0.32, r * 0.08, 0, TAU); else c.arc(0, r * 0.2, r * 0.17, 0.2, Math.PI - 0.2); c.stroke()
  c.fillStyle = '#e8695a70'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 0.47, r * 0.2, r * 0.12, 0, TAU); c.fill() }
}

export function drawButton(c, look, r = 21) {
  const color = BUTTONS[look]
  c.fillStyle = '#0a103080'; c.beginPath(); c.arc(2, 4.5, r + 1, 0, TAU); c.fill()
  c.fillStyle = tint(color, -40); c.beginPath(); c.arc(0, 1.4, r, 0, TAU); c.fill()
  c.fillStyle = color; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill()
  c.fillStyle = tint(color, -20); c.beginPath(); c.arc(0, 0, r * 0.73, 0, TAU); c.fill(); c.fillStyle = tint(color, 7); c.beginPath(); c.arc(0, 1.2, r * 0.71, 0, TAU); c.fill()
  c.strokeStyle = '#ffffff80'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r * 0.86, 3.6, 4.7); c.stroke()
  c.fillStyle = tint(color, -78); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.arc(x * r * 0.24, y * r * 0.24, r * 0.115, 0, TAU); c.fill() }
  c.strokeStyle = look === 3 ? '#c23f56' : THREAD; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-r * 0.24, -r * 0.24); c.lineTo(r * 0.24, r * 0.24); c.moveTo(r * 0.24, -r * 0.24); c.lineTo(-r * 0.24, r * 0.24); c.stroke()
}

/** 오른쪽을 보는 펠트 로켓. 코는 바늘이고 꽁무니에 실패를 달았다. */
export function drawShip(c, time, calm) {
  c.lineJoin = c.lineCap = 'round'
  const puff = calm ? 0 : Math.sin(time * 30) * 2.4
  c.fillStyle = '#0a103066'; c.beginPath(); c.ellipse(1, 6, 22, 12, 0, 0, TAU); c.fill()
  c.fillStyle = '#ef7d57'; c.beginPath(); c.moveTo(-18, -5); c.quadraticCurveTo(-34 - puff, 0, -18, 5); c.fill(); c.fillStyle = '#f7d06a'; c.beginPath(); c.moveTo(-18, -3); c.quadraticCurveTo(-26 - puff, 0, -18, 3); c.fill()
  c.strokeStyle = '#e8edf2'; c.lineWidth = 3; c.beginPath(); c.moveTo(18, 0); c.lineTo(35, 0); c.stroke(); c.strokeStyle = '#8b98ab'; c.lineWidth = 1; c.beginPath(); c.moveTo(24, 1); c.lineTo(34, 0.6); c.stroke()
  c.fillStyle = '#3f9a8c'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-3, s * 9); c.lineTo(-19, s * 20); c.lineTo(-16, s * 6); c.closePath(); c.fill() }
  c.fillStyle = '#8e2f2b'; c.beginPath(); c.moveTo(22, 0); c.bezierCurveTo(14, -15, -8, -15, -19, -9); c.lineTo(-19, 9); c.bezierCurveTo(-8, 15, 14, 15, 22, 0); c.fill()
  c.fillStyle = '#d94f45'; c.beginPath(); c.moveTo(21, -1); c.bezierCurveTo(13, -14, -8, -14, -18, -9); c.lineTo(-18, 7); c.bezierCurveTo(-8, 12, 13, 12, 21, -1); c.fill()
  c.strokeStyle = '#ffe9d0d0'; c.lineWidth = 1.5; c.setLineDash([3.4, 3]); c.beginPath(); c.moveTo(16, -4); c.bezierCurveTo(9, -10, -6, -10.5, -14, -7); c.moveTo(16, 3); c.bezierCurveTo(9, 8.6, -6, 9, -14, 5.6); c.stroke(); c.setLineDash([])
  c.fillStyle = '#f6ecd2'; c.beginPath(); c.arc(4, -0.6, 7, 0, TAU); c.fill(); c.fillStyle = '#7fc4dc'; c.beginPath(); c.arc(4, -0.6, 5, 0, TAU); c.fill()
  c.fillStyle = '#3a2430'; c.beginPath(); c.arc(3, -1, 1.1, 0, TAU); c.arc(6.6, -1, 1.1, 0, TAU); c.fill(); c.strokeStyle = '#3a2430'; c.lineWidth = 1; c.beginPath(); c.arc(4.8, 0.6, 1.5, 0.2, 2.9); c.stroke()
  c.fillStyle = '#b57a3d'; c.fillRect(-16, -8, 3, 14); c.fillRect(-8, -8, 3, 14); c.fillStyle = THREAD; c.fillRect(-13, -6, 5, 10)
}

export function drawHole(c) {
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, r = 25 + (i % 3) * 6; c.strokeStyle = i % 2 ? '#7387c4' : '#4d61a3'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); c.quadraticCurveTo(Math.cos(a + 0.2) * r * 0.9, Math.sin(a + 0.2) * r * 0.9, Math.cos(a + 0.35) * 17, Math.sin(a + 0.35) * 17); c.stroke() }
  c.fillStyle = '#05070f'; c.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, r = 25 + Math.sin(i * 2.4) * 3.6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r) } c.fill()
  c.strokeStyle = '#8a9be055'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(0, 0, 7 + k * 6, k * 2, k * 2 + 2.1); c.stroke() }
}

export function drawMoth(c, time, id, calm) {
  const flap = calm ? 0.8 : 0.55 + 0.45 * Math.abs(Math.sin(time * 11 + id))
  c.fillStyle = '#0a103055'; c.beginPath(); c.ellipse(2, 12, 24 * flap, 9, 0, 0, TAU); c.fill()
  for (const s of [-1, 1]) {
    c.save(); c.scale(s * flap, 1)
    c.fillStyle = '#6f6175'; c.beginPath(); c.moveTo(2, -3); c.bezierCurveTo(12, -24, 34, -20, 30, -2); c.bezierCurveTo(28, 5, 12, 6, 2, 3); c.fill(); c.beginPath(); c.moveTo(2, 2); c.bezierCurveTo(16, 4, 25, 12, 18, 20); c.bezierCurveTo(10, 23, 4, 14, 2, 6); c.fill()
    c.fillStyle = '#b8a6bd'; c.beginPath(); c.moveTo(4, -3); c.bezierCurveTo(12, -19, 29, -17, 26, -3); c.bezierCurveTo(24, 2, 12, 3, 4, 1); c.fill()
    c.fillStyle = '#e9a83a'; c.beginPath(); c.arc(19, -9, 4.2, 0, TAU); c.fill(); c.fillStyle = '#3a2430'; c.beginPath(); c.arc(19, -9, 2, 0, TAU); c.fill()
    c.restore()
  }
  c.fillStyle = '#4b3d50'; c.beginPath(); c.ellipse(0, 3, 5.6, 13, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -9, 7, 0, TAU); c.fill()
  c.strokeStyle = '#4b3d50'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-3, -14); c.quadraticCurveTo(-8, -24, -13, -22); c.moveTo(3, -14); c.quadraticCurveTo(8, -24, 13, -22); c.stroke()
  for (const s of [-1, 1]) { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(s * 3.3, -10, 3.2, 0, TAU); c.fill(); c.fillStyle = '#1a1220'; c.beginPath(); c.arc(s * 2.8, -9.4, 1.5, 0, TAU); c.fill() }
}
