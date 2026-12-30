/** 성당: 화면 배치, 돌벽과 창틀, 하늘, 장미창, 바닥. */
import { canvasOf, seeded } from './arcadeStage.js'
import { COLS, PETALS, ROWS } from './tetris.js'
import { cloudy, lightOf, makeNoise } from './tetrisGlass.js'

/** 폰을 눕힌 낮은 화면은 장미창과 버튼을 창 양옆으로 보낸다. */
export function planChurch(width, height) {
  const flat = height < 480 && width > height
  const wide = !flat && width >= 900
  const top = flat ? 32 : Math.max(74, Math.min(150, height * 0.155))
  const bottom = flat ? 40 : wide ? Math.max(110, height * 0.17) : 112
  const cell = Math.max(10, Math.floor(Math.min((height - top - bottom) / ROWS, (width - 124) / COLS)))
  const w = cell * COLS, h = cell * ROWS
  const x = Math.round((width - w) / 2), y = Math.round(height - bottom - h)
  const gap = flat ? 26 : 34
  const roomy = x > cell * 6.5
  const lane = roomy ? Math.min(cell * (flat ? 5.4 : 4.6), 150) : x - 26, mini = lane / 4.8
  const side = roomy ? gap : 19
  const arch = y - (flat ? 12 : Math.max(22, top * 0.3))
  const rose = flat
    ? { x: x + w + gap + lane + (width - x - w - gap - lane) / 2, y: 62, r: 46 }
    : { x: x + w / 2, y: y - top * 0.44, r: top * 0.36 }
  return {
    flat, wide, width, height, cell, dpr: 1,
    board: { x, y, w, h }, apex: flat ? 6 : Math.max(5, y - top + 4), arch, rose,
    hold: { x: x - side - lane, y: flat ? 30 : y, w: lane, h: mini * 5.4 },
    next: { x: x + w + side, y: flat ? 30 : y, w: lane, h: mini * 13.4 },
    mini, floor: y + h + cell * 0.55,
  }
}

function pointed(ctx, x, y, w, h, rise) {
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + rise)
  ctx.bezierCurveTo(x, y + rise * 0.45, x + w * 0.28, y + rise * 0.12, x + w / 2, y)
  ctx.bezierCurveTo(x + w * 0.72, y + rise * 0.12, x + w, y + rise * 0.45, x + w, y + rise)
  ctx.lineTo(x + w, y + h); ctx.closePath()
}

/** 창 넷(가운데, 보관, 다음, 떨어진 장미창)의 구멍. */
function openings(plan) {
  const { board, apex, hold, next } = plan
  const lancet = (box) => (ctx) => pointed(ctx, box.x, box.y, box.w, box.h, box.w * 0.62)
  return [
    (ctx) => pointed(ctx, board.x, apex, board.w, board.y + board.h - apex, Math.max(plan.arch - apex, 20)),
    lancet(hold), lancet(next),
  ]
}

function stoneTile(seed, size = 256) {
  const canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size), noise = makeNoise(seed), random = seeded(seed)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // 64칸마다 되풀이되는 잡음이라 이어 붙여도 금이 보이지 않는다.
    const v = noise(x / 2, y / 2) * 0.3 + noise(x / 16, y / 16) * 0.35 + random() * 0.35, i = (y * size + x) * 4
    const tone = v > 0.5 ? 255 : 0
    image.data[i] = image.data[i + 1] = image.data[i + 2] = tone
    image.data[i + 3] = Math.min(255, Math.abs(v - 0.5) * 130)
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

export function bakeWall(plan, dpr) {
  const { width, height, board, floor } = plan
  const canvas = canvasOf(width * dpr, height * dpr), ctx = canvas.getContext('2d'), random = seeded(8)
  ctx.scale(dpr, dpr)
  ctx.fillStyle = '#6a5d5b'; ctx.fillRect(0, 0, width, floor)
  // 크기가 제각각인 다듬은 돌
  const course = plan.wide ? 84 : 54
  for (let y = floor - course, row = 0; y > -course; y -= course, row++) for (let x = -random() * course * 2; x < width;) {
    const w = course * (1.2 + random() * 1.1), tone = random()
    ctx.fillStyle = tone > 0.5 ? `rgba(196,186,184,${(tone - 0.5) * 0.22})` : `rgba(12,10,22,${(0.5 - tone) * 0.34})`
    ctx.fillRect(x, y, w - 1.6, course - 1.6)
    ctx.fillStyle = 'rgba(230,222,216,.08)'; ctx.fillRect(x, y, w - 1.6, 1.2)
    ctx.fillStyle = 'rgba(14,8,14,.42)'; ctx.fillRect(x, y + course - 1.6, w, 1.6); ctx.fillRect(x + w - 1.6, y, 1.6, course)
    x += w
  }
  const grain = ctx.createPattern(stoneTile(3), 'repeat')
  grain.setTransform?.(new DOMMatrix().scale(1 / dpr))
  ctx.fillStyle = grain; ctx.globalAlpha = 0.8; ctx.fillRect(0, 0, width, floor); ctx.globalAlpha = 1
  // 벽은 창에서 멀수록 어둡다.
  const shade = ctx.createRadialGradient(width / 2, board.y + board.h * 0.55, board.w * 0.5, width / 2, board.y + board.h * 0.55, Math.max(width, height) * 0.72)
  shade.addColorStop(0, 'rgba(10,8,18,0)'); shade.addColorStop(1, 'rgba(8,6,16,.8)')
  ctx.fillStyle = shade; ctx.fillRect(0, 0, width, floor)

  const holes = openings(plan), mould = plan.cell, slim = board.x > plan.cell * 6.5 ? 1 : 0.62
  const frame = (path, scale) => {
    const strokes = [[1.05, '#1b1a21'], [0.9, '#7f716c'], [0.72, '#3a3136'], [0.6, '#9d8e86'], [0.4, '#564a4c'], [0.26, '#bfae9f'], [0.14, '#26242c']]
    ctx.lineJoin = 'miter'
    for (const [size, color] of strokes) { ctx.beginPath(); path(ctx); ctx.lineWidth = mould * size * 2 * scale; ctx.strokeStyle = color; ctx.stroke() }
  }
  frame(holes[1], 0.42 * slim); frame(holes[2], 0.42 * slim); frame(holes[0], 0.62 * slim)
  if (plan.flat) frame((c) => c.arc(plan.rose.x, plan.rose.y, plan.rose.r, 0, Math.PI * 2), 0.42)
  // 창턱
  const sill = plan.cell * 0.55, left = board.x - mould * 0.9, wide = board.w + mould * 1.8
  ctx.fillStyle = '#b09f92'; ctx.fillRect(left, board.y + board.h, wide, sill * 0.45)
  ctx.fillStyle = '#5b4d4b'; ctx.fillRect(left, board.y + board.h + sill * 0.45, wide, sill * 0.55)
  ctx.globalCompositeOperation = 'destination-out'
  for (const path of holes) { ctx.beginPath(); path(ctx); ctx.fill() }
  if (plan.flat) { ctx.beginPath(); ctx.arc(plan.rose.x, plan.rose.y, plan.rose.r, 0, Math.PI * 2); ctx.fill() }
  ctx.globalCompositeOperation = 'source-over'

  // 창 위쪽을 채우는 돌 장식. 장미창과 양옆 잎 모양 구멍만 뚫린다.
  ctx.save()
  ctx.beginPath(); holes[0](ctx); ctx.rect(board.x - 50, board.y, board.w + 100, height); ctx.clip('evenodd')
  ctx.beginPath(); ctx.rect(board.x, 0, board.w, board.y); ctx.clip()
  ctx.fillStyle = '#7d6f6b'; ctx.fillRect(board.x, 0, board.w, board.y)
  ctx.fillStyle = grain; ctx.fillRect(board.x, 0, board.w, board.y)
  ctx.fillStyle = '#a49c9d'; ctx.fillRect(board.x, board.y - 3, board.w, 1.4)
  ctx.fillStyle = '#1b1a21'; ctx.fillRect(board.x, board.y - 1.6, board.w, 1.6)
  if (!plan.flat) {
    const { rose } = plan, ring = (r, color, line) => { ctx.beginPath(); ctx.arc(rose.x, rose.y, r, 0, Math.PI * 2); ctx.strokeStyle = color; ctx.lineWidth = line; ctx.stroke() }
    ring(rose.r + 5, '#1f1d25', 3); ring(rose.r + 3, '#928b8d', 2.4); ring(rose.r + 1, '#5c5861', 2)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath(); ctx.arc(rose.x, rose.y, rose.r, 0, Math.PI * 2); ctx.fill()
    const leafX = board.w * 0.335, leafY = board.y - Math.max(13, rose.r * 0.36), size = Math.max(7, rose.r * 0.24)
    for (const sign of [-1, 1]) for (const [dx, dy] of [[0, -0.8], [-0.75, 0.45], [0.75, 0.45]]) { ctx.beginPath(); ctx.arc(rose.x + sign * leafX + dx * size, leafY + dy * size * 0.9, size * 0.72, 0, Math.PI * 2); ctx.fill() }
  }
  ctx.restore()
  return canvas
}

/** 새벽, 한낮, 노을, 달밤. tint는 빈 창으로 드는 빛의 색이다. */
export const SKIES = [
  { stops: ['#43408a', '#9a639f', '#f0927f', '#ffd39a'], cloud: [255, 208, 190], tint: [255, 205, 180] },
  { stops: ['#2a67a8', '#5e9fcd', '#a6cfe0', '#dcebe6'], cloud: [255, 255, 255], tint: [225, 240, 255] },
  { stops: ['#43244f', '#a1384a', '#ea7a3b', '#ffc665'], cloud: [255, 176, 120], tint: [255, 180, 110] },
  { stops: ['#0a1130', '#182a5a', '#31528a', '#5f86ae'], cloud: [130, 160, 215], tint: [165, 195, 255], moon: true },
]

export function bakeSky(plan, sky, index) {
  const { board, apex } = plan, w = 128, h = Math.round((w * (board.y + board.h - apex)) / board.w)
  const canvas = canvasOf(w, h), ctx = canvas.getContext('2d'), noise = makeNoise(40 + index)
  const wash = ctx.createLinearGradient(0, 0, 0, h)
  sky.stops.forEach((color, i) => wash.addColorStop(i / (sky.stops.length - 1), color))
  ctx.fillStyle = wash; ctx.fillRect(0, 0, w, h)
  const veil = canvasOf(w, h), image = veil.getContext('2d').createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, v = cloudy(noise, x / 34 + 3, y / 13)
    for (let c = 0; c < 3; c++) image.data[i + c] = sky.cloud[c]
    image.data[i + 3] = Math.max(0, v - 0.47) * 620 * (0.35 + 0.65 * (y / h))
  }
  veil.getContext('2d').putImageData(image, 0, 0)
  if (sky.moon) {
    const random = seeded(4)
    for (let i = 0; i < 46; i++) { ctx.fillStyle = `rgba(235,242,255,${0.3 + random() * 0.6})`; ctx.fillRect(random() * w, random() * h * 0.7, 0.8, 0.8) }
    const halo = ctx.createRadialGradient(w * 0.7, h * 0.33, 4, w * 0.7, h * 0.33, 44)
    halo.addColorStop(0, 'rgba(220,232,255,.75)'); halo.addColorStop(0.2, 'rgba(190,212,255,.25)'); halo.addColorStop(1, 'rgba(190,212,255,0)')
    ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#f4f3e6'; ctx.beginPath(); ctx.arc(w * 0.7, h * 0.33, 9, 0, Math.PI * 2); ctx.fill()
  }
  ctx.drawImage(veil, 0, 0)
  return canvas
}

/** 빈 창의 격자. 칸을 세기 쉽게 다섯 칸마다 쇠막대가 지난다. */
export function bakeGrid(plan, dpr) {
  const { board, cell } = plan, canvas = canvasOf(board.w * dpr, board.h * dpr), ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  ctx.fillStyle = 'rgba(14,12,32,.2)'; ctx.fillRect(0, 0, board.w, board.h)
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2) { ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(x * cell, y * cell, cell, cell) }
  ctx.fillStyle = 'rgba(8,7,18,.34)'
  for (let x = 1; x < COLS; x++) ctx.fillRect(x * cell - 0.5, 0, 1, board.h)
  for (let y = 1; y < ROWS; y++) ctx.fillRect(0, y * cell - 0.5, board.w, 1)
  for (let y = 5; y < ROWS; y += 5) { ctx.fillStyle = 'rgba(16,14,22,.75)'; ctx.fillRect(0, y * cell - 1.2, board.w, 2.4); ctx.fillStyle = 'rgba(190,188,200,.22)'; ctx.fillRect(0, y * cell - 1.2, board.w, 0.7) }
  return canvas
}

export function bakeRose(rose, kinds, glass, dpr) {
  const size = rose.r * 2, canvas = canvasOf(size * dpr, size * dpr), ctx = canvas.getContext('2d'), r = rose.r
  ctx.scale(dpr, dpr); ctx.translate(r, r)
  ctx.fillStyle = '#3b3841'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill()
  const petal = (i) => {
    const a = (i / PETALS) * Math.PI * 2 - Math.PI / 2, half = Math.PI / PETALS * 0.84
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * r * 0.33, Math.sin(a) * r * 0.33)
    ctx.lineTo(Math.cos(a - half) * r * 0.72, Math.sin(a - half) * r * 0.72)
    ctx.arc(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, r * 0.19, a - Math.PI / 2 - 0.1, a + Math.PI / 2 + 0.1)
    ctx.closePath()
  }
  for (let i = 0; i < PETALS; i++) {
    ctx.save(); petal(i); ctx.clip()
    if (kinds[i]) ctx.drawImage(glass.textures[kinds[i]], (i % 2) * glass.px * 1.4, 0, glass.px * 2, glass.px * 2, -r, -r, size, size)
    else { ctx.globalCompositeOperation = 'destination-out'; ctx.fillRect(-r, -r, size, size); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(14,12,32,.5)'; ctx.fillRect(-r, -r, size, size) }
    ctx.restore()
    petal(i); ctx.lineWidth = Math.max(1.4, r * 0.05); ctx.strokeStyle = '#17151d'; ctx.stroke()
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2)
  const heart = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.25)
  heart.addColorStop(0, kinds.length >= PETALS ? '#fffbe2' : '#c9b06a'); heart.addColorStop(1, lightOf('O', 0.9))
  ctx.fillStyle = heart; ctx.fill(); ctx.lineWidth = Math.max(1.4, r * 0.06); ctx.strokeStyle = '#17151d'; ctx.stroke()
  return canvas
}

/** 바닥 돌. 줄눈과 결만 따로 구워 색빛 위에 덮는다. */
export function bakeFloor(plan, dpr) {
  const { width, height, floor } = plan, depth = height - floor
  const slab = canvasOf(width * dpr, depth * dpr), joints = canvasOf(width * dpr, depth * dpr)
  const base = slab.getContext('2d'), top = joints.getContext('2d')
  base.scale(dpr, dpr); top.scale(dpr, dpr)
  const wash = base.createLinearGradient(0, 0, 0, depth)
  wash.addColorStop(0, '#201d28'); wash.addColorStop(1, '#2e2a35')
  base.fillStyle = wash; base.fillRect(0, 0, width, depth)
  const grain = top.createPattern(stoneTile(21), 'repeat')
  grain.setTransform?.(new DOMMatrix().scale(1.6 / dpr, 0.7 / dpr))
  top.fillStyle = grain; top.globalAlpha = 0.6; top.fillRect(0, 0, width, depth); top.globalAlpha = 1
  const random = seeded(15), rows = 5, line = (y) => depth * (y / rows) ** 1.5
  const vanish = -depth * 1.3, cx = width / 2, reach = Math.max(width, 700)
  for (let r = 0; r < rows; r++) {
    const y0 = line(r), y1 = line(r + 1), step = reach / 9, shift = (r % 2) * step * 0.5
    for (let i = -9; i <= 9; i++) {
      const at = (y, k) => cx + ((k * step + shift) * (y - vanish)) / (depth - vanish)
      top.fillStyle = `rgba(6,4,14,${random() * 0.22})`
      top.beginPath(); top.moveTo(at(y0, i), y0); top.lineTo(at(y0, i + 1), y0); top.lineTo(at(y1, i + 1), y1); top.lineTo(at(y1, i), y1); top.fill()
      top.strokeStyle = 'rgba(6,4,12,.75)'; top.lineWidth = 1 + r * 0.25
      top.beginPath(); top.moveTo(at(y0, i), y0); top.lineTo(at(y1, i), y1); top.lineTo(at(y1, i + 1), y1); top.stroke()
    }
  }
  const dark = top.createLinearGradient(0, 0, 0, Math.min(20, depth * 0.3))
  dark.addColorStop(0, 'rgba(4,3,10,.75)'); dark.addColorStop(1, 'rgba(4,3,10,0)')
  top.fillStyle = dark; top.fillRect(0, 0, width, depth)
  return { slab, joints }
}
