/** 점토 알갱이를 엄지로 눌러 붙인 풀밭과, 밀대로 민 길. 색과 요철을 한 장에 굽는다. */
import { BufferAttribute, CanvasTexture, DataTexture, LinearFilter, MeshStandardMaterial, PlaneGeometry, RGBAFormat, SRGBColorSpace } from 'three'
import { canvasOf, seeded } from './arcadeStage.js'
import { noise3 } from './clayKit.js'
import { COLS, PATH, ROWS, CELL } from './clayRules.js'

/** 칸 밖으로 남는 판의 테두리 폭 */
export const RIM = 0.42
const GRASS = [[124, 150, 74], [138, 164, 80], [110, 139, 70], [152, 172, 88], [122, 152, 92]]
const ROAD = [[221, 180, 124], [213, 168, 112], [229, 192, 140]]

const STRETCHES = PATH.slice(1).map((to, i) => [Math.min(to.x, PATH[i].x), Math.min(to.y, PATH[i].y), Math.max(to.x, PATH[i].x), Math.max(to.y, PATH[i].y)].map((value) => value / CELL))

/** 길 가운데까지의 거리(칸). 모서리는 둥글다. */
function roadDistance(x, y) {
  let best = 999
  for (const [left, top, right, bottom] of STRETCHES) {
    const dx = x < left ? left - x : x > right ? x - right : 0, dy = y < top ? top - y : y > bottom ? y - bottom : 0, d = dx * dx + dy * dy
    if (d < best) best = d
  }
  return Math.sqrt(best)
}

/** 흩어 놓은 점 가운데 가까운 둘을 찾아 점토 알갱이 하나하나의 볼록함과 이음매를 만든다. */
function pellets(size, spread, seed) {
  const random = seeded(seed), wide = Math.ceil(spread.x / size) + 2, tall = Math.ceil(spread.y / size) + 2
  const points = Array.from({ length: wide * tall }, () => [0.12 + random() * 0.76, 0.12 + random() * 0.76, random()])
  return (x, y) => {
    const gx = Math.floor(x / size), gy = Math.floor(y / size)
    let a = 81, b = 81, id = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = gx + i, cy = gy + j, point = points[((cy + tall) % tall) * wide + ((cx + wide) % wide)]
      const dx = cx + point[0] - x / size, dy = cy + point[1] - y / size, d = dx * dx + dy * dy
      if (d < a) { b = a; a = d; id = point[2] } else if (d < b) b = d
    }
    a = Math.sqrt(a)
    return { a, seam: Math.sqrt(b) - a, id }
  }
}

export function buildGround(detail) {
  const w = COLS + RIM * 2, h = ROWS + RIM * 2, px = Math.round(w * detail), py = Math.round(h * detail)
  const grassAt = pellets(0.56, { x: w, y: h }, 77), roadAt = pellets(0.85, { x: w, y: h }, 91), random = seeded(5)
  const height = new Float32Array(px * py), canvas = canvasOf(px, py), ctx = canvas.getContext('2d'), image = ctx.createImageData(px, py)
  const steps = Array.from({ length: 150 }, () => [random() * w, random() * h, 0.05 + random() * 0.05])
  for (let j = 0; j < py; j++) for (let i = 0; i < px; i++) {
    const x = i / detail, y = j / detail, cx = x - RIM, cy = y - RIM
    const wobble = noise3(x * 1.7, y * 1.7, 2) * 0.06, d = roadDistance(cx, cy) + wobble, road = 1 - Math.min(1, Math.max(0, (d - 0.42) / 0.1))
    const smear = noise3(x * 5, y * 5, 8) * 0.05
    const g = grassAt(x + smear, y - smear), r = roadAt(x, y)
    const bulge = Math.sqrt(Math.min(1, g.seam * 2.1)), crease = Math.min(1, r.seam * 9)
    let level = (0.07 + bulge * 0.07 - g.a * g.a * 0.06 + noise3(x * 6, y * 6, 5) * 0.012) * (1 - road) + (-0.02 + crease * 0.018 + noise3(x * 2.4, y * 2.4, 4) * 0.018) * road
    // 알갱이마다 눌러 붙인 엄지 자국
    level += Math.sin(g.a * 36 + g.id * 6 + noise3(x * 4, y * 4, 9) * 2.4) * 0.0045 * bulge * (1 - road) * Math.max(0, 1.3 - g.a * 1.6)
    // 길 가장자리는 풀밭 점토가 눌려 밀려난 턱
    level += Math.exp(-(((d - 0.53) / 0.07) ** 2)) * 0.05
    if (road > 0.8) for (const [sx, sy, sr] of steps) if (Math.abs(x - sx) < sr) { const e = ((x - sx) ** 2 + ((y - sy) * 1.3) ** 2) / (sr * sr); if (e < 1) level -= 0.03 * (1 - e) }
    height[j * px + i] = level
    const tint = GRASS[Math.floor(g.id * GRASS.length)], dirt = ROAD[Math.floor(r.id * ROAD.length)], mottle = noise3(x * 3.1, y * 9, 6) * 7
    const seam = 0.62 + 0.38 * bulge, k = (j * px + i) * 4, edge = 1 - 0.3 * Math.exp(-(((d - 0.46) / 0.05) ** 2))
    for (let c = 0; c < 3; c++) image.data[k + c] = ((tint[c] + mottle) * seam * (1 - road) + (dirt[c] + mottle) * (0.86 + 0.14 * crease) * road) * edge
    image.data[k + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  const slopes = new Uint8Array(px * py * 4), at = (i, j) => height[Math.min(py - 1, Math.max(0, j)) * px + Math.min(px - 1, Math.max(0, i))]
  for (let j = 0; j < py; j++) for (let i = 0; i < px; i++) {
    const nx = -(at(i + 1, j) - at(i - 1, j)) * detail * 0.5, ny = (at(i, j + 1) - at(i, j - 1)) * detail * 0.5, len = Math.hypot(nx, ny, 1), k = ((py - 1 - j) * px + i) * 4
    slopes[k] = 128 + (nx / len) * 127; slopes[k + 1] = 128 + (ny / len) * 127; slopes[k + 2] = 128 + 127 / len; slopes[k + 3] = 255
  }
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4
  const normalMap = new DataTexture(slopes, px, py, RGBAFormat)
  Object.assign(normalMap, { magFilter: LinearFilter, minFilter: LinearFilter, needsUpdate: true })

  const geometry = new PlaneGeometry(w, h, Math.round(w * 9), Math.round(h * 9)).rotateX(-Math.PI / 2), position = geometry.attributes.position
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + w / 2, y = position.getZ(i) + h / 2, edge = Math.min(x, y, w - x, h - y)
    const lip = Math.max(0, 1 - edge / 0.28), wave = noise3(x * 2.2, y * 2.2, 11) * 0.12 * lip
    // 판의 네 변은 손으로 누른 점토답게 둥글게 말려 내려간다
    position.setXYZ(i, position.getX(i) + wave, at(Math.round(x * detail), Math.round(y * detail)) - lip ** 2.2 * 0.42, position.getZ(i) + wave)
  }
  geometry.setAttribute('uv', new BufferAttribute(geometry.attributes.uv.array, 2))
  geometry.computeVertexNormals()
  const heightAt = (x, y) => at(Math.round((x + RIM) * detail), Math.round((y + RIM) * detail))
  return { geometry, material: new MeshStandardMaterial({ map, normalMap, roughness: 0.82 }), heightAt, dispose() { geometry.dispose(); map.dispose(); normalMap.dispose() } }
}

/** 조명 아래의 나무 작업대. 결과 이음매, 묻은 점토 자국까지 굽는다. */
export function benchTexture(size = 512) {
  const canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const plank = Math.floor((j / size) * 4), x = i / size, y = j / size, gap = Math.min(1, Math.abs((y * 4) % 1 - 0.01) * 60)
    const warp = noise3(x * 3 + plank * 9, y * 5, plank) * 0.12, grain = Math.sin((y + warp + plank * 0.37) * 190 + noise3(x * 6, y * 60, plank) * 2) * 0.5 + 0.5
    const tone = (0.72 + plank % 2 * 0.07 + grain * 0.13 + noise3(x * 14, y * 160, 3) * 0.07) * (0.55 + 0.45 * gap), k = (j * size + i) * 4
    image.data[k] = 152 * tone; image.data[k + 1] = 101 * tone; image.data[k + 2] = 66 * tone; image.data[k + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4
  return texture
}
