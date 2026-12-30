/** 물, 전조등, 해파리, 잠수정 안쪽 벽의 그림. 모두 한 번 구워 두고 프레임마다 붙이기만 한다. */
import { canvasOf, seeded } from './arcadeStage.js'

const TAU = Math.PI * 2
export const MONO = "'Nanum Gothic Coding', 'D2Coding', 'Menlo', monospace"

const mix = (ctx, stops, ...box) => { const g = box.length === 4 ? ctx.createLinearGradient(...box) : ctx.createRadialGradient(...box); for (const [at, color] of stops) g.addColorStop(at, color); return g }

/** 밝은 띠가 층지지 않게 덮는 고운 알갱이. */
let grainTile = null
function grain() {
  if (grainTile) return grainTile
  const random = seeded(5), canvas = canvasOf(192, 192), ctx = canvas.getContext('2d'), image = ctx.createImageData(192, 192)
  for (let i = 0; i < image.data.length; i += 4) { const v = random() > 0.5 ? 255 : 0; image.data[i] = image.data[i + 1] = image.data[i + 2] = v; image.data[i + 3] = random() * 26 }
  ctx.putImageData(image, 0, 0); grainTile = canvas
  return canvas
}
const sprinkle = (ctx, w, h, alpha) => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.fillStyle = ctx.createPattern(grain(), 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore() }

/* ── 해역 ─────────────────────────────── */
/** jelly: 해파리 빛깔, murk: 물빛, floor: 바닥이 시작되는 높이(1이면 바닥 없음) */
export const WATERS = [
  { dim: ['#2f7390', '#114058', '#05202f'], lit: ['#4f97a8', '#2b6d80', '#17495c'], jelly: [176, 224, 244], murk: '#1d5a70', floor: 1 },
  { dim: ['#0a2338', '#061624', '#030b14'], lit: ['#27566e', '#1d475e', '#12344a'], jelly: [142, 178, 246], murk: '#173f58', floor: 1 },
  { dim: ['#0a1c21', '#0d1c1f', '#24150f'], lit: ['#2c5257', '#2b484a', '#4a3a30'], jelly: [244, 190, 170], murk: '#2a4548', floor: 0.8 },
  { dim: ['#05161c', '#04121a', '#08191d'], lit: ['#1f4a52', '#1c434b', '#3c5650'], jelly: [178, 236, 212], murk: '#1c4850', floor: 0.76 },
  { dim: ['#060f18', '#050d15', '#0f1519'], lit: ['#24424f', '#213c49', '#5a5a50'], jelly: [212, 206, 244], murk: '#25404d', floor: 0.7 },
  { dim: ['#020509', '#010407', '#04070a'], lit: ['#152a38', '#13242f', '#2c3131'], jelly: [204, 232, 255], murk: '#14283a', floor: 0.84 },
]

/** 울퉁불퉁한 땅의 윗선. */
function ridge(random, x0, x1, y, rough, step) {
  const points = []
  let drift = 0
  for (let x = x0; x <= x1 + step; x += step) { drift = drift * 0.86 + (random() - 0.5) * rough; points.push([x, y + drift]) }
  return points
}
function ground(ctx, points, bottom, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(points[0][0], bottom)
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.lineTo(points.at(-1)[0], bottom); ctx.closePath(); ctx.fill()
}
/** 돌 표면: 모난 조각을 수없이 겹쳐 거칠게 만든다. 이미 그린 돌 위에만 묻는다. */
function rubble(ctx, random, count, [x, y, w, h], tones, size, flat = 0.6) {
  for (let i = 0; i < count; i++) {
    const cx = x + random() * w, cy = y + random() * h, r = size * (0.25 + random() ** 2 * 1.6), turn = random() * TAU
    ctx.globalAlpha = 0.1 + random() * 0.32; ctx.fillStyle = tones[Math.floor(random() * tones.length)]
    ctx.beginPath()
    for (let k = 0; k < 5; k++) { const a = turn + (k / 5) * TAU, d = r * (0.6 + random() * 0.5); ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * flat) }
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function scenery(ctx, zone, S, lit) {
  const random = seeded(40 + zone), tone = lit ? 1 : 0
  if (zone === 2) { // 검은 연기를 뿜는 굴뚝
    const chimney = (x, top, w) => {
      ctx.save(); ctx.beginPath()
      const left = [], right = []
      for (let i = 0; i <= 22; i++) { const t = i / 22, y = top + (S * 0.92 - top) * t, half = w * (0.34 + t * 0.62) + (random() - 0.5) * w * 0.3; left.push([x - half, y]); right.unshift([x + half, y]) }
      for (const [px, py] of [...left, ...right]) ctx.lineTo(px, py)
      ctx.closePath(); ctx.fillStyle = tone ? '#4b4541' : '#0a1112'; ctx.fill(); ctx.clip()
      if (tone) { rubble(ctx, random, 520, [x - w * 1.2, top, w * 2.4, S - top], ['#a8764a', '#d0b483', '#241f1f', '#7b6d63', '#e6dcc0', '#3a2f2c'], S * 0.017, 0.8); ctx.fillStyle = mix(ctx, [[0, '#00000000'], [1, '#0a0808c0']], x - w * 0.2, 0, x + w, 0); ctx.fillRect(x - w * 2, 0, w * 4, S) }
      ctx.restore()
    }
    chimney(S * 0.15, S * 0.4, S * 0.075); chimney(S * 0.27, S * 0.6, S * 0.05); chimney(S * 0.86, S * 0.34, S * 0.085); chimney(S * 0.74, S * 0.64, S * 0.05)
    if (!tone) for (const [x, y] of [[0.15, 0.4], [0.86, 0.34]]) { ctx.fillStyle = mix(ctx, [[0, '#ff8a4a70'], [1, '#ff8a4a00']], x * S, y * S, 0, x * S, y * S, S * 0.13); ctx.fillRect(0, 0, S, S) }
  }
  if (zone === 5) for (const side of [0, 1]) { // 양쪽에서 조여 오는 절벽
    ctx.save(); ctx.beginPath(); ctx.moveTo(side * S, -2)
    let edge = S * 0.2
    for (let i = 0; i <= 40; i++) { const t = i / 40; edge += (random() - 0.5) * S * 0.035; const x = edge * (1 - t * 0.35) + Math.sin(t * 9 + side) * S * 0.018; ctx.lineTo(side ? S - x : x, t * S) }
    ctx.lineTo(side * S, S); ctx.closePath(); ctx.fillStyle = tone ? '#4d4b45' : '#05080b'; ctx.fill(); ctx.clip()
    if (tone) { for (let i = 0; i < 30; i++) { ctx.globalAlpha = 0.25; ctx.strokeStyle = random() > 0.5 ? '#8f8776' : '#1b1c1e'; ctx.lineWidth = S * (0.004 + random() * 0.014); const y = random() * S; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y + (side ? -1 : 1) * S * 0.16); ctx.stroke() } ctx.globalAlpha = 1; rubble(ctx, random, 700, [side ? S * 0.68 : 0, 0, S * 0.32, S], ['#a39a86', '#2a2a2a', '#6f6a5e', '#c2b89f'], S * 0.016) }
    ctx.restore()
  }
  const { floor } = WATERS[zone]
  if (floor >= 1) return
  const far = ridge(random, 0, S, S * (floor - 0.035), S * 0.012, S / 60), near = ridge(random, 0, S, S * floor, S * 0.02, S / 40)
  const colors = [null, null, ['#5c5048', '#171110'], ['#76827a', '#0a1c20'], ['#a09a86', '#11191d'], ['#6b685c', '#05080a']][zone]
  ground(ctx, far, S, tone ? `${colors[0]}80` : colors[1])
  ground(ctx, near, S, tone ? colors[0] : colors[1])
  if (!tone) return
  ctx.save(); ctx.beginPath(); ctx.moveTo(0, S); for (const [x, y] of near) ctx.lineTo(x, y); ctx.lineTo(S, S); ctx.closePath(); ctx.clip()
  const box = [0, S * floor - S * 0.03, S, S * (1 - floor) + S * 0.03]
  if (zone === 2) rubble(ctx, random, 1500, box, ['#2a2423', '#a8764a', '#d8cbb0', '#6a5c54', '#15100f'], S * 0.022, 0.5)
  if (zone === 5) rubble(ctx, random, 900, box, ['#8c8674', '#3a3a36', '#a8a089'], S * 0.014, 0.4)
  if (zone === 3 || zone === 4) {
    for (let i = 0; i < 60; i++) { const y = S * (floor + (i / 60) ** 1.4 * (1 - floor)); ctx.globalAlpha = 0.1; ctx.strokeStyle = i % 2 ? '#fffbe6' : '#1d2523'; ctx.lineWidth = S * 0.004; ctx.beginPath(); for (let x = 0; x <= S; x += S / 24) ctx.lineTo(x, y + Math.sin(x / S * 26 + i * 1.9) * S * 0.006); ctx.stroke() }
    const stones = zone === 4 ? 110 : 26
    for (let i = 0; i < stones; i++) { // 벌판에 깔린 망가니즈 덩이, 또는 드문 돌
      const t = random() ** 0.7, x = random() * S, y = S * (floor + 0.015 + t * (1 - floor)), r = S * (0.005 + t * 0.019) * (0.6 + random() * 0.8)
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#10100e'; ctx.beginPath(); ctx.ellipse(x + r * 0.5, y + r * 0.5, r * 1.5, r * 0.6, 0, 0, TAU); ctx.fill()
      ctx.globalAlpha = 1; ctx.fillStyle = mix(ctx, [[0, '#6d655a'], [0.5, '#3a3430'], [1, '#171412']], x - r * 0.3, y - r * 0.4, 0, x, y, r * 1.2); ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r * 0.82, 0, 0, TAU); ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = mix(ctx, [[0, `${WATERS[zone].murk}e0`], [1, `${WATERS[zone].murk}00`]], 0, S * floor, 0, S * (floor + 0.14)); ctx.fillRect(0, 0, S, S)
  ctx.restore()
}

/** 해역 하나를 어두운 판과 전조등에 비친 판으로 굽는다. */
export function bakeWater(zone, size) {
  const make = (lit) => {
    const canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), S = canvas.width, [a, b, c] = WATERS[zone][lit ? 'lit' : 'dim'], random = seeded(11 + zone)
    ctx.fillStyle = mix(ctx, [[0, a], [0.5, b], [1, c]], 0, 0, 0, S); ctx.fillRect(0, 0, S, S)
    if (zone === 0 && !lit) for (let i = 0; i < 9; i++) { // 위에서 내려오는 마지막 햇빛
      const x = S * (0.02 + random() * 0.96), w = S * (0.03 + random() * 0.08), l = S * (0.5 + random() * 0.4)
      ctx.fillStyle = mix(ctx, [[0, '#b9ecf522'], [1, '#b9ecf500']], 0, 0, 0, l)
      for (let k = 0; k < 4; k++) { const s = w * (0.4 + k * 0.3); ctx.beginPath(); ctx.moveTo(x - s * 0.4, 0); ctx.lineTo(x + s * 0.4, 0); ctx.lineTo(x + s - S * 0.12, l); ctx.lineTo(x - s - S * 0.12, l); ctx.fill() }
    }
    if (zone === 1 && !lit) for (let i = 0; i < 26; i++) { const x = random() * S, y = random() * S, r = S * (0.004 + random() * 0.012); ctx.fillStyle = mix(ctx, [[0, '#8fd8ff66'], [1, '#8fd8ff00']], x, y, 0, x, y, r); ctx.fillRect(x - r, y - r, r * 2, r * 2) }
    scenery(ctx, zone, S, lit)
    sprinkle(ctx, S, S, 0.5)
    return canvas
  }
  const dim = make(false), lit = make(true), ctx = dim.getContext('2d') // 희미한 선실 불빛에도 바다의 생김새가 비친다
  ctx.globalAlpha = [0, 0.1, 0.34, 0.36, 0.34, 0.42][zone]; ctx.drawImage(lit, 0, 0)
  return { dim, lit }
}

/* ── 전조등 ───────────────────────────── */
export const BEAM_HALF = 0.31 // 빛 원뿔의 반각(라디안)
/** 가운데 아래가 전등이고 위로 퍼지는 빛. 폭과 높이가 같은 정사각형. */
export function bakeBeam(size) {
  const S = Math.round(size), canvas = canvasOf(S, S), ctx = canvas.getContext('2d'), image = ctx.createImageData(S, S), random = seeded(9)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - S / 2) / S, dy = (S - y) / S, d = Math.hypot(dx, dy), a = Math.atan2(dx, dy) / BEAM_HALF
    const across = Math.exp(-(a * a) * 1.7) * (0.93 + 0.07 * Math.cos(a * 19)), along = Math.min(1, d * 9) * Math.max(0, 1 - Math.max(0, d - 0.62) / 0.38) ** 1.2 * (1.12 - d * 0.42)
    const i = (y * S + x) * 4
    image.data[i] = 226; image.data[i + 1] = 246; image.data[i + 2] = 244
    image.data[i + 3] = Math.max(0, Math.min(255, across * along * 255 + (random() - 0.5) * 7 * (across > 0.03 ? 1 : 0)))
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}
export function bakeMote(size, [r, g, b] = [226, 240, 240]) {
  const canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), h = canvas.width / 2
  ctx.fillStyle = mix(ctx, [[0, `rgba(${r},${g},${b},1)`], [0.3, `rgba(${r},${g},${b},.65)`], [1, `rgba(${r},${g},${b},0)`]], h, h, 0, h, h, h); ctx.fillRect(0, 0, h * 2, h * 2)
  return canvas
}

/* ── 해파리 ───────────────────────────── */
export const PHASES = 18
export const squeeze = (phase) => (phase < 0.3 ? Math.sin((phase / 0.3) * Math.PI * 0.5) : Math.cos(((phase - 0.3) / 0.7) * Math.PI * 0.5) ** 1.6)
/** 해역마다 다른 갓: high 높이, folds 가장자리 주름, canals 속줄기 수 */
export const KINDS = [
  { high: 0.98, folds: 16, canals: 16, gonads: 4 }, { high: 0.8, folds: 11, canals: 22, gonads: 0 }, { high: 1.06, folds: 9, canals: 8, gonads: 4 },
  { high: 1.14, folds: 20, canals: 12, gonads: 0 }, { high: 0.9, folds: 8, canals: 32, gonads: 5 }, { high: 1.02, folds: 14, canals: 6, gonads: 3 },
]
export const bellSize = (phase, bell, kind) => { const c = squeeze(phase); return { w: bell * (1.02 - 0.15 * c), h: bell * kind.high * (0.98 + 0.17 * c) } }

/** 갓의 가운데가 (0,0). 위 -0.62h, 아래 0.38h. */
function bellPath(w, h, folds) {
  const path = new Path2D(), top = -h * 0.66, rim = h * 0.34
  path.moveTo(-w, rim)
  path.bezierCurveTo(-w * 1.03, -h * 0.28, -w * 0.62, top, 0, top)
  path.bezierCurveTo(w * 0.62, top, w * 1.03, -h * 0.28, w, rim)
  for (let i = folds; i > 0; i--) { const x0 = -w + (i / folds) * w * 2, x1 = -w + ((i - 1) / folds) * w * 2, sag = (x) => rim + Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) * h * 0.13; path.quadraticCurveTo((x0 + x1) / 2, sag((x0 + x1) / 2) + h * 0.075, x1, sag(x1)) }
  path.closePath()
  return path
}

/** 갓을 오므리는 단계마다 한 장씩. 그림 크기는 bell의 3배 정사각형이다. */
export function bakeBells(zone, bell, dpr) {
  const [r, g, b] = WATERS[zone].jelly, kind = KINDS[zone], tint = (a, lift = 0) => `rgba(${Math.min(255, r + lift)},${Math.min(255, g + lift)},${Math.min(255, b + lift)},${a})`
  return Array.from({ length: PHASES }, (_, frame) => {
    const S = bell * 3 * dpr, canvas = canvasOf(S, S), ctx = canvas.getContext('2d'), { w, h } = bellSize(frame / PHASES, bell, kind)
    ctx.scale(dpr, dpr); ctx.translate(bell * 1.5, bell * 1.5)
    ctx.fillStyle = mix(ctx, [[0, tint(0.26)], [0.55, tint(0.1)], [1, tint(0)]], 0, -h * 0.1, bell * 0.3, 0, -h * 0.1, bell * 1.5); ctx.fillRect(-bell * 1.5, -bell * 1.5, bell * 3, bell * 3)
    const path = bellPath(w, h, kind.folds)
    ctx.save(); ctx.clip(path)
    ctx.fillStyle = mix(ctx, [[0, tint(0.12)], [0.62, tint(0.2)], [0.88, tint(0.42)], [1, tint(0.72, 20)]], 0, h * 0.02, 0, 0, -h * 0.02, w * 1.04); ctx.fillRect(-w * 2, -h * 2, w * 4, h * 4)
    // 속에서 갈라져 내려오는 줄기
    ctx.lineCap = 'round'
    for (let i = 0; i <= kind.canals; i++) { const t = (i / kind.canals) * 2 - 1, x = Math.sin(t * Math.PI * 0.5) * w; ctx.strokeStyle = tint(0.2, 30); ctx.lineWidth = bell * 0.014; ctx.beginPath(); ctx.moveTo(x * 0.14, -h * 0.56); ctx.bezierCurveTo(x * 0.62, -h * 0.5, x * 0.98, -h * 0.12, x * 0.99, h * 0.42); ctx.stroke() }
    for (let i = 0; i < kind.gonads; i++) { const x = (i - (kind.gonads - 1) / 2) * w * (1.05 / kind.gonads), y = -h * 0.36 + Math.abs(i - (kind.gonads - 1) / 2) * h * 0.035; ctx.strokeStyle = tint(0.5, 40); ctx.lineWidth = bell * 0.045; ctx.beginPath(); ctx.ellipse(x, y, w * 0.1, h * 0.075, 0, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke() }
    // 갓 안쪽의 빈 곳: 글자가 놓일 자리라 조금 어둡다
    ctx.fillStyle = mix(ctx, [[0, 'rgba(3,14,24,.5)'], [0.65, 'rgba(3,14,24,.34)'], [1, 'rgba(3,14,24,0)']], 0, 0, 0, 0, 0, w * 0.96)
    ctx.save(); ctx.scale(1, 0.4); ctx.fillRect(-w, -w, w * 2, w * 2); ctx.restore()
    // 위에 맺힌 물빛
    ctx.save(); ctx.translate(-w * 0.34, -h * 0.4); ctx.rotate(-0.5); ctx.scale(1, 0.42); ctx.fillStyle = mix(ctx, [[0, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']], 0, 0, 0, 0, 0, w * 0.36); ctx.fillRect(-w, -w, w * 2, w * 2); ctx.restore()
    ctx.restore()
    for (const [width, alpha] of [[0.13, 0.08], [0.07, 0.14], [0.028, 0.42]]) { ctx.strokeStyle = tint(alpha, 34); ctx.lineWidth = bell * width; ctx.stroke(path) }
    return canvas
  })
}

export function bakeWord(word, size, dpr) {
  const canvas = canvasOf((word.length * size * 0.56 + size * 1.4) * dpr, size * 2 * dpr), ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr); ctx.font = `700 ${size}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const x = canvas.width / dpr / 2, y = size
  ctx.shadowColor = 'rgba(2,12,22,.95)'; ctx.shadowBlur = size * 0.42 * dpr; ctx.fillStyle = '#04121c'
  for (let i = 0; i < 3; i++) ctx.fillText(word, x, y)
  ctx.shadowBlur = 0; ctx.fillStyle = '#f7fdff'; ctx.fillText(word, x, y)
  return { canvas, w: canvas.width / dpr, h: canvas.height / dpr }
}
export { mix, sprinkle, TAU }
