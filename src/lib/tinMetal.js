/**
 * 인쇄된 양철판을 굽는다. 그림(잉크)과 높이 지도를 따로 그린 뒤, 점마다 기울기를 구해
 * 다락방 창문 빛을 반사시킨다. 찌그러짐은 높이 지도를 실제로 눌러 만든다.
 */
import { canvasOf, seeded } from './arcadeStage.js'

const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value)
const smooth = (a, b, value) => { const t = clamp01((value - a) / (b - a)); return t * t * (3 - 2 * t) }

/** 다락방이 금속에 비친 모습: 위는 창문 빛, 가운데 어두운 마룻대, 아래는 나무 바닥의 따뜻한 반사. */
const SKY = 512, ENV = new Float32Array(SKY * 3)
for (let i = 0; i < SKY; i++) {
  const u = i / (SKY - 1) * 2 - 1 // -1 위를 봄, 1 아래를 봄
  const window1 = smooth(-0.62, -0.5, u) * (1 - smooth(-0.34, -0.24, u)), window2 = smooth(-0.17, -0.13, u) * (1 - smooth(-0.08, -0.03, u))
  const beam = smooth(0.02, 0.1, u) * (1 - smooth(0.16, 0.34, u)), wood = smooth(0.3, 0.6, u) * (1 - smooth(0.78, 1, u))
  const base = 0.34 + 0.2 * (1 - smooth(-1, 0.1, u))
  ENV[i * 3] = base + window1 * 0.92 + window2 * 0.5 - beam * 0.22 + wood * 0.34
  ENV[i * 3 + 1] = base + window1 * 0.84 + window2 * 0.46 - beam * 0.21 + wood * 0.2
  ENV[i * 3 + 2] = base * 1.03 + window1 * 0.62 + window2 * 0.42 - beam * 0.17 + wood * 0.07
}

/** 넓게 이어지는 얼룩. 녹과 닳은 자리를 정한다. */
function blotches(random, cells) {
  const grid = Float32Array.from({ length: cells * cells }, () => random())
  return (x, y) => {
    const gx = ((x % cells) + cells) % cells, gy = ((y % cells) + cells) % cells, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), jx = (ix + 1) % cells, jy = (iy + 1) % cells
    return (grid[iy * cells + ix] * (1 - sx) + grid[iy * cells + jx] * sx) * (1 - sy) + (grid[jy * cells + ix] * (1 - sx) + grid[jy * cells + jx] * sx) * sy
  }
}

/** 8비트 높이의 계단을 없애고 모서리를 둥글린다(상자 흐림 두 번). 조각마다 쉬어 간다. */
function* soften(field, w, h, r) {
  const copy = new Float32Array(field.length), size = r * 2 + 1
  const pass = (from, to, first, last, length, step, jump) => {
    for (let line = first; line < last; line++) {
      const start = line * jump
      let sum = 0
      for (let k = -r; k <= r; k++) sum += from[start + Math.max(0, Math.min(length - 1, k)) * step]
      for (let k = 0; k < length; k++) {
        to[start + k * step] = sum / size
        sum += from[start + Math.min(length - 1, k + r + 1) * step] - from[start + Math.max(0, k - r) * step]
      }
    }
  }
  for (let round = 0; round < 2; round++) {
    const rows = Math.ceil(30000 / w), columns = Math.ceil(20000 / h)
    for (let y = 0; y < h; y += rows) { pass(field, copy, y, Math.min(h, y + rows), w, 1, w); yield }
    for (let x = 0; x < w; x += columns) { pass(copy, field, x, Math.min(w, x + columns), h, w, 1); yield }
  }
}

/**
 * ink(ctx): 인쇄 그림. relief(ctx): 회색이 평평한 면, 밝을수록 솟은 높이.
 * unit: 1단위가 몇 픽셀인지. age: 닳고 녹슨 정도 0~1. lustre: 면 전체의 결 반사 세기
 */
export function forge({ width, height, unit, seed = 1, age = 0.4, depth = 1, lustre = 1, buckle = 0, ink, relief }) {
  const w = Math.max(2, Math.ceil(width * unit)), h = Math.max(2, Math.ceil(height * unit)), random = seeded(seed)
  const canvas = canvasOf(w, h), out = canvas.getContext('2d'), slope = unit * 0.5, curl = unit * 0.9
  const rust = blotches(random, 23), chip = blotches(random, 41), fine = blotches(random, 97)
  // 압연 자국: 가로로 길게 이어지는 아주 얕은 결
  const grain = Float32Array.from({ length: h }, () => (random() - 0.5) * 0.05), specks = Float32Array.from({ length: 1021 }, () => random() - 0.5)
  let print = null, high = null, flat = null, bare = null, image = null, clean = null

  const layer = (paint, ground) => {
    const sheet = canvasOf(w, h), ctx = sheet.getContext('2d', { willReadFrequently: true })
    if (ground) { ctx.fillStyle = ground; ctx.fillRect(0, 0, w, h) }
    ctx.scale(unit, unit); paint(ctx)
    return ctx.getImageData(0, 0, w, h).data
  }

  function shade(x0, y0, x1, y1) {
    const data = image.data
    for (let y = y0; y < y1; y++) {
      const up = y > 0 ? -w : 0, down = y < h - 1 ? w : 0
      for (let x = x0; x < x1; x++) {
        const i = y * w + x, j = i * 4, alpha = print[j + 3]
        if (!alpha) { data[j + 3] = 0; continue }
        const left = x > 0 ? -1 : 0, right = x < w - 1 ? 1 : 0
        const hx = (high[i + right] - high[i + left]) * slope, hy = (high[i + down] - high[i + up]) * slope
        const bent = high[i] * 4 - high[i + right] - high[i + left] - high[i + down] - high[i + up]
        const ux = x / unit, uy = y / unit, speck = specks[(x * 31 + y * 57 + ((x * y) >> 3)) % 1021]
        const stain = rust(ux * 0.045, uy * 0.045) * 0.62 + fine(ux * 0.55, uy * 0.55) * 0.38, tooth = chip(ux * 0.55, uy * 0.55)
        const long = 1 / Math.sqrt(hx * hx + hy * hy + 1), nx = -hx * long, ny = -hy * long
        // 드러난 금속: 찌그러진 곳, 모서리, 오래된 긁힘
        let metal = smooth(0.44, 0.49, bare[i])
        // 모서리는 길게 이어지며 불규칙하게 닳는다. 잘게 끊기면 바느질처럼 보인다.
        const worn = smooth(0.5, 0.62, rust(ux * 0.1, uy * 0.1) * 0.8 + tooth * 0.16 + age * 0.3), edge = smooth(0.12, 0.34, bent * curl) * worn
        metal = Math.max(metal, edge * 0.9, smooth(0.84 - age * 0.05, 0.9, tooth * 0.55 + fine(ux * 0.16 + uy * 0.1, uy * 0.8 - ux * 0.05) * 0.45) * age)
        const decay = metal * smooth(0.56, 0.72, stain + age * 0.12) * (1 - smooth(0.3, 0.5, bare[i])) + smooth(0.8 - age * 0.12, 0.92 - age * 0.12, stain) * age * 0.7
        const mirror = ny * 1.05 + nx * 0.42 + grain[y] * (0.6 + metal) + speck * 0.02 + (fine(ux * 0.012, uy * 0.3) - 0.5) * 0.1 * lustre
          // 넓은 판은 완전히 평평하지 않아 비친 창문이 물결처럼 휜다.
          + (buckle ? (rust(ux * 0.0055 + uy * 0.013, uy * 0.0065 - ux * 0.002) - 0.62) * buckle : 0)
        const e = Math.max(0, Math.min(SKY - 1, ((mirror + 1) * 0.5 * (SKY - 1)) | 0)) * 3
        const facing = 0.7 + 0.42 * (-0.5 * nx - 0.74 * ny + 0.52 * long)
        const gloss = 0.27 + 0.34 * (1 - long)
        for (let c = 0; c < 3; c++) {
          const env = ENV[e + c], color = print[j + c] * facing
          const paint = color * (0.86 + env * 0.2) + 255 * Math.max(0, env - 0.46) * gloss
          const silver = 255 * (env * 0.82 + 0.05) * (c === 2 ? 0.97 : 1) + speck * 22
          const brown = (c === 0 ? 122 : c === 1 ? 66 : 34) * (0.62 + stain * 0.7) + speck * 26
          let value = paint + (silver - paint) * metal
          value += (brown - value) * clamp01(decay)
          data[j + c] = value
        }
        data[j + 3] = alpha
      }
    }
  }

  /** 한 조각씩 굽는다. 부르는 쪽이 프레임 사이사이에 나눠 돌린다. */
  function* steps() {
    if (clean) return canvas
    print = layer(ink); yield
    const raised = layer(relief ?? (() => {}), '#808080'); yield
    high = new Float32Array(w * h); bare = new Float32Array(w * h)
    for (let i = 0; i < high.length; i++) high[i] = (raised[i * 4] - 128) / 128 * 6 * depth
    yield* soften(high, w, h, Math.max(1, Math.round(unit * 0.42)))
    image = out.createImageData(w, h)
    const rows = Math.max(2, Math.ceil(4500 / w))
    for (let y = 0; y < h; y += rows) { shade(0, y, w, Math.min(h, y + rows)); yield }
    out.putImageData(image, 0, 0); clean = true
    return canvas
  }

  /** 한 군데를 누른다. 그 자리만 다시 굽는다. { x, y, r, deep } 단위 좌표 */
  function dent(one) {
    flat ??= { high: high.slice(), data: image.data.slice() } // 새 판에서 되돌릴 원래 모습
    const cx = one.x * unit, cy = one.y * unit, r = one.r * unit, wide = r * 1.45, skew = one.skew ?? 0
    const x0 = Math.max(0, Math.floor(cx - wide)), x1 = Math.min(w, Math.ceil(cx + wide)), y0 = Math.max(0, Math.floor(cy - wide)), y1 = Math.min(h, Math.ceil(cy + wide))
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const dx = x - cx, dy = y - cy, turn = Math.atan2(dy, dx), away = Math.hypot(dx, dy) / (r * (1 + 0.16 * Math.sin(turn * 3 + skew) + 0.09 * Math.sin(turn * 5 - skew * 2)))
      if (away > 1.4) continue
      const i = y * w + x
      // 가운데는 움푹 꺼지고 가장자리는 밀려 올라온다. 안쪽에는 접힌 주름이 남는다.
      const bowl = away < 1 ? -((1 - away * away) ** 1.4) : 0, lip = Math.exp(-(((away - 1.04) / 0.13) ** 2)) * 0.26
      const crease = away < 1 ? Math.max(0, Math.cos(turn * 3 + skew)) ** 6 * away * (1 - away) * 0.9 : 0
      high[i] += (bowl + lip + crease) * one.deep
      const scrape = 0.98 - away * 0.92 + (rust(x / unit * 0.34, y / unit * 0.34) - 0.5) * 0.62 + (chip(x / unit * 0.95, y / unit * 0.95) - 0.5) * 0.3
      if (scrape > bare[i]) bare[i] = scrape
    }
    const left = Math.max(0, x0 - 1), top = Math.max(0, y0 - 1), right = Math.min(w, x1 + 1), bottom = Math.min(h, y1 + 1)
    shade(left, top, right, bottom)
    out.putImageData(image, 0, 0, left, top, right - left, bottom - top)
  }

  return {
    canvas, unit, width, height, steps, dent,
    bake() { const work = steps(); while (!work.next().done); return canvas },
    /** 찌그러진 것을 새것으로 되돌린다. */
    mend() { if (!flat) return; high.set(flat.high); bare.fill(0); image.data.set(flat.data); out.putImageData(image, 0, 0) },
  }
}

/** 화면을 멈추지 않고 프레임마다 조금씩 굽는다. 돌려준 함수를 부르면 그만둔다. */
export function bakeSlowly(metal, done) {
  const work = metal.steps()
  let frame = window.requestAnimationFrame(function run() {
    for (let i = 0; i < 3; i++) if (work.next().done) { done(metal.canvas); return }
    frame = window.requestAnimationFrame(run)
  })
  return () => window.cancelAnimationFrame(frame)
}

/** 인쇄 망점: 색을 점으로 찍어 그늘을 만든다. 오래된 양철 인쇄의 특징이다. */
export function dots(ctx, x, y, w, h, color, { step = 4, size = (t) => t, angle = 0.4, from = 0, to = 1 } = {}) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = color
  const c = Math.cos(angle), s = Math.sin(angle), reach = Math.hypot(w, h) / 2 + step, cx = x + w / 2, cy = y + h / 2
  ctx.beginPath()
  for (let a = -reach; a < reach; a += step) for (let b = -reach; b < reach; b += step) {
    const px = cx + a * c - b * s, py = cy + a * s + b * c
    if (px < x - step || px > x + w + step || py < y - step || py > y + h + step) continue
    const r = size(from + (to - from) * clamp01((py - y) / h)) * step * 0.62
    if (r > 0.15) { ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, 6.2832) }
  }
  ctx.fill(); ctx.restore()
}

/** 높이 지도에 둥근 리벳이나 나사 머리를 올린다. */
export function bump(ctx, x, y, r, from = '#ffffff', to = '#808080') {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
  glow.addColorStop(0, from); glow.addColorStop(0.55, from); glow.addColorStop(1, to)
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill()
}
