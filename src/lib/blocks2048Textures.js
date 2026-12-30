/** 재질 굽기: 픽셀마다 색, 거칠기, 금속성, 높이를 계산하고 높이에서 노멀을 만든다. */
import { seeded } from './arcadeStage.js'

export const NUMBER_FONT = "800 100px 'Gothic A1', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
const { floor, abs, sin, cos, min, max, sqrt, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
const clamp = (v) => min(1, max(0, v))
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

function noiseKit(seed) {
  const random = seeded(seed), table = new Float32Array(512), order = new Uint8Array(512)
  for (let i = 0; i < 256; i++) { table[i] = table[i + 256] = random(); order[i] = i }
  for (let i = 255; i > 0; i--) { const j = floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  for (let i = 0; i < 256; i++) order[i + 256] = order[i]
  const hash = (x, y) => order[(order[x & 255] + y) & 511]
  const noise = (x, y) => {
    const ix = floor(x), iy = floor(y), fx = x - ix, fy = y - iy
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    return mix(mix(table[hash(ix, iy)], table[hash(ix + 1, iy)], sx), mix(table[hash(ix, iy + 1)], table[hash(ix + 1, iy + 1)], sx), sy)
  }
  const fbm = (x, y, octaves = 4) => {
    let sum = 0, gain = 0.5, total = 0
    for (let i = 0; i < octaves; i++) { sum += noise(x, y) * gain; total += gain; gain /= 2; x = x * 2.03 + 17; y = y * 2.03 + 31 }
    return sum / total
  }
  const cell = { near: 0, gap: 0, id: 0 }
  /** 흩뿌린 점들 가운데 가장 가까운 점까지의 거리, 둘째와의 차이, 그 점의 번호. */
  const cells = (x, y) => {
    const ix = floor(x), iy = floor(y)
    let first = 9, second = 9, id = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const h = hash(ix + dx, iy + dy), px = dx + table[h] - (x - ix), py = dy + table[h + 97] - (y - iy), d = px * px + py * py
      if (d < first) { second = first; first = d; id = h } else if (d < second) second = d
    }
    cell.near = sqrt(first); cell.gap = sqrt(second) - cell.near; cell.id = table[id + 41]
    return cell
  }
  /** 여러 번 겹쳐 두드린 옴폭한 자국의 깊이. */
  const dents = (x, y) => {
    const ix = floor(x), iy = floor(y)
    let deep = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const h = hash(ix + dx, iy + dy), px = dx + table[h] - (x - ix), py = dy + table[h + 97] - (y - iy), wide = 0.75 + table[h + 13] * 0.35, d = (px * px + py * py) / (wide * wide)
      if (d < 1) deep = max(deep, (1 - d) * wide)
    }
    return deep
  }
  return { noise, fbm, cells, dents }
}

const wood = (pale, dark, { rings, contrast, rough, pore }) => (kit, random) => {
  const knot = random() < 0.4 ? { x: 0.15 + random() * 0.7, y: random() < 0.5 ? 0.14 : 0.86 } : null
  const drift = random() * 40, tone = 0.94 + random() * 0.12
  return (u, v, end, out) => {
    let ring
    if (end) ring = sqrt((u - 0.42) ** 2 * 1.1 + (v + 0.55) ** 2) * rings * 1.7 + kit.fbm(u * 5 + drift, v * 5) * 0.8
    else {
      ring = (v + kit.fbm(u * 0.8 + drift, v * 1.4, 3) * 0.34) * rings + sin(u * 1.8 + drift) * 0.45 + kit.noise(u * 5, v * 30 + drift) * 0.18
      if (knot) ring += 2.6 * Math.exp(-((u - knot.x) ** 2 * 90 + (v - knot.y) ** 2 * 420))
    }
    const phase = ring - floor(ring), late = smooth(0.25, 0.86, phase) * (1 - smooth(0.9, 1, phase))
    const fiber = end ? kit.noise(u * 190, v * 190) : kit.noise(u * 7 + drift, v * 210), broad = kit.fbm(u * 2 + 9, v * 6 + drift, 3)
    const hole = end ? 0 : smooth(1 - pore, 1, kit.noise(u * 16 + 50, v * 260 + drift))
    const t = clamp(late * contrast + (fiber - 0.5) * 0.3 + (broad - 0.5) * 0.5 + (end ? 0.22 : 0))
    const shade = tone * (1 - hole * 0.45)
    for (let i = 0; i < 3; i++) out[i] = mix(pale[i], dark[i], t) * shade
    out[3] = rough + (fiber - 0.5) * 0.18 - late * 0.06; out[4] = 0
    out[5] = late * 0.22 + fiber * 0.34 - hole * 0.9
  }
}

const RECIPES = {
  pine: wood([236, 207, 158], [196, 143, 86], { rings: 13, contrast: 0.8, rough: 0.6, pore: 0.08 }),
  walnut: wood([134, 91, 62], [58, 35, 24], { rings: 15, contrast: 0.7, rough: 0.46, pore: 0.26 }),
  granite: (kit) => (u, v, end, out) => {
    const warp = kit.noise(u * 40, v * 40) * 0.5
    const big = kit.cells(u * 17 + warp, v * 17 + warp), kind = big.id, edge = smooth(0, 0.16, big.gap)
    const speck = kit.cells(u * 38 + 7, v * 38 + warp), mica = speck.id > 0.8 && speck.near < 0.42
    const grain = kit.noise(u * 90, v * 90)
    let r, g, b
    if (kind < 0.42) { r = 203; g = 197; b = 190 } else if (kind < 0.7) { r = 158; g = 155; b = 153 } else if (kind < 0.86) { r = 196; g = 172; b = 158 } else { r = 74; g = 73; b = 75 }
    const k = (0.86 + grain * 0.2) * mix(0.84, 1, edge)
    if (mica) { r = 34; g = 33; b = 36 }
    out[0] = r * k; out[1] = g * k; out[2] = b * k
    out[3] = mica ? 0.16 : 0.3 + grain * 0.2; out[4] = 0; out[5] = grain * 0.22 + edge * 0.12
  },
  marble: (kit) => (u, v, end, out) => {
    const wx = kit.fbm(u * 2 + 3, v * 2, 4) - 0.5, wy = kit.fbm(u * 2 + 40, v * 2 + 9, 4) - 0.5
    const slant = (u * 0.8 + v * 0.62) * 2.1 + wx * 2.6, main = abs(slant - floor(slant) - 0.5), fine = abs(2 * kit.fbm(u * 3 + wy * 2 + 30, v * 3 + wx * 2, 4) - 1)
    const body = kit.fbm(u * 3 + 11, v * 3 + wx * 2, 4), swell = 0.35 + 1.1 * smooth(0.35, 0.7, body)
    const vein = smooth(0.05 * swell, 0, main) * 0.75 + smooth(0.24, 0, main) * 0.2 * swell + smooth(0.035, 0, fine) * 0.3
    const t = clamp(vein), base = 0.95 + (body - 0.5) * 0.12
    out[0] = mix(246, 122, t) * base; out[1] = mix(244, 125, t) * base; out[2] = mix(239, 131, t) * base
    out[3] = 0.2 + t * 0.1; out[4] = 0; out[5] = -t * 0.08
  },
  // 망치로 두드려 편 구리: 옴폭한 자국이 빛을 여러 방향으로 돌려보낸다.
  copper: (kit) => (u, v, end, out) => {
    const dent = kit.dents(u * 5 + 3, v * 5 + 5), stain = smooth(0.52, 0.8, kit.fbm(u * 3 + 5, v * 3 + 2)), scratch = kit.noise(u * 60, v * 8)
    const k = 1 - stain * 0.2 - smooth(0.3, 0, dent) * 0.1
    out[0] = mix(212, 176, stain) * k; out[1] = mix(148, 112, stain) * k; out[2] = mix(116, 82, stain) * k
    out[3] = 0.27 + stain * 0.18 + scratch * 0.07; out[4] = 1; out[5] = -dent * 2.3 + scratch * 0.08
  },
  steel: (kit) => (u, v, end, out) => {
    const line = kit.noise(u * 2.2, v * 300) * 0.6 + kit.noise(u * 7 + 9, v * 150) * 0.4, cloud = kit.fbm(u * 2, v * 3, 3)
    const k = 0.84 + line * 0.18 + cloud * 0.06
    out[0] = 202 * k; out[1] = 206 * k; out[2] = 211 * k; out[3] = 0.27 + line * 0.17; out[4] = 1; out[5] = line * 0.55
  },
  gold: (kit) => (u, v, end, out) => {
    const swell = kit.fbm(u * 1.8, v * 1.8, 2), skin = kit.noise(u * 60, v * 60), wear = kit.noise(u * 9, v * 120)
    out[0] = 255; out[1] = 202 + swell * 10; out[2] = 104 + swell * 16
    out[3] = 0.2 + skin * 0.05 + wear * 0.05; out[4] = 1; out[5] = swell * 4 + skin * 0.05
  },
  jade: (kit) => (u, v, end, out) => {
    const warp = kit.fbm(u * 3 + 3, v * 3, 3), cloud = kit.fbm(u * 2.2 + warp * 1.7, v * 2.2 + warp, 5), wisp = smooth(0.8, 1, 1 - abs(2 * kit.fbm(u * 2 + warp * 2 + 20, v * 3, 4) - 1))
    const t = smooth(0.28, 0.72, cloud), pale = wisp * 0.5 + smooth(0.66, 0.85, cloud) * 0.4
    out[0] = mix(mix(36, 104, t), 214, pale); out[1] = mix(mix(112, 168, t), 232, pale); out[2] = mix(mix(82, 128, t), 206, pale)
    out[3] = 0.16 + cloud * 0.06; out[4] = 0; out[5] = 0
  },
  opal: (kit) => (u, v, end, out) => {
    const warp = kit.fbm(u * 4, v * 4, 3) * 1.4, patch = kit.cells(u * 6 + warp, v * 6 + warp), hue = patch.id * 6.283 + kit.noise(u * 9, v * 9) * 1.6
    const glow = smooth(0.02, 0.3, patch.gap) * (0.35 + patch.id * 0.65)
    out[0] = 206 + cos(hue) * 78 * glow; out[1] = 220 + cos(hue - 2.09) * 60 * glow; out[2] = 226 + cos(hue + 2.09) * 70 * glow
    out[3] = 0.12; out[4] = 0; out[5] = patch.id * 0.1
  },
  // 철과 니켈이 천천히 갈라지며 세 방향으로 자란 띠무늬(비트만슈테텐 구조).
  meteorite: (kit) => (u, v, end, out) => {
    let tone = 0.52, rough = 0.42, line = 0
    for (let way = 0; way < 3; way++) {
      const angle = way * PI / 3 + 0.32, across = (u * cos(angle) + v * sin(angle)) * (15 + way * 3), along = (v * cos(angle) - u * sin(angle)) * 2.2, index = floor(across), inside = across - index
      if (kit.noise(index * 0.77 + way * 60 + 0.5, along + index * 3.1) < 0.5) continue
      const edge = smooth(0, 0.14, min(inside, 1 - inside))
      tone = 0.7 + kit.noise(index * 5.3 + way * 9 + 0.5, way + 0.5) * 0.42; rough = 0.2 + (index & 3) * 0.07; line = 1 - edge; tone *= mix(1.28, 1, edge)
      break
    }
    const k = tone + (kit.noise(u * 110, v * 110) - 0.5) * 0.08
    out[0] = 178 * k; out[1] = 177 * k; out[2] = 176 * k; out[3] = rough; out[4] = 1; out[5] = line * 0.35
  },
}

/** 숫자를 채우는 방식: 색, 거칠기, 금속성, 파인 깊이. */
export const INLAY = {
  pine: { color: [48, 23, 10], rough: 0.85, metal: 0, depth: 9 },
  walnut: { color: [240, 219, 178], rough: 0.42, metal: 0, depth: 3 },
  granite: { color: [250, 250, 248], rough: 0.55, metal: 0, depth: 9, rim: 0.55 },
  marble: { color: [214, 158, 52], rough: 0.24, metal: 1, depth: 6, rim: 0.45 },
  copper: { color: [40, 15, 9], rough: 0.6, metal: 0.4, depth: 10 },
  steel: { color: [17, 20, 23], rough: 0.6, metal: 0.2, depth: 6 },
  gold: { color: [74, 40, 5], rough: 0.5, metal: 0.4, depth: 10 },
  jade: { color: [255, 226, 150], rough: 0.24, metal: 0.85, depth: 6, rim: 0.4 },
  ruby: { color: [255, 246, 236], rough: 0.4, metal: 0, depth: 5, rim: 0.7 },
  sapphire: { color: [246, 250, 255], rough: 0.4, metal: 0, depth: 5, rim: 0.7 },
  diamond: { color: [10, 20, 36], rough: 0.95, metal: 0, depth: 4, rim: 0, halo: 0.92 },
  opal: { color: [22, 30, 48], rough: 0.5, metal: 0, depth: 5 },
  meteorite: { color: [255, 214, 120], rough: 0.24, metal: 1, depth: 6, rim: 0.85 },
}

function blur(source, size, radius) {
  let from = source, to = new Float32Array(source.length)
  for (const stride of [1, size, 1, size]) {
    const other = stride === 1 ? size : 1, span = radius * 2 + 1
    for (let line = 0; line < size; line++) {
      let sum = 0
      for (let i = -radius; i <= radius; i++) sum += from[line * other + min(size - 1, max(0, i)) * stride]
      for (let i = 0; i < size; i++) {
        to[line * other + i * stride] = sum / span
        sum += from[line * other + min(size - 1, i + radius + 1) * stride] - from[line * other + max(0, i - radius) * stride]
      }
    }
    [from, to] = [to, from === source ? new Float32Array(source.length) : from]
  }
  return from
}

const WIDTHS = [0, 0.36, 0.58, 0.72, 0.8, 0.84, 0.86]
/** 숫자 모양(0~1). scale은 윗면에서 숫자가 차지할 수 있는 크기. */
export function numberMask(value, size, scale = 1) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size }), ctx = canvas.getContext('2d', { willReadFrequently: true }), text = String(value)
  ctx.font = NUMBER_FONT
  const box = ctx.measureText(text), tall = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent
  const k = min(size * 0.52 / tall, size * WIDTHS[text.length] / box.width) * scale
  ctx.translate(size / 2, size / 2); ctx.scale(k, k)
  ctx.fillText(text, (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2, (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
  const data = ctx.getImageData(0, 0, size, size).data, mask = new Float32Array(size * size)
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] / 255
  return mask
}

/** 높이 차이에서 노멀을 만든다. 그림은 위에서 아래로 쌓이므로 v를 뒤집어 저장한다. */
function pack({ size, color, orm, height, alpha }) {
  const normal = new Uint8Array(size * size * 4), scale = size / 384
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (height[y * size + min(size - 1, x + 1)] - height[y * size + max(0, x - 1)]) * scale, dy = (height[min(size - 1, y + 1) * size + x] - height[max(0, y - 1) * size + x]) * scale
    const k = 127.5 / sqrt(dx * dx + dy * dy + 1), o = ((size - 1 - y) * size + x) * 4
    normal[o] = 127.5 - dx * k; normal[o + 1] = 127.5 + dy * k; normal[o + 2] = 127.5 + k; normal[o + 3] = 255
  }
  const flip = (source) => { const out = new Uint8Array(source.length), row = size * 4; for (let y = 0; y < size; y++) out.set(source.subarray(y * row, (y + 1) * row), (size - 1 - y) * row); return out }
  return { size, color: flip(color), orm: flip(orm), normal, alpha }
}

function engrave(layers, value, key, scale) {
  const { size, color, orm, height } = layers, ink = INLAY[key]
  const mask = numberMask(value, size, scale), step = size / 384, soft = blur(mask, size, max(1, Math.round(2 * step))), wide = blur(mask, size, max(1, Math.round(4 * step)))
  for (let i = 0; i < mask.length; i++) {
    const m = mask[i], rim = wide[i] * (1 - m) * (ink.rim ?? 0.3), o = i * 4
    for (let c = 0; c < 3; c++) color[o + c] = mix(color[o + c] * (1 - rim), ink.color[c], m)
    orm[o + 1] = mix(orm[o + 1], ink.rough * 255, m); orm[o + 2] = mix(orm[o + 2], ink.metal * 255, m)
    height[i] = mix(height[i], 0, m) - soft[i] * ink.depth
  }
  return { mask, wide }
}

/** face: 'top'은 숫자를 새긴 윗면, 'side'는 옆면, 'end'는 나무의 마구리. */
export function bakeFace(key, value, face, size, variant = 0) {
  const layers = { size, color: new Uint8Array(size * size * 4), orm: new Uint8Array(size * size * 4), height: new Float32Array(size * size) }
  const seed = [...key].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), variant * 977 + 7) | 0
  const paint = RECIPES[key](noiseKit(seed), seeded(seed + 1)), out = [0, 0, 0, 0, 0, 0], shift = face === 'side' ? 0.37 : 0
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    paint(x / size + shift, y / size + shift, face === 'end', out)
    const o = i * 4
    layers.color[o] = min(255, max(0, out[0])); layers.color[o + 1] = min(255, max(0, out[1])); layers.color[o + 2] = min(255, max(0, out[2])); layers.color[o + 3] = 255
    layers.orm[o] = 255; layers.orm[o + 1] = clamp(out[3]) * 255; layers.orm[o + 2] = out[4] * 255; layers.orm[o + 3] = 255
    layers.height[i] = out[5]
  }
  if (face === 'top') engrave(layers, value, key, 1)
  return pack(layers)
}

/** 보석 윗면에 박는 숫자: 숫자와 그 둘레 그늘만 남기고 투명하다. */
export function bakeInlay(key, value, size) {
  const layers = { size, color: new Uint8Array(size * size * 4), orm: new Uint8Array(size * size * 4).fill(255), height: new Float32Array(size * size) }
  const ink = INLAY[key], rim = ink.halo ?? ink.rim
  layers.color.fill(ink.halo ? 255 : 0) // 어두운 숫자는 밝은 테로, 밝은 숫자는 그늘로 보석 무늬에서 떼어 낸다.
  const { mask, wide } = engrave(layers, value, key, 1.08)
  for (let i = 0; i < mask.length; i++) layers.color[i * 4 + 3] = 255 * min(1, max(mask[i], min(1, wide[i] * 3) * rim))
  return pack(layers)
}
