/** 인쇄 양철로 만든 무대: 하늘판, 산, 구름, 땅, 조종판. 자리와 색이 바뀔 때만 다시 굽는다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { bump, dots, forge } from './tinMetal.js'

const TAU = Math.PI * 2
export const PRINTS = {
  sunset: { sky: ['#3f8f8e', '#7db3a2', '#c9d3a9', '#f1e2b4'], ink: '#7c3324', far: '#8fb08a', near: '#cd8743', soil: '#a4512f', deep: '#64301f', turf: '#d9a83c', cloud: '#efdfb8', pattern: '#e6b45c' },
  forest: { sky: ['#5d8a63', '#93b47c', '#cdd195', '#f0e7ba'], ink: '#1f3b34', far: '#b0573c', near: '#7d3a30', soil: '#6d6b36', deep: '#3c4527', turf: '#8fa644', cloud: '#e9e0bd', pattern: '#c8b45c' },
  frost: { sky: ['#1b2c4c', '#33527a', '#7d9fb0', '#dbdcc4'], ink: '#101d36', far: '#7fa0ad', near: '#44617f', soil: '#577184', deep: '#2f4358', turf: '#dfe4d8', cloud: '#dfe0cf', pattern: '#a9c3c6' },
}

const cap = (w, h, unit, most) => Math.min(unit, Math.sqrt(most / (w * h)))
const screw = (ctx, x, y, r) => { bump(ctx, x, y, r, '#f4f4f4', 'rgba(128,128,128,0)'); ctx.strokeStyle = '#303030'; ctx.lineWidth = r * 0.34; ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.32); ctx.lineTo(x + r * 0.6, y + r * 0.32); ctx.stroke() }
const screwInk = (ctx, x, y, r) => { ctx.fillStyle = '#b98c45'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3b2a18'; ctx.lineWidth = r * 0.3; ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.32); ctx.lineTo(x + r * 0.6, y + r * 0.32); ctx.stroke() }

const starPath = (ctx, x, y, s, inner = 0.42) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? s * inner : s; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) } ctx.closePath() }

/** 하늘에 찍힌 그림: 바람계곡은 연, 버섯숲은 열기구, 얼음별은 별 */
const SKY_PRINTS = {
  sunset(ctx, x, y, s, tilt, colors) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt)
    for (const [side, color] of [[-1, colors[0]], [1, colors[1]]]) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(side * s * 0.68, -s * 0.16); ctx.lineTo(0, s * 0.9); ctx.fill() }
    ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = Math.max(0.8, s * 0.06); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s * 0.9); ctx.moveTo(-s * 0.68, -s * 0.16); ctx.lineTo(s * 0.68, -s * 0.16); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.bezierCurveTo(s * 0.7, s * 1.5, -s * 0.6, s * 1.9, s * 0.2, s * 2.6); ctx.stroke()
    ctx.fillStyle = colors[0]; for (const [bx, by] of [[0.2, 1.36], [-0.05, 1.9], [0.15, 2.46]]) { ctx.beginPath(); ctx.moveTo(bx * s, by * s); ctx.lineTo((bx - 0.3) * s, (by - 0.14) * s); ctx.lineTo((bx - 0.24) * s, (by + 0.18) * s); ctx.moveTo(bx * s, by * s); ctx.lineTo((bx + 0.3) * s, (by - 0.1) * s); ctx.lineTo((bx + 0.24) * s, (by + 0.2) * s); ctx.fill() }
    ctx.restore()
  },
  forest(ctx, x, y, s, tilt, colors) {
    const skin = () => { ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.95); ctx.bezierCurveTo(-s * 1.15, s * 0.1, -s * 0.8, -s, 0, -s); ctx.bezierCurveTo(s * 0.8, -s, s * 1.15, s * 0.1, s * 0.2, s * 0.95); ctx.closePath() }
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt * 0.3); skin(); ctx.fillStyle = colors[0]; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = colors[1]; ctx.fillRect(-s, -s * 0.34, s * 2, s * 0.5); ctx.fillStyle = '#f3e5c0'; ctx.fillRect(-s, -s * 0.42, s * 2, s * 0.09); ctx.fillRect(-s, s * 0.16, s * 2, s * 0.09); ctx.restore()
    ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = Math.max(0.8, s * 0.05); skin(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * 0.18, s * 0.95); ctx.lineTo(-s * 0.15, s * 1.3); ctx.moveTo(s * 0.18, s * 0.95); ctx.lineTo(s * 0.15, s * 1.3); ctx.stroke()
    ctx.fillStyle = '#a5682f'; ctx.fillRect(-s * 0.21, s * 1.28, s * 0.42, s * 0.3); ctx.strokeRect(-s * 0.21, s * 1.28, s * 0.42, s * 0.3); ctx.restore()
  },
  frost(ctx, x, y, s, tilt, colors) { ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); starPath(ctx, 0, 0, s * 0.8); ctx.fillStyle = colors[0]; ctx.fill(); ctx.strokeStyle = '#101d36'; ctx.lineWidth = 0.9; ctx.stroke(); ctx.restore() },
}
const PRINT_COLORS = { sunset: [['#c23a2e', '#f3e5c0'], ['#25666a', '#eab43c'], ['#eab43c', '#c9653a']], forest: [['#c9653a', '#eab43c'], ['#25666a', '#f0c04a'], ['#eab43c', '#25666a']], frost: [['#f0e2b4'], ['#e6c265'], ['#dfe4d8']] }

/** 하늘판. 가로 색띠와 구름띠 위에 연·열기구·별을 찍었다. */
export function forgeSky(field, w, h, unit, floorGap) {
  const print = PRINTS[field], random = seeded(field.length * 13 + 2), free = Math.max(80, h - floorGap)
  const many = Math.max(5, Math.round(w * free / 15500)), rows = Math.max(2, Math.round(Math.sqrt(many * free / w) * 1.2)), columns = Math.ceil(many / rows)
  const spots = Array.from({ length: many }, (_, i) => {
    const row = i % rows, column = Math.floor(i / rows)
    return { x: (column + 0.5 + (row % 2 ? 0.24 : -0.24) + (random() - 0.5) * 0.3) * w / columns, y: 34 + (row + 0.4 + random() * 0.4) * (free - 40) / rows, s: (field === 'frost' ? 9 : 13) + random() * 7, tilt: (random() - 0.5) * 0.9, pick: i % 3 }
  })
  const tiny = Array.from({ length: Math.round(w * free / 2600) }, () => [random() * w, random() * free, 0.9 + random() * 1.5])
  // 가로로 긴 구름띠. 아래쪽이 평평하고 위가 뭉게뭉게하다.
  const layers = Math.max(3, Math.round(free / 82))
  const bands = Array.from({ length: layers }, (_, i) => ({ y: 46 + (i + 0.55) * free / layers, from: (i % 2 ? 0.42 : -0.08) * w + random() * w * 0.12, long: w * (0.42 + random() * 0.2) }))
  const band = (ctx, { y, from, long }) => { ctx.beginPath(); ctx.moveTo(from, y); const n = Math.max(4, Math.round(long / 30)); for (let i = 0; i < n; i++) { const x = from + long * i / n, step = long / n; ctx.quadraticCurveTo(x + step / 2, y - 15 * Math.sin((i + 0.7) / (n + 0.4) * Math.PI) - 4, x + step, y - (i === n - 1 ? 0 : 3)) } ctx.lineTo(from + long, y + 3); ctx.lineTo(from, y + 3); ctx.closePath() }
  return forge({ width: w, height: h, unit: cap(w, h, unit, 460000), seed: 3 + field.length, age: 0.24, depth: 0.55, lustre: 0.5, buckle: 1.1,
    ink(ctx) {
      // 색판을 띠로 나눠 찍고, 띠 사이를 망점으로 잇는다.
      const tones = print.sky.map((color, i) => [[0, 0.3, 0.55, 0.78][i], color])
      tones.forEach(([from, color], i) => { ctx.fillStyle = color; ctx.fillRect(0, h * from, w, h * ((tones[i + 1]?.[0] ?? 1) - from) + 1) })
      tones.slice(0, 3).forEach(([, color], i) => dots(ctx, 0, h * tones[i + 1][0], w, h * 0.16, color, { step: 5, from: 0.95, to: 0 }))
      ctx.fillStyle = field === 'frost' ? '#9fbccb' : '#f6ecca'; ctx.globalAlpha = field === 'frost' ? 0.3 : 0.55
      for (const one of bands) { band(ctx, one); ctx.fill() }
      ctx.globalAlpha = 1; ctx.fillStyle = field === 'frost' ? '#e9e2c4' : '#f6ecca88'
      for (const [x, y, r] of tiny) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill() }
      for (const { x, y, s, tilt, pick } of spots) SKY_PRINTS[field](ctx, x, y, s, tilt, PRINT_COLORS[field][pick])
      ctx.strokeStyle = '#efdfb8'; ctx.lineWidth = 2.4; ctx.strokeRect(9, 9, w - 18, h + 20); ctx.strokeStyle = print.ink; ctx.lineWidth = 1; ctx.strokeRect(12.6, 12.6, w - 25.2, h + 20)
      for (const x of [20, w - 20]) screwInk(ctx, x, 20, 4.4)
    },
    relief(ctx) {
      ctx.fillStyle = '#a2a2a2'; for (const one of bands) { band(ctx, one); ctx.fill() }
      for (const { x, y, s } of spots) bump(ctx, x, y, s * 1.02, '#c8c8c8', 'rgba(128,128,128,0)')
      ctx.strokeStyle = '#d2d2d2'; ctx.lineWidth = 5; ctx.strokeRect(2, 2, w - 4, h + 20); ctx.strokeStyle = '#6a6a6a'; ctx.lineWidth = 1.4; ctx.strokeRect(6, 6, w - 12, h + 20)
      for (const x of [20, w - 20]) screw(ctx, x, 20, 5)
    } })
}

/** 철사에 매단 작은 양철 해. 얼음별에서는 초승달이다. */
export const CHARM = { w: 44, h: 44 }
export function forgeCharm(field, unit) {
  const shape = (ctx) => { ctx.beginPath(); if (field === 'frost') { ctx.arc(22, 22, 19, Math.PI * 0.42, Math.PI * 1.72); ctx.arc(29, 19, 14.5, Math.PI * 1.62, Math.PI * 0.56, true) } else ctx.arc(22, 22, 17, 0, TAU); ctx.closePath() }
  return forge({ width: 44, height: 44, unit, seed: 29, age: 0.34, depth: 1,
    ink(ctx) {
      shape(ctx); ctx.fillStyle = field === 'frost' ? '#efe5c0' : '#eab43c'; ctx.fill(); ctx.save(); ctx.clip(); dots(ctx, 0, 20, 44, 22, '#b9742a77', { step: 2.6, from: 0, to: 0.6 }); ctx.restore()
      ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = 1.3; ctx.lineCap = 'round'
      if (field === 'frost') { ctx.beginPath(); ctx.arc(9.6, 19, 2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.beginPath(); ctx.arc(11, 26, 3, Math.PI * 0.15, Math.PI * 0.8); ctx.stroke() } else {
        for (const x of [16, 28]) { ctx.beginPath(); ctx.arc(x, 20, 2.4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke() }
        ctx.beginPath(); ctx.arc(22, 23.4, 5, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke(); ctx.fillStyle = '#d2694b99'; for (const x of [12.6, 31.4]) { ctx.beginPath(); ctx.arc(x, 25, 2.4, 0, TAU); ctx.fill() }
      }
    },
    relief(ctx) { shape(ctx); ctx.fillStyle = '#c8c8c8'; ctx.fill(); ctx.save(); ctx.clip(); bump(ctx, 18, 17, 22, 'rgba(255,255,255,.8)', 'rgba(150,150,150,0)'); ctx.restore(); shape(ctx); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke() } })
}

/** 산 한 겹: 잘라낸 양철판. 가장자리가 접혀 빛난다. 버섯숲은 버섯, 얼음별은 눈 덮인 봉우리다. */
export function forgeRidge(field, near, w, unit) {
  const h = near ? 128 : 158, print = PRINTS[field], random = seeded(field.length * 7 + (near ? 1 : 2)), count = Math.max(3, Math.round(w / (near ? 128 : 168)))
  const peaks = Array.from({ length: count + 1 }, (_, i) => ({ x: (i + (random() - 0.5) * 0.4) * w / count, y: 14 + random() * h * 0.3, half: w / count * (0.62 + random() * 0.14) }))
  const outline = (ctx) => {
    ctx.beginPath()
    if (field === 'forest') {
      ctx.moveTo(-9, h + 9); ctx.lineTo(-9, h * 0.66)
      for (const { x, y, half } of peaks) { const cap = half * 0.66; ctx.lineTo(x - 7, h * 0.66); ctx.lineTo(x - 6, y + cap * 0.7); ctx.lineTo(x - cap, y + cap * 0.7); ctx.bezierCurveTo(x - cap, y - cap * 0.2, x + cap, y - cap * 0.2, x + cap, y + cap * 0.7); ctx.lineTo(x + 6, y + cap * 0.7); ctx.lineTo(x + 7, h * 0.66) }
      ctx.lineTo(w + 9, h * 0.66); ctx.lineTo(w + 9, h + 9)
    } else {
      ctx.moveTo(-9, h + 9)
      const top = (x) => Math.min(...peaks.map((peak) => { const t = Math.abs(x - peak.x) / peak.half; return field === 'sunset' ? (t > 1 ? h * 0.72 : peak.y + (h * 0.72 - peak.y) * t * t * (3 - 2 * t)) : peak.y + (h * 0.7 - peak.y) * Math.min(1, t) }))
      for (let x = -9; x <= w + 9; x += 3) ctx.lineTo(x, top(x))
      ctx.lineTo(w + 9, h + 9)
    }
    ctx.closePath()
  }
  return forge({ width: w, height: h, unit: cap(w, h, unit, 220000), seed: near ? 31 : 17, age: 0.34, depth: 0.7, lustre: 0.5, buckle: 0.9,
    ink(ctx) {
      outline(ctx); ctx.fillStyle = near ? print.near : print.far; ctx.fill(); ctx.save(); ctx.clip()
      dots(ctx, 0, h * 0.3, w, h * 0.7, `${print.ink}88`, { step: 4.4, from: 0, to: near ? 0.8 : 0.62 })
      if (field === 'sunset') {
        // 능선을 따라 층층이 내려오는 밭 줄무늬
        for (let i = 1; i < 6; i++) { ctx.save(); ctx.translate(0, i * 17); outline(ctx); ctx.strokeStyle = i % 2 ? (near ? '#f3e5c0' : '#eee3b6') : (near ? '#9c382b' : '#3f7f74'); ctx.lineWidth = i % 2 ? 2 : 5; ctx.globalAlpha = 0.72; ctx.stroke(); ctx.restore() }
      }
      for (const { x, y, half } of peaks) {
        if (field === 'frost') { ctx.fillStyle = '#e8e6d2'; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x - half * 0.42, y + half * 0.5); ctx.lineTo(x - half * 0.16, y + half * 0.36); ctx.lineTo(x, y + half * 0.56); ctx.lineTo(x + half * 0.18, y + half * 0.36); ctx.lineTo(x + half * 0.44, y + half * 0.52); ctx.fill() }
        if (field === 'sunset') {
          for (const [dx, tall] of near ? [[-0.42, 20], [-0.3, 27]] : [[-0.5, 21], [0.34, 17], [0.44, 24]]) { const px = x + dx * half, py = y + Math.abs(dx) * half * 0.62 + 25; ctx.fillStyle = '#4a2c1c'; ctx.fillRect(px - 0.9, py - 5, 1.8, 7); ctx.fillStyle = near ? '#25666a' : '#3b6f52'; ctx.beginPath(); ctx.ellipse(px, py - 4 - tall / 2, tall * 0.23, tall / 2, 0, 0, TAU); ctx.fill() }
          if (near) { const px = x + half * 0.12, py = y + 34; ctx.fillStyle = '#f3e5c0'; ctx.fillRect(px - 9, py - 12, 18, 12); ctx.fillStyle = '#9c382b'; ctx.beginPath(); ctx.moveTo(px - 12, py - 11); ctx.lineTo(px, py - 21); ctx.lineTo(px + 12, py - 11); ctx.fill(); ctx.fillStyle = '#25666a'; ctx.fillRect(px - 2.4, py - 7, 4.8, 7) }
        }
        if (field === 'forest') { ctx.fillStyle = '#efdfb8'; for (const [dx, dy, r] of [[-0.3, 0.42, 0.11], [0.06, 0.26, 0.14], [0.36, 0.46, 0.09]]) { ctx.beginPath(); ctx.ellipse(x + dx * half, y + dy * half, r * half, r * half * 0.8, 0, 0, TAU); ctx.fill() } }
      }
      ctx.restore(); outline(ctx); ctx.strokeStyle = '#efdfb8'; ctx.lineWidth = 1.6; ctx.stroke()
    },
    relief(ctx) { outline(ctx); ctx.fillStyle = '#9a9a9a'; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4; ctx.stroke(); for (const { x, half } of peaks) bump(ctx, x + half * 0.5, h - 16, 3, '#ffffff', 'rgba(154,154,154,0)') } })
}

export const CLOUD = { w: 92, h: 44 }
export function forgeCloud(field, unit) {
  const shape = (ctx) => { ctx.beginPath(); ctx.moveTo(12, 38); ctx.bezierCurveTo(-2, 38, 0, 20, 15, 22); ctx.bezierCurveTo(15, 6, 38, 2, 43, 14); ctx.bezierCurveTo(52, 2, 74, 8, 72, 21); ctx.bezierCurveTo(92, 18, 94, 38, 78, 38); ctx.closePath() }
  return forge({ width: CLOUD.w, height: CLOUD.h, unit, seed: 9, age: 0.36, depth: 1,
    ink(ctx) { shape(ctx); ctx.fillStyle = PRINTS[field].cloud; ctx.fill(); ctx.save(); ctx.clip(); dots(ctx, 0, 18, 92, 24, `${PRINTS[field].ink}77`, { step: 3, from: 0, to: 0.66 }); ctx.restore() },
    relief(ctx) { shape(ctx); ctx.fillStyle = '#8a8a8a'; ctx.fill(); ctx.save(); ctx.clip(); for (const [x, y, r] of [[18, 30, 16], [36, 20, 20], [58, 20, 20], [76, 30, 15]]) bump(ctx, x, y, r, 'rgba(255,255,255,.55)', 'rgba(200,200,200,0)'); ctx.restore(); shape(ctx); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke() } })
}

/** 땅판의 인쇄 면. 실제 모양은 지형대로 잘라 쓴다. */
export function forgeSoil(field, w, h, unit) {
  const print = PRINTS[field], row = 27
  const wave = (ctx, y) => { ctx.beginPath(); for (let x = -10; x <= w + 10; x += 5) ctx.lineTo(x, y + Math.sin(x * 0.045 + y * 0.09) * 4.6) }
  return forge({ width: w, height: h, unit: cap(w, h, unit, 380000), seed: 41, age: 0.42, depth: 0.75, lustre: 0.5, buckle: 0.7,
    ink(ctx) {
      ctx.fillStyle = print.soil; ctx.fillRect(0, 0, w, h); ctx.fillStyle = print.deep; ctx.fillRect(0, h * 0.68, w, h)
      dots(ctx, 0, h * 0.28, w, h * 0.42, print.deep, { step: 5, from: 0, to: 0.98 })
      for (let y = 34, i = 0; y < h; y += row, i++) {
        wave(ctx, y); ctx.strokeStyle = i % 2 ? `${print.pattern}cc` : '#efdfb8aa'; ctx.lineWidth = i % 2 ? 2.6 : 1.4; ctx.stroke()
        ctx.fillStyle = `${print.pattern}bb`; for (let x = 16 + (i % 2) * 21; x < w; x += 42) { const v = y + 13 + Math.sin(x * 0.045 + y * 0.09) * 4.6; ctx.beginPath(); ctx.moveTo(x, v - 4.4); ctx.lineTo(x + 5.4, v); ctx.lineTo(x, v + 4.4); ctx.lineTo(x - 5.4, v); ctx.fill() }
      }
    },
    relief(ctx) { for (let y = 34, i = 0; y < h; y += row, i++) { wave(ctx, y); ctx.strokeStyle = '#d8d8d8'; ctx.lineWidth = 5; ctx.stroke(); wave(ctx, y + 4.4); ctx.strokeStyle = '#5c5c5c'; ctx.lineWidth = 1.6; ctx.stroke() } } })
}

/** 지형대로 자른 땅. 구덩이 가장자리는 말려 올라가 은빛이 드러난다. */
export function cutGround(ctx, { ground, craters, print, soil, view, width, dpr, left, right, part = null }) {
  const X = (x) => (view.x(x) - left) * dpr, Y = (y) => view.y(y) * dpr, unit = view.scale * dpr, end = (right - left) * dpr, step = Math.max(1, Math.round(1.6 / view.scale))
  const top = () => { ctx.beginPath(); ctx.moveTo(-9, Y(ground[0])); for (let x = 0; x <= width; x += step) ctx.lineTo(X(x), Y(ground[x])); ctx.lineTo(X(width), Y(ground[width])); ctx.lineTo(end + 9, Y(ground[width])) }
  // 한 군데만 바뀌었으면 그 세로 띠만 지우고 다시 그린다.
  const strip = part && { x: Math.max(0, Math.floor(X(part.x - part.r - 34))), to: Math.min(end, Math.ceil(X(part.x + part.r + 34))) }
  const { width: cw, height: ch } = ctx.canvas
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.save()
  if (strip) { ctx.beginPath(); ctx.rect(strip.x, 0, strip.to - strip.x, ch); ctx.clip() }
  ctx.clearRect(0, 0, cw, ch)
  ctx.save(); top(); ctx.lineTo(end + 9, ch + 9); ctx.lineTo(-9, ch + 9); ctx.closePath(); ctx.clip()
  ctx.drawImage(soil, 0, Y(225), end, ch - Y(225))
  ctx.lineJoin = 'round'
  top(); ctx.strokeStyle = '#1d141088'; ctx.lineWidth = 34 * unit; ctx.stroke()
  top(); ctx.strokeStyle = print.turf; ctx.lineWidth = 27 * unit; ctx.stroke()
  // 잔디 띠의 톱니 무늬
  ctx.fillStyle = `${print.ink}55`
  for (let x = 4; x < width; x += 9) { const y = ground[Math.round(x)]; ctx.beginPath(); ctx.moveTo(X(x - 3.4), Y(y + 14.5)); ctx.lineTo(X(x), Y(y + 6)); ctx.lineTo(X(x + 3.4), Y(y + 14.5)); ctx.fill() }
  for (const { x, y, r, seed } of craters) {
    const random = seeded(seed), glow = ctx.createRadialGradient(X(x), Y(y), r * 0.6 * unit, X(x), Y(y), (r + 26) * unit)
    glow.addColorStop(0, '#2a1c14'); glow.addColorStop(0.62, '#2a1c14'); glow.addColorStop(0.82, '#2a1c14b0'); glow.addColorStop(1, '#2a1c1400')
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(X(x), Y(y), (r + 26) * unit, 0, TAU); ctx.fill()
    // 제멋대로 긁히고 떨어져 나간 칠 조각
    for (let i = 0; i < 15; i++) {
      const a = 0.25 + random() * 2.64, from = r + 3 + random() * 11, px = x + Math.cos(a) * from, py = y + Math.sin(a) * from, lean = random() * 3.14, long = 2 + random() * 5.4, thin = 0.7 + random() * 1.5
      ctx.fillStyle = random() < 0.5 ? '#d9d3c3' : '#8f8a80'
      ctx.beginPath(); ctx.ellipse(X(px), Y(py), long * unit, thin * unit, lean, 0, TAU); ctx.fill()
    }
  }
  ctx.restore()
  // 접힌 윗단: 어두운 이음매, 밝은 능선, 얇은 그림자
  ctx.lineJoin = 'round'; ctx.save(); ctx.translate(0, 2.6 * unit); top(); ctx.strokeStyle = '#1a120e99'; ctx.lineWidth = 2.2 * unit; ctx.stroke(); ctx.restore()
  top(); ctx.strokeStyle = '#4a3c30'; ctx.lineWidth = 4 * unit; ctx.stroke()
  top(); ctx.strokeStyle = '#c9b98f'; ctx.lineWidth = 2.6 * unit; ctx.stroke()
  ctx.save(); ctx.translate(-0.3 * unit, -0.7 * unit); top(); ctx.strokeStyle = '#fff6da'; ctx.lineWidth = 0.9 * unit; ctx.stroke(); ctx.restore()
  // 찢긴 자리: 칠이 없는 은빛 단면
  for (const { x, y, r } of craters) {
    const torn = [], reachX = Math.min(width, Math.floor(x + r + 1))
    for (let at = Math.max(0, Math.ceil(x - r - 1)); at <= reachX; at++) torn.push(Math.abs(Math.hypot(at - x, ground[at] - y) - r) < 2.5 ? at : null)
    for (const [color, wide, lift] of [['#4c4740', 6, 0.8], ['#cfcabd', 4, 0], ['#ffffff', 1.3, -0.9]]) {
      ctx.strokeStyle = color; ctx.lineWidth = wide * unit; ctx.beginPath()
      let pen = false
      for (const at of torn) { if (at === null) { pen = false; continue } if (pen) ctx.lineTo(X(at), Y(ground[at] + lift)); else ctx.moveTo(X(at), Y(ground[at] + lift)); pen = true }
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** 조종판. 붉은 에나멜 판에 자리마다 움푹 파인 홈이 있다. */
export function forgePanel(panel, wells, unit, seed) {
  const { w, h } = panel
  const well = (ctx, { x, y, w: ww, h: hh, round }) => { ctx.beginPath(); if (round) ctx.arc(x + ww / 2 - panel.x, y + hh / 2 - panel.y, ww / 2 + 5, 0, TAU); else ctx.roundRect(x - 5 - panel.x, y - 4 - panel.y, ww + 10, hh + 8, 9) }
  const corners = [[11, 11], [w - 11, 11], [11, h - 11], [w - 11, h - 11]]
  return forge({ width: w, height: h, unit: cap(w, h, unit, 480000), seed, age: 0.36, depth: 0.7, lustre: 0.6, buckle: 0.8,
    ink(ctx) {
      ctx.fillStyle = '#2d7472'; ctx.fillRect(0, 0, w, h); dots(ctx, 0, h * 0.45, w, h * 0.55, '#0f3a3daa', { step: 4.4, from: 0, to: 0.72 })
      ctx.strokeStyle = '#efdfb8'; ctx.lineWidth = 1.6; ctx.strokeRect(5.5, 5.5, w - 11, h - 11)
      for (const one of wells) { well(ctx, one); ctx.fillStyle = one.color ?? '#8f3226'; ctx.fill(); ctx.strokeStyle = '#efdfb8'; ctx.lineWidth = 1.4; ctx.stroke() }
      for (const [x, y] of corners) screwInk(ctx, x, y, 4)
    },
    relief(ctx) {
      ctx.strokeStyle = '#e6e6e6'; ctx.lineWidth = 5; ctx.strokeRect(0, 0, w, h)
      for (const one of wells) { well(ctx, one); ctx.strokeStyle = '#dcdcdc'; ctx.lineWidth = 5; ctx.stroke(); well(ctx, one); ctx.fillStyle = '#5e5e5e'; ctx.fill() }
      for (const [x, y] of corners) screw(ctx, x, y, 4.6)
    } })
}

/** 각도 눈금판: 사분원. flip이면 왼쪽을 겨누는 탱크용으로 뒤집되 숫자는 바로 쓴다. */
export function forgeDial(size, unit, flip) {
  const cx = flip ? size - 13 : 13, cy = size - 13, r = size - 21, side = flip ? -1 : 1
  const at = (angle, d) => [cx + side * Math.cos(angle * Math.PI / 180) * d, cy - Math.sin(angle * Math.PI / 180) * d]
  const face = (ctx, d) => { ctx.beginPath(); ctx.moveTo(cx - side * 9, cy + 9); ctx.lineTo(cx + side * d, cy + 9); ctx.arc(cx, cy, d, flip ? Math.PI : 0, flip ? Math.PI * 1.5 : -Math.PI / 2, !flip); ctx.lineTo(cx - side * 9, cy - d); ctx.closePath() }
  return forge({ width: size, height: size, unit, seed: 13, age: 0.3, depth: 0.7, lustre: 0.8,
    ink(ctx) {
      face(ctx, r + 6); ctx.fillStyle = '#c08a34'; ctx.fill(); face(ctx, r); ctx.fillStyle = '#f0e2bd'; ctx.fill()
      ctx.save(); ctx.clip(); dots(ctx, 0, size * 0.4, size, size * 0.6, '#c79a5688', { step: 3, from: 0, to: 0.5 }); ctx.restore()
      ctx.strokeStyle = '#2b2320'; ctx.fillStyle = '#2b2320'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.max(9, size * 0.095)}px Stylish, sans-serif`
      for (let a = 0; a <= 90; a += 5) { const big = a % 15 === 0, [x1, y1] = at(a, r - 2), [x2, y2] = at(a, r - (big ? 10 : 6)); ctx.lineWidth = big ? 1.8 : 0.9; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); if (a % 30 === 0 || a === 45) { const [tx, ty] = at(a === 0 ? 4 : a === 90 ? 86 : a, r - 18); if (a !== 45) ctx.fillText(a, tx, ty) } }
      ctx.strokeStyle = '#b8322a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r * 0.5, flip ? Math.PI : -Math.PI / 2, flip ? Math.PI * 1.5 : 0); ctx.stroke()
    },
    relief(ctx) { face(ctx, r + 6); ctx.fillStyle = '#e8e8e8'; ctx.fill(); face(ctx, r); ctx.fillStyle = '#8c8c8c'; ctx.fill() } })
}

/** 태엽 눈금: 둥근 놋쇠 테와 크림색 눈금 고리 */
export const WIND = { from: Math.PI * 0.75, sweep: Math.PI * 1.5 }
export function forgeWinder(size, unit) {
  const c = size / 2, r = size / 2 - 2
  return forge({ width: size, height: size, unit, seed: 15, age: 0.3, depth: 0.9, lustre: 0.8,
    ink(ctx) {
      ctx.fillStyle = '#c08a34'; ctx.beginPath(); ctx.arc(c, c, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#f0e2bd'; ctx.beginPath(); ctx.arc(c, c, r - 6, 0, TAU); ctx.fill()
      for (let i = 0; i <= 20; i++) { const a = WIND.from + WIND.sweep * i / 20, big = i % 5 === 0; ctx.strokeStyle = i >= 16 ? '#b8322a' : '#2b2320'; ctx.lineWidth = big ? 2 : 1; ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * (r - 8), c + Math.sin(a) * (r - 8)); ctx.lineTo(c + Math.cos(a) * (r - (big ? 15 : 12)), c + Math.sin(a) * (r - (big ? 15 : 12))); ctx.stroke() }
      ctx.fillStyle = '#25666a'; ctx.beginPath(); ctx.arc(c, c, r * 0.6, 0, TAU); ctx.fill(); dots(ctx, c - r * 0.42, c, r * 0.84, r * 0.42, '#0b333c99', { step: 3, from: 0, to: 0.6 })
    },
    relief(ctx) { ctx.fillStyle = '#efefef'; ctx.beginPath(); ctx.arc(c, c, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#949494'; ctx.beginPath(); ctx.arc(c, c, r - 6, 0, TAU); ctx.fill(); bump(ctx, c, c, r * 0.62, '#e4e4e4', '#808080') } })
}

/** 도톰한 양철 단추. 화살표는 눌러 찍었다. dir 0은 화살표 없음 */
export function forgeButton(w, h, unit, color, dir = 0) {
  const arrow = (ctx) => { const x = w / 2, y = h / 2, s = Math.min(w, h) * 0.24; ctx.beginPath(); ctx.moveTo(x + dir * s * 1.2, y); ctx.lineTo(x - dir * s * 0.8, y - s * 1.15); ctx.lineTo(x - dir * s * 0.8, y + s * 1.15); ctx.closePath() }
  return forge({ width: w, height: h, unit, seed: 19 + dir, age: 0.36, depth: 0.8,
    ink(ctx) { ctx.beginPath(); ctx.roundRect(1, 1, w - 2, h - 2, 8); ctx.fillStyle = color; ctx.fill(); if (dir) { arrow(ctx); ctx.fillStyle = '#b8322a'; ctx.fill() } },
    relief(ctx) { ctx.beginPath(); ctx.roundRect(1, 1, w - 2, h - 2, 8); ctx.fillStyle = '#5a5a5a'; ctx.fill(); ctx.beginPath(); ctx.roundRect(5, 5, w - 10, h - 11, 6); ctx.fillStyle = '#e2e2e2'; ctx.fill(); if (dir) { arrow(ctx); ctx.fillStyle = '#9a9a9a'; ctx.fill() } } })
}

/** 풍향계 화살: 가운데가 축이고 오른쪽을 가리킨다. */
export const VANE = { w: 74, h: 26 }
export const forgeVane = (unit) => {
  const shape = (ctx) => { ctx.beginPath(); ctx.moveTo(72, 13); ctx.lineTo(54, 2); ctx.lineTo(54, 9); ctx.lineTo(18, 9.6); ctx.lineTo(4, 1.6); ctx.lineTo(9, 13); ctx.lineTo(4, 24.4); ctx.lineTo(18, 16.4); ctx.lineTo(54, 17); ctx.lineTo(54, 24); ctx.closePath() }
  return forge({ width: VANE.w, height: VANE.h, unit, seed: 23, age: 0.34, depth: 0.9, ink(ctx) { shape(ctx); ctx.fillStyle = '#c23a2e'; ctx.fill(); ctx.fillStyle = '#efdfb8'; ctx.fillRect(34, 9, 5, 8); ctx.fillRect(43, 9, 5, 8) }, relief(ctx) { shape(ctx); ctx.fillStyle = '#d4d4d4'; ctx.fill(); ctx.strokeStyle = '#6e6e6e'; ctx.lineWidth = 2; ctx.stroke() } })
}

/** 화면 전체에 얹는 다락방 빛: 왼쪽 위 창에서 들어온 빛줄기와 구석의 어둠 */
export function paintLight(w, h, dpr) {
  const canvas = canvasOf(w * dpr / 2, h * dpr / 2), ctx = canvas.getContext('2d'); ctx.scale(dpr / 2, dpr / 2)
  const dark = ctx.createRadialGradient(w * 0.42, h * 0.36, Math.min(w, h) * 0.32, w * 0.5, h * 0.48, Math.hypot(w, h) * 0.6)
  dark.addColorStop(0, '#1a0e0600'); dark.addColorStop(0.62, '#1a0e0638'); dark.addColorStop(1, '#120904b8'); ctx.fillStyle = dark; ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'lighter'
  for (const [from, wide, power] of [[-0.06, 0.2, 0.17], [0.2, 0.16, 0.13]]) {
    const beam = ctx.createLinearGradient(w * from, 0, w * from + h * 0.5, h * 0.8); beam.addColorStop(0, `rgba(255,214,140,${power})`); beam.addColorStop(1, 'rgba(255,190,110,0)')
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(w * from, 0); ctx.lineTo(w * (from + wide), 0); ctx.lineTo(w * (from + wide) + h * 0.5, h); ctx.lineTo(w * from + h * 0.5, h); ctx.fill()
  }
  return canvas
}
