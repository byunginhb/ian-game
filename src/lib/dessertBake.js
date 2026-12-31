/** 케이크 한 조각을 픽셀 단위로 굽는다: 스펀지·크림 단면과 윤기 나는 설탕 글레이즈. */
import { canvasOf, seeded } from './arcadeStage.js'

export const WALL = 26 // 케이크 옆면 높이(지도 단위)
const PAD = 8, clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

// 팀마다 색과 무늬가 모두 다르다. 색을 구분하기 어려워도 무늬로 알아본다.
export const GLAZES = [
  { rgb: [92, 158, 38], ink: [226, 246, 178], css: '#5c9e26', dark: '#335c10', motif: 'star' },
  { rgb: [38, 98, 222], ink: [186, 220, 255], css: '#2662de', dark: '#143a8c', motif: 'stripe' },
  { rgb: [214, 36, 42], ink: [255, 214, 200], css: '#d6242a', dark: '#7f1016', motif: 'dot' },
  { rgb: [118, 54, 168], ink: [232, 200, 250], css: '#7636a8', dark: '#431a66', motif: 'zigzag' },
  { rgb: [240, 148, 18], ink: [255, 240, 186], css: '#f09412', dark: '#8f4d00', motif: 'swirl' },
  { rgb: [34, 182, 184], ink: [214, 255, 250], css: '#22b6b8', dark: '#0b6265', motif: 'grid' },
]

/** 칼로 자른 케이크답게 모서리를 둥글린 윗면 모양 */
export function slicePath(polygon, round = 15) {
  const path = new Path2D(), n = polygon.length, toward = (a, b) => { const t = Math.min(0.46, round / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }
  polygon.forEach((point, i) => { const from = toward(point, polygon[(i + n - 1) % n]), to = toward(point, polygon[(i + 1) % n]); if (i) path.lineTo(...from); else path.moveTo(...from); path.quadraticCurveTo(...point, ...to) })
  path.closePath()
  return path
}

/** 0~1 값 잡음. 이어 붙일 수 있게 주기를 정한다. */
const TABLE = (() => { const random = seeded(90210); return Float32Array.from({ length: 65536 }, () => random()) })()
export function noise(x, y, period = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
  const at = (a, b) => TABLE[((((b % period) + period) % period) << 8) + (((a % period) + period) % period)]
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v
}

/** 안쪽 픽셀마다 가장 가까운 바깥까지의 거리(두 번 훑는 근사). */
function insideDistance(mask, w, h) {
  const out = new Float32Array(w * h), D = Math.SQRT2
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (mask[i] < 0.5) continue
    out[i] = x && y && x < w - 1 ? Math.min(out[i - 1] + 1, out[i - w] + 1, out[i - w - 1] + D, out[i - w + 1] + D) : 0
  }
  for (let y = h - 2; y >= 0; y--) for (let x = w - 2; x > 0; x--) {
    const i = y * w + x
    if (out[i]) out[i] = Math.min(out[i], out[i + 1] + 1, out[i + w] + 1, out[i + w + 1] + D, out[i + w - 1] + D)
  }
  return out
}

function blur(field, w, h, times) {
  const other = new Float32Array(field.length)
  for (let n = 0; n < times; n++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; other[i] = (field[i - (x > 0)] + field[i] * 2 + field[i + (x < w - 1)]) / 4 }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; field[i] = (other[y ? i - w : i] + other[i] * 2 + other[y < h - 1 ? i + w : i]) / 4 }
  }
  return field
}

/** 부푼 정도(height)에서 빛을 계산한다. 창문처럼 네모난 반사와 넓은 물광을 함께 넣는다. */
function gloss(height, w, h, bend) {
  const light = new Float32Array(w * h), shine = new Float32Array(w * h)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, gx = (height[i - 1] - height[i + 1]) * bend, gy = (height[i - w] - height[i + w]) * bend, n = 1 / Math.sqrt(gx * gx + gy * gy + 1)
    const nx = gx * n, ny = gy * n
    light[i] = clamp(0.5 - nx * 0.36 - ny * 0.42)
    const window = smooth(-0.78, -0.6, nx + ny * 0.2) * smooth(-0.1, -0.3, nx + ny * 0.2) * smooth(-0.85, -0.65, ny) * smooth(-0.12, -0.32, ny)
    const sheen = smooth(0.05, 0.13, -nx * 0.6 - ny * 0.8) * smooth(0.42, 0.2, -nx * 0.6 - ny * 0.8), rim = smooth(0.62, 0.86, nx * 0.6 + ny * 0.7)
    shine[i] = Math.min(1, window * 0.95 + sheen * 0.3 + rim * 0.2)
  }
  return { light, shine }
}

const MOTIFS = {
  star(x, y) { const u = Math.abs(((x + (Math.floor(y / 20) % 2) * 13) % 26 + 26) % 26 - 13), v = Math.abs((y % 20 + 20) % 20 - 10); return Math.sqrt(u) + Math.sqrt(v) < 2.35 },
  stripe: (x, y) => ((x + y * 0.55 + Math.sin(y * 0.16) * 2.4) % 15 + 15) % 15 < 4.2,
  dot(x, y) { const u = ((x + (Math.floor(y / 14) % 2) * 9) % 18 + 18) % 18 - 9, v = (y % 14 + 14) % 14 - 7; return u * u + v * v < 13 },
  zigzag: (x, y) => ((y + Math.abs((x % 16 + 16) % 16 - 8) * 1.1) % 15 + 15) % 15 < 3.8,
  swirl(x, y) { const u = ((x + (Math.floor(y / 22) % 2) * 14) % 28 + 28) % 28 - 14, v = (y % 22 + 22) % 22 - 11, r = Math.hypot(u, v); return r < 9.5 && Math.cos(Math.atan2(v, u) - r * 0.72) > 0.45 },
  grid: (x, y) => ((x + y) % 17 + 17) % 17 < 2.6 || ((x - y) % 17 + 17) % 17 < 2.6,
}

/**
 * shape(ctx): 지도 좌표로 윗면 모양을 칠하는 함수. box: 지도 단위의 테두리 { x, y, w, h }.
 * 돌려주는 bake는 팀이 바뀔 때마다 다시 쓸 수 있는 밑감이다.
 */
export function bakeCake({ shape, box, scale, seed = 1, wall = WALL, tone = 0 }) {
  const w = Math.ceil((box.w + PAD * 2) * scale), h = Math.ceil((box.h + PAD * 2 + wall) * scale), originX = box.x - PAD, originY = box.y - PAD
  const stencil = canvasOf(w, h), ctx = stencil.getContext('2d', { willReadFrequently: true })
  ctx.setTransform(scale, 0, 0, scale, -originX * scale, -originY * scale); ctx.fillStyle = '#fff'
  shape(ctx)
  const read = ctx.getImageData(0, 0, w, h).data, top = new Float32Array(w * h), H = wall * scale, random = seeded(seed * 977 + 13)
  for (let i = 0; i < top.length; i++) top[i] = read[i * 4 + 3] / 255

  // 세로로 훑어 윗면 아래에 옆면을 만든다. 글레이즈는 손가락 모양으로 흘러내린다.
  const depth = new Float32Array(w * h).fill(-1), edge = new Int16Array(w * h), drip = new Float32Array(w)
  for (let x = 0; x < w; x++) drip[x] = H * (0.13 + noise(x / scale / 7 + seed * 7.3, 3.1) * 0.1)
  for (let at = random() * 8 * scale; at < w; at += (10 + random() * 15) * scale) {
    const half = (3.8 + random() * 3) * scale, long = H * (0.26 + random() ** 1.5 * 0.6)
    for (let x = Math.max(0, Math.floor(at - half)); x < Math.min(w, at + half); x++) drip[x] = Math.max(drip[x], long * Math.sqrt(Math.max(0, 1 - ((x - at) / half) ** 2)) + H * 0.1)
  }
  const glaze = Float32Array.from(top), solid = new Uint8ClampedArray(w * h * 4), lean = new Float32Array(w)
  for (let x = 0; x < w; x++) {
    let last = -1
    for (let y = 0; y < h; y++) {
      const i = y * w + x
      if (top[i] >= 0.5) { last = y; edge[i] = y; continue }
      if (last < 0) continue
      const down = y - last
      if (down > H + 1) { last = -1; continue }
      depth[i] = down / H; edge[i] = last
      if (y < h - 1) lean[x] = last
      glaze[i] = Math.max(glaze[i], clamp(drip[x] - down + 0.5))
    }
  }

  const flat = insideDistance(top, w, h), sponge = new Float32Array(w * h), R = 5 * scale
  for (let i = 0; i < sponge.length; i++) if (flat[i]) { const d = Math.min(1, flat[i] / R); sponge[i] = R * 0.8 * Math.sqrt(1 - (1 - d) ** 2) + noise((i % w) / scale / 4.6, Math.floor(i / w) / scale / 4.2) * 1.5 * scale + noise((i % w) / scale / 1.5 + 40, Math.floor(i / w) / scale / 1.5) * 0.6 * scale }
  const crust = gloss(blur(sponge, w, h, 1), w, h, 0.5)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4, mx = x / scale + originX, my = y / scale + originY
    const crumb = noise(mx / 1.3, my / 1.3) * 0.6 + noise(mx / 3.4 + 9, my / 3.4) * 0.4
    let r, g, b, alpha
    if (top[i] >= 0.5 || (top[i] > 0 && depth[i] < 0)) {
      const brown = 1 - smooth(0, 5 * scale, flat[i]), pore = smooth(0.62, 0.76, crumb) * 0.16, lit = 0.62 + crust.light[i] * 0.72 - pore
      r = (244 - tone * 26 - brown * 44) * lit; g = (201 - tone * 42 - brown * 66) * lit; b = (124 - tone * 44 - brown * 58) * lit; alpha = top[i]
      // 슈거 파우더를 살살 뿌린다
      const sugar = smooth(3 * scale, 13 * scale, flat[i]) * smooth(0.34, 0.72, noise(mx / 12 + seed, my / 10) * 0.55 + noise(mx / 1.1, my / 1.1 + 30) * 0.45) * 0.62
      r += (255 - r) * sugar; g += (250 - g) * sugar; b += (238 - b) * sugar
    } else if (depth[i] >= 0) {
      const v = depth[i], wave = v + (noise(mx / 9, seed) - 0.5) * 0.06, slope = lean[x] && x > 1 && x < w - 2 ? (lean[Math.min(w - 1, x + 2)] - lean[Math.max(0, x - 2)]) / 4 : 0
      const face = 0.86 - Math.max(-0.26, Math.min(0.26, slope * 0.2)), hole = smooth(0.6, 0.78, noise(mx / 1.7, my / 1.1 + 70)) * 0.24
      const cream = smooth(0.4, 0.44, wave) * (1 - smooth(0.56, 0.6, wave))
      const lit = face * (0.6 + smooth(0, 0.3, v) * 0.42) * (1 - smooth(0.72, 1.02, v) * 0.42)
      r = ((232 - tone * 24) * (1 - hole) * (1 - cream) + 255 * cream) * lit; g = ((174 - tone * 40) * (1 - hole * 1.2) * (1 - cream) + 244 * cream) * lit; b = ((92 - tone * 34) * (1 - hole * 1.4) * (1 - cream) + 224 * cream) * lit
      alpha = clamp(H - (y - edge[i]) + 0.5)
    } else continue
    solid[o] = r; solid[o + 1] = g; solid[o + 2] = b; solid[o + 3] = alpha * 255
  }

  // 글레이즈는 윗면과 흘러내린 자락을 한 덩어리로 부풀린다.
  const puff = insideDistance(glaze, w, h), G = 6.5 * scale
  for (let i = 0; i < puff.length; i++) if (puff[i]) {
    const d = Math.min(1, puff[i] / G), x = (i % w) / scale + originX, y = Math.floor(i / w) / scale + originY
    puff[i] = G * 0.72 * Math.sqrt(1 - (1 - d) ** 2) + (noise(x / 34 + seed, y / 25) * 5.4 + noise(x / 13, y / 11 + seed) * 0.8) * scale - Math.max(0, depth[i]) * 3 * scale
  }
  const icing = gloss(blur(puff, w, h, 2), w, h, 0.62)
  return { w, h, x: originX, y: originY, scale, wall, solid, glaze, depth, edge, light: icing.light, shine: icing.shine, seed }
}

const blank = (bake) => { const canvas = canvasOf(bake.w, bake.h); return [canvas, canvas.getContext('2d')] }

/** 주인 없는 맨 스펀지 */
export function spongeSprite(bake) {
  const [canvas, ctx] = blank(bake)
  ctx.putImageData(new ImageData(new Uint8ClampedArray(bake.solid), bake.w, bake.h), 0, 0)
  return canvas
}

/** 글레이즈 한 겹의 색(RGBA). 투명한 곳은 0이다. coat: 팀 번호 또는 { rgb, ink } */
export function pourGlaze(bake, coat) {
  const { w, h, glaze, light, shine, depth } = bake, { rgb, ink, motif } = GLAZES[coat] ?? coat, paint = MOTIFS[motif] ?? (() => false), out = new Uint8ClampedArray(w * h * 4), step = 0.35 / bake.scale
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (glaze[i] <= 0) continue
    const o = i * 4, mx = x / bake.scale + bake.x, my = y / bake.scale + bake.y, down = depth[i] < 0 ? 0 : 0.16 + depth[i] * 0.12
    const mark = down ? 0 : (paint(mx - step, my - step) + paint(mx + step, my - step) + paint(mx - step, my + step) + paint(mx + step, my + step)) * 0.1
    const lit = 0.46 + light[i] * 1.06 - down, s = shine[i]
    for (let c = 0; c < 3; c++) { const base = (rgb[c] + (ink[c] - rgb[c]) * mark) * lit; out[o + c] = base + (255 - base) * s }
    out[o + 3] = glaze[i] * 255
  }
  return out
}

/** 공격해 온 쪽(from: 방향 벡터)에서부터 언제 글레이즈가 닿는지(0~1) */
export function flowTimes(bake, from) {
  const { w, h, depth, edge, glaze } = bake, times = new Float32Array(w * h).fill(2), long = Math.hypot(from.x, from.y) || 1, dx = from.x / long, dy = from.y / long
  const reach = (Math.abs(dx) * w + Math.abs(dy) * (h - bake.wall * bake.scale)) || 1, cx = w / 2, cy = (h - bake.wall * bake.scale) / 2
  const at = (x, y) => {
    const along = ((x - cx) * dx + (y - cy) * dy) / reach + 0.5, across = (-(x - cx) * dy + (y - cy) * dx) / bake.scale
    return clamp(along * 0.62 + noise(across / 9 + bake.seed, 5.5) * 0.2 - 0.05 + noise(x / bake.scale / 6, y / bake.scale / 6) * 0.04)
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (glaze[i] > 0) times[i] = depth[i] < 0 ? at(x, y) : Math.min(1, at(x, edge[i]) + 0.05 + Math.sqrt(depth[i]) * 0.3)
  }
  return times
}

/** 흐르는 중간 모습을 frame(ImageData)에 쓴다. 앞자락은 두껍게 빛난다. */
export function flowInto(frame, color, times, t) {
  const out = frame.data
  for (let i = 0, o = 0; i < times.length; i++, o += 4) {
    const ahead = t - times[i]
    if (ahead <= 0) { out[o + 3] = 0; continue }
    const lip = ahead < 0.07 ? Math.sin(ahead / 0.07 * Math.PI) * 90 : 0
    out[o] = color[o] + lip; out[o + 1] = color[o + 1] + lip; out[o + 2] = color[o + 2] + lip
    out[o + 3] = color[o + 3] * Math.min(1, ahead * 45)
  }
}

/** 초콜릿 바다의 이어 붙는 타일 두 장: 바탕과 흐르는 윤기 */
export function bakeSea(size) {
  const height = new Float32Array(size * size), P = 4, wave = (x, y) => noise(x, y, P) * 0.9 + noise(x * 2 + 3, y * 2, P * 2) * 0.1
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * P, v = y / size * P; height[y * size + x] = wave(u + noise(u, v + 4, P) * 1.15, v + noise(u + 5, v, P) * 1.15) }
  const base = new ImageData(size, size), sheen = new ImageData(size, size), bend = size / 9
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, o = i * 4, right = y * size + (x + 1) % size, below = ((y + 1) % size) * size + x
    const nx = (height[i] - height[right]) * bend, ny = (height[i] - height[below]) * bend, lit = clamp(0.5 - nx * 0.8 - ny * 1.1), band = smooth(0.64, 0.94, lit)
    base.data[o] = 30 + lit * 48; base.data[o + 1] = 14 + lit * 26; base.data[o + 2] = 8 + lit * 15; base.data[o + 3] = 255
    sheen.data[o] = 236; sheen.data[o + 1] = 176; sheen.data[o + 2] = 128; sheen.data[o + 3] = band * 84
  }
  return [base, sheen].map((data) => { const canvas = canvasOf(size, size); canvas.getContext('2d').putImageData(data, 0, 0); return canvas })
}
