/** 현미경 시야의 바탕: 부위마다 다른 살결을 밝은 명시야로 굽는다. */
import { canvasOf, seeded } from './arcadeStage.js'

const SIZE = 420
/** 부위별 밝은 바탕색 [가운데, 가장자리, 골짜기]. */
const TINTS = [
  [[240, 255, 247], [196, 240, 226], [126, 205, 184]], [[255, 252, 238], [252, 240, 198], [232, 200, 130]], [[238, 252, 255], [188, 232, 244], [112, 188, 214]],
  [[250, 244, 255], [224, 212, 246], [176, 152, 222]], [[255, 244, 243], [248, 212, 210], [230, 154, 156]], [[248, 255, 232], [222, 242, 180], [166, 204, 98]],
]
const mix = (a, b, t) => a + (b - a) * t

function noise2(seed) {
  const random = seeded(seed), grid = Float32Array.from({ length: 64 * 64 }, random)
  const at = (x, y) => grid[(y & 63) * 64 + (x & 63)]
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    return mix(mix(at(ix, iy), at(ix + 1, iy), sx), mix(at(ix, iy + 1), at(ix + 1, iy + 1), sx), sy)
  }
}

/** 골의 깊이(0~1). 부위마다 주름의 생김새가 다르다. */
function crease(part, noise, cells) {
  const groove = (value, sharp) => (0.5 + 0.5 * Math.cos(value)) ** sharp
  return [
    (x, y) => groove((x * 0.42 + y) * 15 + noise(x * 2 + 9, y * 2) * 5, 5) * 0.8,
    (x, y) => { // 손등은 다각형 잔주름
      let a = 9, b = 9
      for (const [cx, cy] of cells) { const d = Math.hypot(x - cx + (noise(x * 4, y * 4) - 0.5) * 0.12, y - cy); if (d < a) { b = a; a = d } else if (d < b) b = d }
      return Math.max(0, 1 - (b - a) * 17) * 0.75
    },
    (x, y) => Math.max(groove((x + y * 0.5) * 7 + noise(x * 2, y * 2) * 4, 9), groove((x * 0.6 - y) * 8 + noise(x * 2 + 30, y * 2) * 4, 9)) * 0.75,
    (x, y) => groove(Math.hypot(x + 1.5, (y - 1.1) * 0.8) * 17 + noise(x * 2, y * 2) * 3, 5) * 0.8,
    (x, y) => { const px = x + 0.25, py = y - 0.2; return groove(Math.hypot(px, py * 0.78) * 21 + Math.atan2(py, px) + noise(x * 2, y * 2) * 2.4, 4) * 0.8 },
    (x, y) => Math.max(groove(x * 38 + noise(x * 3, y * 0.7) * 9, 7) * 0.42, Math.max(0, 1 - Math.abs(y + 0.62 - x * x * 0.4) * 16)),
  ][part]
}

/** lens 0·1은 광학현미경, 2는 알갱이가 거친 전자현미경 바탕. */
export function bakeSkin(part, lens) {
  const canvas = canvasOf(SIZE, SIZE), ctx = canvas.getContext('2d'), image = ctx.createImageData(SIZE, SIZE), data = image.data
  const noise = noise2(part * 7 + lens + 3), grain = seeded(part + 41), random = seeded(part * 13 + 5)
  const cells = Array.from({ length: 64 }, () => [random() * 2.6 - 1.3, random() * 2.6 - 1.3])
  const depth = crease(part, noise, cells), zoom = [1, 0.62, 0.36][lens]
  const [light, rim, deep] = TINTS[part]
  const cold = [[246, 249, 253], [205, 216, 230], [168, 184, 206]]
  for (let py = 0; py < SIZE; py++) for (let px = 0; px < SIZE; px++) {
    const x = px / SIZE * 2 - 1, y = py / SIZE * 2 - 1, r = Math.min(1, Math.hypot(x, y)), i = (py * SIZE + px) * 4
    if (Math.hypot(x, y) > 1.02) continue
    const here = depth(x * zoom, y * zoom), lit = depth(x * zoom + 0.012, y * zoom + 0.012) - here
    const cloud = noise(x * 3 + 20, y * 3 + 20) * 0.6 + noise(x * 9, y * 9) * 0.25
    const strength = [0.5, 0.4, 0.22][lens]
    for (let c = 0; c < 3; c++) {
      const [a, b, d] = lens === 2 ? [mix(cold[0][c], light[c], 0.35), mix(cold[1][c], rim[c], 0.3), cold[2][c]] : [light[c], rim[c], deep[c]]
      let value = mix(a, b, r * r * 0.85 + cloud * 0.22)
      value = mix(value, d, here * strength) + lit * 26 * (lens === 2 ? 0.6 : 1)
      if (lens === 2) value += (grain() - 0.5) * 15 + (noise(px * 0.35, py * 0.35) - 0.5) * 13
      data[i + c] = value
    }
    data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  if (lens < 2) {
    // 초점이 맞지 않는 먼지: 회절 고리를 두른 옅은 원.
    for (let i = 0; i < 9; i++) {
      const x = random() * SIZE, y = random() * SIZE, r = 5 + random() * 15
      for (let ring = 0; ring < 3; ring++) { ctx.beginPath(); ctx.arc(x, y, r * (1 - ring * 0.28), 0, 7); ctx.strokeStyle = ring % 2 ? 'rgba(255,255,255,0.5)' : `rgba(${deep.map((v) => v * 0.8).join(',')},0.2)`; ctx.lineWidth = 2.4; ctx.stroke() }
    }
  }
  return canvas
}

/** 접안렌즈 가장자리: 색이 갈라지는 고리와 옅은 그늘. */
export function bakeEyepiece(size) {
  const canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), c = size / 2
  const shade = ctx.createRadialGradient(c, c, c * 0.8, c, c, c)
  shade.addColorStop(0, 'rgba(8,84,98,0)'); shade.addColorStop(0.75, 'rgba(8,84,98,0.09)'); shade.addColorStop(1, 'rgba(6,58,72,0.4)')
  ctx.fillStyle = shade; ctx.fillRect(0, 0, size, size)
  for (const [inset, color, width] of [[0.018, 'rgba(0,170,255,0.4)', 0.009], [0.032, 'rgba(120,255,190,0.28)', 0.008], [0.045, 'rgba(255,196,40,0.28)', 0.008], [0.058, 'rgba(255,60,120,0.2)', 0.009]]) {
    ctx.beginPath(); ctx.arc(c, c, c * (1 - inset), 0, 7); ctx.strokeStyle = color; ctx.lineWidth = c * width; ctx.stroke()
  }
  ctx.beginPath(); ctx.arc(c, c, c * 0.995, 0, 7); ctx.strokeStyle = '#0b3a47'; ctx.lineWidth = c * 0.014; ctx.stroke()
  return canvas
}
