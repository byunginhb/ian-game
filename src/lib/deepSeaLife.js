/** 창밖을 지나가는 큰 생물. 480x300 좌표에 왼쪽을 보고 그리고, 전조등 앞에서 보이는 색으로 칠한다. */
import { canvasOf, seeded } from './arcadeStage.js'

const TAU = Math.PI * 2
export const LIFE_W = 480, LIFE_H = 300

const shape = (points) => {
  const path = new Path2D()
  path.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 4) path.quadraticCurveTo(points[i], points[i + 1], points[i + 2], points[i + 3])
  return path
}
const line = (...points) => { const path = shape(points); return path }

/** 몸통 하나: 바탕색 위에 위쪽 빛, 아래쪽 그늘, 살결 반점을 겹친다. */
function flesh(ctx, path, { base, light, dark, spots, random, box = [0, 0, LIFE_W, LIFE_H], alpha = 1, count = 240, inside }) {
  const [x, y, w, h] = box
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = base; ctx.fill(path)
  ctx.clip(path)
  const shade = ctx.createLinearGradient(0, y, 0, y + h)
  shade.addColorStop(0, light); shade.addColorStop(0.42, `${light}00`); shade.addColorStop(0.55, `${dark}00`); shade.addColorStop(1, dark)
  ctx.fillStyle = shade; ctx.fillRect(-LIFE_W, -LIFE_H, LIFE_W * 3, LIFE_H * 3)
  if (spots) for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.05 + random() * 0.16)
    ctx.fillStyle = random() > 0.5 ? spots : dark
    ctx.beginPath(); ctx.ellipse(x + random() * w, y + random() * h, 1 + random() * 5, 0.8 + random() * 2.4, random() * 3, 0, TAU); ctx.fill()
  }
  if (spots) for (let i = 0; i < 26; i++) { // 살결 아래의 큰 얼룩
    ctx.globalAlpha = alpha * 0.07; ctx.fillStyle = random() > 0.5 ? light : dark
    ctx.beginPath(); ctx.ellipse(x + random() * w, y + random() * h, w * (0.04 + random() * 0.1), h * (0.05 + random() * 0.12), random() * 3, 0, TAU); ctx.fill()
  }
  ctx.globalAlpha = alpha; inside?.(ctx)
  ctx.strokeStyle = light // 가장자리로 빛이 부드럽게 샌다
  for (const [width, strength] of [[17, 0.07], [11, 0.09], [6, 0.12], [2.4, 0.2]]) { ctx.globalAlpha = alpha * strength; ctx.lineWidth = width; ctx.stroke(path) }
  ctx.restore()
}
const strokes = (ctx, paths, color, width, alpha = 1) => {
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (const path of paths) ctx.stroke(path)
  ctx.restore()
}
const dot = (ctx, x, y, r, color, alpha = 1) => { ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore() }
function glow(ctx, x, y, r, color, alpha = 1) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color); light.addColorStop(1, `${color}00`)
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = light; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore()
}
function eye(ctx, x, y, r, iris = '#c9b27a') {
  dot(ctx, x, y, r, iris); dot(ctx, x, y, r * 0.66, '#07090c'); dot(ctx, x - r * 0.3, y - r * 0.34, r * 0.2, '#f2fbff')
}
/** 끝으로 갈수록 가늘어지는 살. 다리와 촉수에 쓴다. */
function taper(ctx, [x0, y0, cx, cy, x1, y1], from, to, color, alpha = 1) {
  const angle = (t) => Math.atan2(2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy), 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx))
  const at = (t, side) => {
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1, w = (from + (to - from) * t) / 2, a = angle(t) + Math.PI / 2
    return [x + Math.cos(a) * w * side, y + Math.sin(a) * w * side]
  }
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath()
  for (let i = 0; i <= 14; i++) ctx.lineTo(...at(i / 14, 1))
  for (let i = 14; i >= 0; i--) ctx.lineTo(...at(i / 14, -1))
  ctx.closePath(); ctx.fill(); ctx.restore()
}

const PAINT = {
  whale(ctx, random) {
    const skin = { base: '#56636c', light: '#a9bcc6', dark: '#1a242c', spots: '#7f9099', random, box: [6, 84, 470, 140], count: 420 }
    flesh(ctx, shape([392, 158, 430, 138, 470, 104, 464, 140, 440, 160, 470, 180, 476, 212, 436, 190, 392, 172]), skin)
    const wrinkles = () => { for (let i = 0; i < 60; i++) { const x = 140 + random() * 240, y = 108 + random() * 90, l = 14 + random() * 26; strokes(ctx, [line(x, y, x + l / 2, y + 3, x + l, y + (random() - 0.4) * 6)], random() > 0.4 ? '#1b262e' : '#9fb0b9', 1.1, 0.3) } }
    flesh(ctx, shape([270, 118, 292, 94, 312, 114, 326, 112, 336, 128, 300, 136, 270, 118]), skin)
    flesh(ctx, shape([12, 124, 14, 96, 66, 94, 150, 86, 226, 100, 300, 112, 408, 156, 416, 166, 404, 174, 300, 208, 200, 206, 128, 206, 104, 196, 60, 190, 26, 186, 8, 170, 12, 124]), { ...skin, inside: wrinkles })
    // 네모난 머리 아래의 가는 턱, 옅은 입가
    flesh(ctx, shape([34, 190, 66, 194, 116, 198, 118, 206, 96, 207, 58, 204, 34, 190]), { ...skin, base: '#8b979c', light: '#dfe9ec' })
    strokes(ctx, [line(30, 187, 70, 192, 122, 196)], '#e6eef0', 2, 0.6)
    flesh(ctx, shape([168, 190, 190, 204, 204, 234, 188, 240, 166, 222, 154, 206, 158, 192]), skin)
    for (let i = 0; i < 12; i++) { ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#cfdce1'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(26 + random() * 74, 112 + random() * 60, 2.4 + random() * 2.6, 0, TAU); ctx.stroke(); ctx.restore() }
    strokes(ctx, [line(118, 178, 126, 173, 135, 179)], '#0c1318', 3, 0.9); dot(ctx, 126, 178, 2.4, '#05080a')
  },
  squid(ctx, random) {
    const skin = { base: '#9a5140', light: '#eac3ab', dark: '#3c1717', spots: '#d98a6c', random, box: [20, 100, 230, 96], count: 520 }
    const arm = (x1, y1, cx, cy, from) => { taper(ctx, [238, 148, cx, cy, x1, y1], from, 1.5, '#5d2a24'); taper(ctx, [238, 146, cx, cy - 2, x1, y1 - 1], from * 0.55, 0.8, '#c67f66', 0.7) }
    for (const [x, y, cx, cy] of [[372, 84, 300, 108], [398, 112, 320, 118], [408, 142, 330, 132], [402, 176, 330, 166], [384, 206, 310, 182], [352, 226, 296, 190], [342, 70, 290, 104], [414, 160, 320, 152]]) arm(x, y, cx, cy, 13)
    for (const [y, cy] of [[122, 96], [196, 214]]) { taper(ctx, [240, 148, 350, cy, 456, y], 5, 2.4, '#a65d49'); ctx.save(); ctx.translate(460, y); ctx.rotate(y < 150 ? 0.35 : -0.35); ctx.fillStyle = '#b87059'; ctx.beginPath(); ctx.ellipse(0, 0, 17, 5.5, 0, 0, TAU); ctx.fill(); for (let i = -2; i < 3; i++) dot(ctx, i * 5.5, 1, 1.9, '#f0d8c8', 0.8); ctx.restore() }
    flesh(ctx, shape([22, 148, 44, 98, 104, 102, 118, 116, 116, 148, 118, 182, 104, 194, 44, 198, 22, 148]), { ...skin, base: '#aa604c' })
    flesh(ctx, shape([20, 148, 66, 118, 130, 116, 176, 114, 206, 124, 212, 148, 206, 172, 176, 182, 130, 180, 66, 178, 20, 148]), skin)
    flesh(ctx, shape([198, 128, 226, 122, 252, 134, 258, 148, 252, 164, 226, 176, 198, 168, 206, 148, 198, 128]), skin)
    eye(ctx, 226, 146, 13, '#d9d3bd')
  },
  angler(ctx, random) {
    const skin = { base: '#3d332f', light: '#96857a', dark: '#120d0d', spots: '#6b5a51', random, box: [110, 60, 250, 190], count: 460 }
    flesh(ctx, shape([336, 146, 380, 118, 404, 126, 396, 152, 404, 184, 376, 192, 336, 172]), { ...skin, base: '#50433d' })
    flesh(ctx, shape([276, 88, 300, 60, 326, 76, 322, 100, 308, 114, 276, 88]), { ...skin, base: '#50433d' })
    flesh(ctx, shape([132, 118, 150, 66, 226, 66, 312, 68, 344, 140, 352, 166, 336, 186, 304, 244, 224, 246, 146, 244, 118, 204, 150, 188, 178, 168, 158, 142, 132, 118]), skin)
    ctx.save(); ctx.fillStyle = '#090607'; ctx.fill(shape([132, 120, 164, 142, 184, 166, 160, 188, 122, 204, 128, 162, 132, 120])); ctx.restore()
    for (let i = 0; i < 9; i++) { const t = i / 8, x = 134 + t * 44, y = 121 + t * 38, l = (26 - Math.abs(t - 0.35) * 22) * (0.55 + random() * 0.6); strokes(ctx, [line(x, y, x - 3, y + l * 0.6, x - 8, y + l)], '#cfd8d2', 1.4, 0.85) }
    for (let i = 0; i < 8; i++) { const t = i / 7, x = 126 + t * 44, y = 201 - t * 24, l = (28 - t * 14) * (0.55 + random() * 0.6); strokes(ctx, [line(x, y, x - 1, y - l * 0.6, x - 5, y - l)], '#cfd8d2', 1.4, 0.85) }
    dot(ctx, 172, 104, 4.6, '#0a0a0c'); dot(ctx, 171, 103, 2.2, '#9fc4c9', 0.8)
    for (const y of [168, 176, 184, 192]) strokes(ctx, [line(262, 178, 280, y, 298, y + 4)], '#8d7a6e', 1.6, 0.8)
    taper(ctx, [176, 74, 158, 24, 108, 44], 6, 2.4, '#7b685c')
    glow(ctx, 100, 50, 60, '#9ff2ff', 0.75); glow(ctx, 100, 50, 22, '#ffffff', 0.95); dot(ctx, 100, 50, 7, '#eafdff')
  },
  gulper(ctx, random) {
    const skin = { base: '#2f3138', light: '#8f98a8', dark: '#0b0c10', spots: '#565c69', random, box: [40, 70, 430, 170], count: 300 }
    taper(ctx, [168, 142, 300, 88, 356, 158], 38, 14, '#2c2e35'); taper(ctx, [350, 150, 396, 214, 458, 140], 15, 1.6, '#30323a'); taper(ctx, [170, 136, 300, 82, 356, 152], 12, 4, '#767e8d', 0.5)
    glow(ctx, 458, 140, 20, '#ff9db0', 0.7)
    flesh(ctx, shape([58, 118, 104, 92, 158, 108, 190, 118, 196, 146, 188, 176, 148, 208, 110, 244, 84, 226, 58, 190, 58, 118]), { ...skin, base: '#3b3e48', alpha: 0.92 })
    ctx.save(); ctx.fillStyle = '#08080b'; ctx.fill(shape([60, 122, 110, 118, 170, 138, 136, 172, 90, 222, 62, 184, 60, 122])); ctx.restore()
    strokes(ctx, [line(60, 120, 112, 114, 172, 137), line(172, 138, 138, 176, 90, 224)], '#a8b0bf', 2.4, 0.8)
    for (let i = 0; i < 6; i++) strokes(ctx, [line(172 - i * 3, 142 + i * 4, 128 - i * 5, 150 + i * 12, 70 + i * 3, 142 + i * 15)], '#5c6272', 1.4, 0.55)
    dot(ctx, 72, 111, 3.6, '#0b0c10'); dot(ctx, 71, 110, 1.7, '#cfe4ea')
  },
  yeti(ctx, random) {
    const skin = { base: '#cbc7ba', light: '#fbf8ec', dark: '#6e695f', spots: '#a9a393', random, box: [40, 90, 400, 170], count: 260 }
    const hair = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) { const t = random(), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, a = Math.PI * (0.2 + random() * 0.6), l = 9 + random() * 15; strokes(ctx, [line(x, y, x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l)], random() > 0.4 ? '#efe9d6' : '#a89f86', 1.2, 0.75) } }
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const x = 240 + side * 44, kx = 240 + side * (104 + i * 18), ky = 150 + i * 20; taper(ctx, [x, 180 + i * 10, (x + kx) / 2, ky - 26, kx, ky], 11, 7, '#b9b4a5'); taper(ctx, [kx, ky, kx + side * 12, ky + 34, kx + side * 22, 252], 7, 2, '#a7a292'); hair(x, 180 + i * 10, kx, ky, 12) }
    for (const side of [-1, 1]) {
      taper(ctx, [240 + side * 36, 160, 240 + side * 92, 156, 240 + side * 118, 112], 18, 17, '#cfcabb'); taper(ctx, [240 + side * 118, 112, 240 + side * 140, 74, 240 + side * 92, 52], 20, 22, '#d9d4c5')
      hair(240 + side * 40, 164, 240 + side * 118, 118, 60); hair(240 + side * 120, 112, 240 + side * 108, 62, 60)
      for (const lift of [0, 1]) taper(ctx, [240 + side * 94, 54, 240 + side * (76 - lift * 10), 40 - lift * 4, 240 + side * (50 + lift * 12), 46 - lift * 22], 13, 2.5, lift ? '#ece7d8' : '#c4bfaf')
    }
    flesh(ctx, shape([240, 128, 284, 132, 296, 172, 290, 220, 240, 230, 190, 220, 184, 172, 196, 132, 240, 128]), skin)
    strokes(ctx, [line(206, 164, 240, 154, 274, 164), line(198, 188, 240, 178, 282, 188), line(204, 208, 240, 200, 276, 208)], '#7c7667', 1.8, 0.6)
    strokes(ctx, [line(230, 130, 218, 104, 186, 92), line(250, 130, 262, 104, 294, 92)], '#cfc9b8', 1.5, 0.9)
  },
  tubeworm(ctx, random) {
    for (let i = 0; i < 24; i++) {
      const back = i < 10, x = 90 + random() * 300, y = (back ? 60 : 96) + random() * 66, foot = 240 + (x - 240) * 0.55, bend = (random() - 0.5) * 50
      taper(ctx, [foot, 300, (foot + x) / 2 + bend, 210, x, y], 17, 13, back ? '#8d8d82' : '#c8c6b6'); taper(ctx, [foot - 3, 300, (foot + x) / 2 + bend - 3, 210, x - 3, y], 6, 4, '#f4f1e2', back ? 0.35 : 0.7)
      for (let k = 0; k < 4; k++) { const t = 0.2 + k * 0.2; const px = (1 - t) ** 2 * foot + 2 * (1 - t) * t * ((foot + x) / 2 + bend) + t * t * x, py = (1 - t) ** 2 * 300 + 2 * (1 - t) * t * 210 + t * t * y; ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#6b6759'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(px, py, 7.4, 2.6, bend * 0.006, 0, Math.PI); ctx.stroke(); ctx.restore() }
      const lean = (x - foot) * 0.004 + bend * -0.004
      ctx.save(); ctx.translate(x, y + 2); ctx.rotate(lean)
      flesh(ctx, shape([-6, 0, -13, -18, -7, -38, 0, -47, 8, -37, 13, -18, 6, 0, 0, 4, -6, 0]), { base: back ? '#7c2323' : '#b8342e', light: '#ff9c86', dark: '#4a0d12', random, box: [-14, -48, 28, 52] })
      for (let k = -3; k <= 3; k++) strokes(ctx, [line(0, 0, k * 3.4, -20, k * 1.8, -40)], '#ffc0ac', 0.8, 0.45)
      ctx.restore()
    }
  },
  dumbo(ctx, random) {
    const skin = { base: '#c98f86', light: '#ffe5d8', dark: '#6b3a45', spots: '#e9b7a7', random, box: [120, 40, 240, 210], count: 300 }
    for (const side of [-1, 1]) flesh(ctx, shape([240 + side * 48, 96, 240 + side * 96, 58, 240 + side * 138, 74, 240 + side * 144, 98, 240 + side * 112, 110, 240 + side * 78, 122, 240 + side * 52, 118]), { ...skin, alpha: 0.9 })
    flesh(ctx, shape([240, 38, 300, 40, 306, 104, 312, 142, 344, 188, 352, 214, 328, 218, 314, 236, 296, 220, 280, 246, 262, 224, 240, 250, 218, 224, 200, 246, 184, 220, 166, 236, 152, 218, 128, 214, 136, 188, 168, 142, 174, 104, 180, 40, 240, 38]), { ...skin, alpha: 0.95, inside: () => glow(ctx, 224, 74, 60, '#ffffff', 0.3) })
    for (const x of [-64, -40, -14, 14, 40, 64]) { strokes(ctx, [line(240 + x * 0.5, 150, 240 + x * 0.9, 186, 240 + x * 1.3, 218)], '#fff1e6', 3, 0.28); for (let i = 0; i < 5; i++) dot(ctx, 240 + x * (0.62 + i * 0.13), 166 + i * 11, 1.9, '#fff4ea', 0.5) }
    for (const side of [-1, 1]) eye(ctx, 240 + side * 34, 122, 8.5, '#3a2a35')
  },
  tripod(ctx, random) {
    const skin = { base: '#7f7a6d', light: '#d8d4c2', dark: '#302c28', spots: '#a8a18d', random, box: [70, 88, 280, 60], count: 320 }
    for (const [x0, y0, cx, cy, x1] of [[176, 134, 160, 200, 142], [184, 134, 204, 204, 214], [330, 124, 362, 200, 392]]) { taper(ctx, [x0, y0, cx, cy, x1, 292], 4.5, 1.8, '#c9c3ae'); dot(ctx, x1, 292, 3, '#d8d3c0') }
    for (let i = 0; i < 7; i++) strokes(ctx, [line(158, 112, 138 + i * 5, 64 + i * 3, 104 + i * 16, 26 + i * 5)], '#d8d3c0', 1.3, 0.85)
    flesh(ctx, shape([318, 112, 348, 78, 372, 84, 358, 106, 352, 118, 366, 138, 366, 156, 342, 146, 318, 122]), skin)
    flesh(ctx, shape([206, 98, 222, 62, 246, 70, 248, 92, 238, 100, 206, 98]), skin)
    flesh(ctx, shape([76, 118, 92, 94, 140, 92, 230, 92, 332, 110, 336, 118, 332, 126, 230, 142, 150, 140, 96, 140, 76, 118]), skin)
    strokes(ctx, [line(77, 122, 92, 129, 108, 126)], '#221d1a', 2, 0.8); dot(ctx, 100, 110, 3, '#101010')
  },
  seapig(ctx, random) {
    const skin = { base: '#d9a3a0', light: '#fff0ea', dark: '#8a4c5a', spots: '#f3cdc6', random, box: [90, 90, 290, 150], count: 260 }
    for (const [x, y, cx, cy] of [[150, 40, 150, 90], [196, 26, 184, 84], [298, 34, 300, 84], [338, 58, 322, 94]]) taper(ctx, [cx, 130, cx + (cx - x) * 0.6, cy, x, y], 15, 6, '#d6a29f', 0.9)
    for (const [i, x] of [128, 168, 208, 248, 288, 328, 360].entries()) { taper(ctx, [x + 8, 200, x + 14, 238, x + 4, 282], 20, 10, '#a86c74', 0.8); taper(ctx, [x - 8, 200, x - 14 - (i % 2) * 4, 240, x - 10, 288], 21, 12, '#dfaeaa'); dot(ctx, x - 10, 287, 7.5, '#f0c9c2') }
    flesh(ctx, shape([92, 172, 100, 108, 190, 98, 290, 88, 372, 128, 398, 166, 376, 206, 330, 230, 230, 230, 122, 232, 92, 172]), skin)
    for (let i = 0; i < 9; i++) { const a = 1.9 + i * 0.32; taper(ctx, [104, 190, 104 + Math.cos(a) * 16, 194 + Math.sin(a) * 16, 104 + Math.cos(a) * 30, 200 + Math.sin(a) * 26], 8, 6, '#f2c9c1') }
  },
  sponge(ctx, random) {
    for (const [x, top, w, foot] of [[150, 96, 34, 186], [326, 120, 30, 300], [240, 34, 58, 240]]) {
      taper(ctx, [foot, 300, (x + foot) / 2, 250, x, top + w * 2.3], 5, 9, '#cfdcd8', 0.9)
      const cup = shape([x - w, top, x - w * 1.25, top + w * 1.4, x - w * 0.3, top + w * 2.4, x, top + w * 2.6, x + w * 0.3, top + w * 2.4, x + w * 1.25, top + w * 1.4, x + w, top, x, top + w * 0.4, x - w, top])
      flesh(ctx, cup, { base: '#9fb9ba', light: '#f4ffff', dark: '#4c6670', random, box: [x - w * 1.3, top, w * 2.6, w * 2.6], alpha: 0.72 })
      ctx.save(); ctx.clip(cup); ctx.strokeStyle = '#f3ffff'; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.6; ctx.beginPath()
      for (let i = -14; i < 30; i++) { const y = top + i * w * 0.16; ctx.moveTo(x - w * 1.3, y); ctx.lineTo(x + w * 1.3, y + w * 1.1); ctx.moveTo(x + w * 1.3, y); ctx.lineTo(x - w * 1.3, y + w * 1.1) }
      ctx.stroke(); ctx.restore()
      ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.85; ctx.lineWidth = 2.2; ctx.fillStyle = '#20343b'; ctx.beginPath(); ctx.ellipse(x, top + 2, w, w * 0.26, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore()
      for (let i = 0; i < 18; i++) { const a = (i / 17) * Math.PI; strokes(ctx, [line(x - Math.cos(a) * w, top - Math.sin(a) * w * 0.2, x - Math.cos(a) * w * 1.1, top - 6, x - Math.cos(a) * w * 1.14, top - 11 - random() * 6)], '#ffffff', 0.8, 0.7) }
    }
  },
  snailfish(ctx, random) {
    const skin = { base: '#d2b1b0', light: '#fff6f0', dark: '#7d5566', spots: '#f0d8d2', random, box: [50, 90, 400, 120], count: 200 }
    flesh(ctx, shape([150, 106, 260, 82, 380, 118, 440, 134, 462, 152, 436, 160, 376, 172, 270, 204, 160, 192, 240, 150, 150, 106]), { ...skin, alpha: 0.5 })
    flesh(ctx, shape([54, 146, 60, 104, 122, 98, 186, 94, 250, 126, 360, 146, 452, 152, 360, 164, 250, 178, 186, 206, 118, 200, 60, 192, 54, 146]), { ...skin, alpha: 0.9, inside: () => { glow(ctx, 176, 164, 50, '#8c3f52', 0.5); glow(ctx, 128, 122, 50, '#ffffff', 0.45) } })
    strokes(ctx, [line(190, 140, 300, 146, 440, 153)], '#fff4ee', 2.6, 0.55)
    for (let i = 0; i < 22; i++) { const x = 200 + i * 10; strokes(ctx, [line(x, 143, x + 5, 132, x + 12, 126 + i * 0.7), line(x, 149, x + 5, 160, x + 12, 170 - i * 0.6)], '#fff4ee', 0.9, 0.3) }
    flesh(ctx, shape([132, 168, 160, 172, 182, 206, 178, 232, 150, 226, 124, 214, 120, 186]), { ...skin, alpha: 0.75 })
    strokes(ctx, [line(56, 158, 72, 168, 92, 164)], '#8b5563', 2, 0.7); dot(ctx, 86, 134, 4.6, '#17131a'); dot(ctx, 85, 133, 1.5, '#fff')
  },
  amphipod(ctx, random) {
    const one = (x, y, s, turn, alpha) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(s, s); ctx.globalAlpha = alpha
      for (let i = 0; i < 7; i++) taper(ctx, [-44 + i * 16, 14, -50 + i * 18, 44, -34 + i * 20 + (i > 3 ? 14 : -8), 66 - Math.abs(i - 3) * 4], 7, 1.4, '#d8b698', alpha)
      strokes(ctx, [line(-78, -6, -112, -22, -140, 2), line(-78, 0, -106, 4, -126, 26)], '#efd8c0', 1.7, alpha * 0.9)
      for (let i = 9; i >= 0; i--) { const t = i / 9, a = -2.5 + t * 2.4, px = Math.cos(a) * 78 + 4, py = Math.sin(a) * 50 + 34, w = 25 - Math.abs(t - 0.4) * 20; ctx.save(); ctx.translate(px, py); ctx.rotate(a + Math.PI / 2); flesh(ctx, shape([-13, -w * 0.62, 0, -w, 13, -w * 0.62, 17, w * 0.4, 9, w, 0, w * 1.1, -10, w, -17, w * 0.4, -13, -w * 0.62]), { base: '#d9b595', light: '#fff6e6', dark: '#855a45', spots: '#f3dcc2', random, box: [-20, -w, 40, w * 2.2], count: 14, alpha: alpha * 0.94 }); ctx.restore() }
      dot(ctx, -64, 2, 4.4, '#7a2f22', alpha)
      ctx.restore()
    }
    one(372, 88, 0.5, 0.5, 0.6); one(92, 222, 0.42, -0.4, 0.55); one(238, 136, 1.12, -0.08, 1)
  },
}

/** 바닥에 붙어 사는 생물은 물결치지 않고, 창 아래쪽에 붙어 지나간다. */
export const GROUNDED = new Set(['yeti', 'tubeworm', 'tripod', 'seapig', 'sponge'])
const SCALE = { whale: 1.75, squid: 1.35, angler: 0.85, gulper: 1.05, yeti: 0.8, tubeworm: 1, dumbo: 0.9, tripod: 0.95, seapig: 0.75, sponge: 0.95, snailfish: 1, amphipod: 0.95 }

/** murk: 물빛. 멀리 있는 것처럼 살짝 물든다. */
export function bakeLife(id, width, murk) {
  const scale = width / LIFE_W, canvas = canvasOf(LIFE_W * scale, LIFE_H * scale), ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  PAINT[id](ctx, seeded(id.length * 97 + id.charCodeAt(0)))
  if (GROUNDED.has(id)) { // 발치는 흙먼지에 묻혀 흐려진다
    const fade = ctx.createLinearGradient(0, LIFE_H * 0.86, 0, LIFE_H); fade.addColorStop(0, '#0000'); fade.addColorStop(1, '#000')
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = fade; ctx.fillRect(0, LIFE_H * 0.86, LIFE_W, LIFE_H * 0.14); ctx.globalCompositeOperation = 'source-over'
  }
  if (murk) { ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.2; ctx.fillStyle = murk; ctx.fillRect(0, 0, LIFE_W, LIFE_H) }
  return { canvas, size: SCALE[id] }
}
