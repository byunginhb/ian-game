/** 땅속 풍경, 지층 벽돌, 두더지. */
import { canvasOf, seeded } from './arcadeStage.js'
import { drawFossil } from './fossilArt.js'

const TAU = Math.PI * 2
/** 발굴지마다 다른 지층 색. 위에서 아래로 쌓인다. */
export const STRATA = [
  ['#dcae5c', '#c9813f', '#a9553a'], ['#8fa08a', '#5f8089', '#47607a'], ['#e0c48c', '#7fa39a', '#50788a'], ['#a9b267', '#73884f', '#4d6b52'], ['#d6a25a', '#a3703f', '#75503d'],
  ['#d97b4f', '#b3483a', '#7f3340'], ['#e6c07a', '#d08a5b', '#8f5a63'], ['#b7a07e', '#8a7f8f', '#5c5a7a'], ['#c5d3d8', '#8fa9b8', '#5d7a94'], ['#c9604a', '#8c3b45', '#58324f'],
]
export const strataColor = (stage, row, rows) => STRATA[stage][Math.min(2, Math.floor((row / rows) * 3))]

function shade(hex, by) {
  const n = parseInt(hex.slice(1), 16)
  return `rgb(${[16, 8, 0].map((s) => Math.max(0, Math.min(255, ((n >> s) & 255) + by))).join(',')})`
}

/** 모서리가 조금씩 깨진 돌 하나 */
export function paintBrick(w, h, unit, color, kind, hp, max, seed) {
  const image = canvasOf((w + 4) * unit, (h + 4) * unit), c = image.getContext('2d'), random = seeded(seed * 31 + 7)
  c.scale(unit, unit); c.translate(2, 2)
  const j = () => random() * 2.4
  const outline = [[j(), j()], [w * 0.35, j() * 0.5], [w * 0.7, j() * 0.5], [w - j(), j()], [w - j() * 0.4, h * 0.5], [w - j(), h - j()], [w * 0.6, h - j() * 0.5], [w * 0.25, h - j() * 0.5], [j(), h - j()], [j() * 0.4, h * 0.5]]
  const path = (dy = 0) => { c.beginPath(); outline.forEach(([x, y], i) => (i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy))); c.closePath() }
  const body = kind === 'amber' ? '#e8951f' : kind === 'tnt' ? '#b9a27c' : max === 3 ? '#77787f' : max === 2 ? shade(color, -14) : color
  path(1.8); c.fillStyle = '#1d1310'; c.fill()
  path(); c.fillStyle = body; c.fill()
  c.save(); path(); c.clip()
  c.fillStyle = shade(kind === 'amber' ? '#ffc24a' : body.startsWith('#') ? body : color, 34); c.globalAlpha = 0.75; c.fillRect(0, 0, w, h * 0.2)
  c.fillStyle = '#1d1310'; c.globalAlpha = 0.18; c.fillRect(0, h * 0.78, w, h)
  // 지층의 물결 줄과 모래알
  c.globalAlpha = 0.22; c.strokeStyle = '#1d1310'; c.lineWidth = 1
  if (kind === 'rock') for (let i = 0; i < 2; i++) { const y = h * (0.36 + i * 0.27) + j(); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(w * 0.3, y - 2.5, w * 0.55, y); c.quadraticCurveTo(w * 0.8, y + 2.5, w, y); c.stroke() }
  for (let i = 0; i < w * 0.5; i++) { c.globalAlpha = 0.2 + random() * 0.25; c.fillStyle = random() < 0.5 ? '#fff4d8' : '#1d1310'; c.fillRect(random() * w, random() * h, 1.3, 1.3) }
  c.globalAlpha = 1
  if (max === 3) for (let i = 0; i < 9; i++) { c.fillStyle = ['#c9cbd2', '#4d4e57', '#dca9a0'][i % 3]; c.fillRect(random() * w, random() * h, 3, 2) }
  if (max === 2) { c.strokeStyle = shade(color, 40); c.lineWidth = 1.6; c.globalAlpha = 0.7; c.strokeRect(3.5, 3.5, w - 7, h - 7); c.globalAlpha = 1 }
  if (kind === 'amber') { const glow = c.createRadialGradient(w * 0.4, h * 0.35, 1, w / 2, h / 2, w * 0.6); glow.addColorStop(0, '#fff0a8'); glow.addColorStop(0.5, '#ffb52e'); glow.addColorStop(1, '#c76a0c'); c.fillStyle = glow; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a3c06'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(w / 2, h / 2, 4.4, 2.4, 0.4, 0, TAU); for (const k of [-1, 0, 1]) { c.moveTo(w / 2 + k * 2.6, h / 2 - 2); c.lineTo(w / 2 + k * 5, h / 2 - 6); c.moveTo(w / 2 + k * 2.6, h / 2 + 2); c.lineTo(w / 2 + k * 5, h / 2 + 6) } c.stroke() }
  if (kind === 'tnt') { const n = Math.max(3, Math.floor(w / 11)); for (let i = 0; i < n; i++) { const x = (i + 0.5) * (w / n); c.fillStyle = '#d4352a'; c.beginPath(); c.roundRect(x - w / n / 2 + 0.8, 2.5, w / n - 1.6, h - 5, 2.5); c.fill(); c.fillStyle = '#ff8274'; c.fillRect(x - w / n / 2 + 2, 4, 1.4, h - 8) } c.fillStyle = '#ffe9b8'; c.fillRect(0, h * 0.34, w, h * 0.32); c.fillStyle = '#1d1310'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.11, 0, TAU); c.fill(); c.strokeStyle = '#1d1310'; c.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 3, h / 2 + Math.sin(a) * 3); c.lineTo(w / 2 + Math.cos(a) * 5.4, h / 2 + Math.sin(a) * 5.4); c.stroke() } }
  // 맞은 횟수만큼 금이 간다.
  for (let i = 0; i < max - hp; i++) {
    let x = w * (0.25 + 0.4 * i + random() * 0.2), y = 0
    c.strokeStyle = '#1d1310'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y)
    while (y < h) { x += (random() - 0.5) * 13; y += 4 + random() * 4; c.lineTo(x, y); if (random() < 0.5) { c.lineTo(x + (random() - 0.5) * 16, y + 4); c.moveTo(x, y) } }
    c.stroke()
  }
  c.restore()
  return Object.assign(image, { w: w + 4, h: h + 4 })
}

/** 화면 전체의 흙과 나무 갱도. field는 { x, y, w, h } */
export function paintSoil(width, height, dpr, field) {
  const image = canvasOf(width * dpr, height * dpr), c = image.getContext('2d'), random = seeded(42)
  c.scale(dpr, dpr)
  const layers = ['#6d4a34', '#5b3c30', '#6a4a3f', '#4c3534', '#40303a']
  layers.forEach((color, i) => { const y = (height / layers.length) * i; c.fillStyle = color; c.beginPath(); c.moveTo(0, i ? y : -20); for (let x = 0; x <= width + 60; x += 60) c.lineTo(x, i ? y + Math.sin(x * 0.011 + i * 2) * 12 + random() * 6 : -20); c.lineTo(width, height); c.lineTo(0, height); c.fill() })
  for (let i = 0; i < (width * height) / 2600; i++) { // 자갈과 알갱이
    const x = random() * width, y = random() * height, r = 1 + random() ** 4 * 15
    c.fillStyle = ['#8a6a4f', '#3a2824', '#97806a', '#2f2226'][Math.floor(random() * 4)]; c.globalAlpha = 0.55; c.beginPath(); c.ellipse(x, y, r * 1.25, r, random() * 3, 0, TAU); c.fill()
  }
  c.globalAlpha = 1
  for (let i = 0; i < width / 240; i++) { // 분홍 지렁이
    const x = random() * width, y = height * (0.2 + random() * 0.7)
    c.lineCap = 'round'; c.strokeStyle = '#d98c86'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 12, y - 16, x + 24, y + 16, x + 38, y - 2); c.stroke()
  }
  // 파낸 자리
  c.fillStyle = '#2a1c1c'; c.fillRect(field.x, field.y, field.w, field.h)
  const deep = c.createRadialGradient(field.x + field.w / 2, field.y + field.h * 0.35, field.w * 0.1, field.x + field.w / 2, field.y + field.h * 0.4, field.h * 0.8)
  deep.addColorStop(0, '#4a3029'); deep.addColorStop(1, '#231719'); c.fillStyle = deep; c.fillRect(field.x, field.y, field.w, field.h)
  c.globalAlpha = 0.35
  for (let i = 0; i < 150; i++) { c.fillStyle = random() < 0.5 ? '#6b4a3a' : '#150e10'; c.beginPath(); c.arc(field.x + random() * field.w, field.y + random() * field.h, 1 + random() * 4, 0, TAU); c.fill() }
  c.globalAlpha = 1
  // 갱목
  const t = Math.max(8, Math.min(20, field.w * 0.03))
  const beam = (x, y, w, h) => {
    c.fillStyle = '#1b1213'; c.fillRect(x + 2, y + 3, w, h); c.fillStyle = '#a8743f'; c.fillRect(x, y, w, h); c.fillStyle = '#c99557'; c.fillRect(x, y, w > h ? w : w * 0.3, w > h ? h * 0.3 : h)
    c.strokeStyle = '#6b4322'; c.lineWidth = 1; const long = Math.max(w, h)
    for (let i = 0; i < 3; i++) { c.beginPath(); if (w > h) { c.moveTo(x, y + h * (0.4 + i * 0.2)); c.lineTo(x + long, y + h * (0.42 + i * 0.18)) } else { c.moveTo(x + w * (0.4 + i * 0.2), y); c.lineTo(x + w * (0.42 + i * 0.18), y + long) } c.stroke() }
    c.strokeRect(x, y, w, h)
  }
  beam(field.x - t, field.y, t, field.h + 40); beam(field.x + field.w, field.y, t, field.h + 40); beam(field.x - t * 1.7, field.y - t, field.w + t * 3.4, t)
  for (const x of [field.x - t / 2, field.x + field.w + t / 2]) { c.fillStyle = '#d5d9dc'; c.beginPath(); c.arc(x, field.y - t / 2, t * 0.2, 0, TAU); c.fill() }
  return image
}

export function paintFossilPlate(id, w, h, unit) {
  const image = canvasOf(w * unit, h * unit), c = image.getContext('2d')
  c.scale(unit, unit); drawFossil(c, id, 0, 0, w, h)
  return image
}

/** 안전모 쓴 두더지. (0,0)은 판자를 받친 손, look은 공을 보는 방향(-1~1). */
export function drawMole(c, { look = 0, up = 0, blink = false, sad = false, cheer = false, helmet = '#ffd34d' }) {
  const b = cheer ? -5 : 0
  c.save(); c.translate(0, b)
  c.fillStyle = '#2b2026'; c.beginPath(); c.ellipse(0, 30, 21, 22, 0, 0, TAU); c.fill()
  c.fillStyle = '#4a3a44'; c.beginPath(); c.ellipse(0, 31, 19, 20, 0, 0, TAU); c.fill()
  c.fillStyle = '#6a5661'; c.beginPath(); c.ellipse(0, 38, 12, 11, 0, 0, TAU); c.fill()
  // 판자를 받친 큼직한 분홍 손
  for (const x of [-13, 13]) { c.fillStyle = '#f0a59b'; c.beginPath(); c.ellipse(x * 1.35, (cheer ? -10 : -1), 6, 7, x > 0 ? 0.4 : -0.4, 0, TAU); c.fill(); c.strokeStyle = '#a3574f'; c.lineWidth = 1; c.beginPath(); for (const k of [-3, 0, 3]) { c.moveTo(x * 1.35 + k * 0.8, (cheer ? -15 : -6)); c.lineTo(x * 1.35 + k * 0.7, (cheer ? -10 : -1)) } c.stroke() }
  const fx = look * 4, fy = -up * 3
  c.fillStyle = '#d9a79c'; c.beginPath(); c.ellipse(fx, 27 + fy, 9.5, 7, 0, 0, TAU); c.fill()
  c.fillStyle = '#ff7d74'; c.beginPath(); c.ellipse(fx * 1.5, 23.5 + fy, 4.6, 3.6, 0, 0, TAU); c.fill(); c.fillStyle = '#fff8'; c.beginPath(); c.arc(fx * 1.5 - 1.3, 22.4 + fy, 1.2, 0, TAU); c.fill()
  c.strokeStyle = '#6b3b37'; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath(); if (sad) c.arc(fx, 35 + fy, 3.6, Math.PI * 1.15, Math.PI * 1.85); else c.arc(fx, 28.5 + fy, 4, 0.25, Math.PI - 0.25); c.stroke()
  for (const s of [-1, 1]) { const x = s * 8 + fx * 0.6; if (blink) { c.strokeStyle = '#120c10'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - 2.5, 19 + fy); c.lineTo(x + 2.5, 19 + fy); c.stroke() } else { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x, 18.5 + fy, 3.6, 0, TAU); c.fill(); c.fillStyle = '#120c10'; c.beginPath(); c.arc(x + look * 1.4, 18.5 + fy - up * 1.2, 2, 0, TAU); c.fill() } }
  c.fillStyle = helmet; c.beginPath(); c.arc(fx * 0.3, 15 + fy * 0.5, 15.5, Math.PI, TAU); c.fill(); c.beginPath(); c.roundRect(-19 + fx * 0.3, 13 + fy * 0.5, 38, 4.6, 2); c.fill()
  c.fillStyle = '#00000022'; c.fillRect(-18 + fx * 0.3, 15.6 + fy * 0.5, 36, 2)
  c.fillStyle = '#5d6b75'; c.beginPath(); c.arc(fx * 0.8, 7 + fy, 4.6, 0, TAU); c.fill(); c.fillStyle = '#fffbd0'; c.beginPath(); c.arc(fx * 0.8, 7 + fy, 3.2, 0, TAU); c.fill()
  c.restore()
}

export function drawItem(c, kind) {
  c.fillStyle = '#7a3c06'; c.beginPath(); c.arc(0, 1, 15.5, 0, TAU); c.fill()
  c.fillStyle = '#ffb52e'; c.beginPath(); c.arc(0, 0, 14.5, 0, TAU); c.fill(); c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(-4, -5, 6, 0, TAU); c.fill()
  c.fillStyle = c.strokeStyle = '#3b1d08'; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  if (kind === 'wide') { c.moveTo(-9, 0); c.lineTo(9, 0); c.moveTo(-5, -4); c.lineTo(-9, 0); c.lineTo(-5, 4); c.moveTo(5, -4); c.lineTo(9, 0); c.lineTo(5, 4); c.stroke() }
  if (kind === 'multi') { for (const [x, y] of [[0, -5], [-5.5, 4], [5.5, 4]]) { c.moveTo(x + 3.8, y); c.arc(x, y, 3.8, 0, TAU) } c.fill() }
  if (kind === 'drill') { c.moveTo(0, -10); c.lineTo(7, 5); c.lineTo(-7, 5); c.closePath(); c.fill(); c.fillRect(-2.5, 4, 5, 6); c.strokeStyle = '#ffb52e'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-3, -2); c.lineTo(4, 0); c.moveTo(-5, 2); c.lineTo(6, 4); c.stroke() }
  if (kind === 'slow') { c.moveTo(-6, -8); c.lineTo(6, -8); c.lineTo(-6, 8); c.lineTo(6, 8); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(-4, 7); c.lineTo(4, 7); c.lineTo(0, 2); c.fill() }
  if (kind === 'life') { c.arc(0, 2, 8, Math.PI, TAU); c.fill(); c.beginPath(); c.roundRect(-10, 1.5, 20, 3.6, 1.6); c.fill(); c.fillStyle = '#fffbd0'; c.beginPath(); c.arc(0, -2, 2.4, 0, TAU); c.fill() }
}
