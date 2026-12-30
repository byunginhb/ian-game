/** 일곱 가지 색유리. 빛이 두께를 지나며 짙어지는 식(색^두께)으로 한 점씩 굽는다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { cellsOf, KINDS } from './tetris.js'

/** 유리가 통과시키는 빛(0~1). 바닥에 번지는 빛도 이 색이다. */
export const LIGHT = {
  I: [0.2, 0.82, 0.93], O: [1, 0.76, 0.17], T: [0.68, 0.28, 0.95], S: [0.2, 0.78, 0.3],
  Z: [0.96, 0.09, 0.15], J: [0.13, 0.32, 0.98], L: [1, 0.45, 0.07],
}
export const lightOf = (kind, alpha = 1) => `rgba(${LIGHT[kind].map((v) => Math.round(v * 255)).join(',')},${alpha})`

export function makeNoise(seed) {
  const random = seeded(seed), grid = Float32Array.from({ length: 4096 }, () => random())
  const at = (x, y) => grid[((y & 63) << 6) | (x & 63)]
  const smooth = (t) => t * t * (3 - 2 * t)
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy)
    const top = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx
    return top * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy
  }
}
export const cloudy = (noise, x, y) => (noise(x, y) * 4 + noise(x * 2 + 7, y * 2) * 2 + noise(x * 4, y * 4 + 9)) / 7

/** 흩어진 점까지의 가까운 거리 둘. 망치 자국과 금 간 유리에 쓴다. */
function scatter(seed, density) {
  const random = seeded(seed), size = Math.ceil(4 * density) + 2
  const points = Array.from({ length: size * size }, (_, i) => [(i % size) - 1 + random(), Math.floor(i / size) - 1 + random(), random()])
  return (x, y) => {
    const px = x * density, py = y * density, cx = Math.floor(px) + 1, cy = Math.floor(py) + 1
    let near = 9, second = 9, tag = 0
    for (let j = Math.max(0, cy - 1); j <= Math.min(size - 1, cy + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(size - 1, cx + 1); i++) {
      const [qx, qy, name] = points[j * size + i], d = Math.hypot(qx - px, qy - py)
      if (d < near) { second = near; near = d; tag = name } else if (d < second) second = d
    }
    return [near, second, tag]
  }
}

/** 종류마다 [두께, 흰빛]을 돌려준다. x, y는 조각 안의 칸 좌표(0~4). */
function surfaces() {
  const noise = makeNoise(71), hammer = scatter(5, 3.4), crack = scatter(12, 2.1), seeds = scatter(33, 3.2)
  return {
    // 세로로 골이 진 골판 유리
    I: (x, y) => { const rib = Math.sin(Math.PI * (x * 4 + 0.12 * Math.sin(y * 2.4))); return [0.45 + 1.5 * (1 - Math.abs(rib)) ** 1.4 + 0.25 * noise(x * 2, y * 3), Math.max(0, rib) ** 9 * 0.42] },
    // 입으로 불어 돌려 편 둥근 유리. 가운데에 배꼽이 남는다.
    O: (x, y) => { const r = Math.hypot(x - 1, y - 1) + 0.03 * noise(x * 4, y * 4); return [0.75 + 0.42 * Math.sin(r * 21) + 0.5 * r + 1.1 * Math.exp(-r * r * 60), Math.exp(-((r - 0.17) ** 2) * 900) * 0.55 + Math.max(0, Math.sin(r * 21 + 2)) ** 8 * 0.16] },
    // 망치로 두드린 유리
    T: (x, y) => { const [near, second] = hammer(x, y); return [0.4 + 1.25 * near + 0.2 * noise(x * 3, y * 3), Math.max(0, 0.32 - near) * 1.5 + (second - near < 0.07 ? 0.1 : 0)] },
    // 젖빛 줄이 흐르는 유리
    S: (x, y) => { const warp = cloudy(noise, x * 0.9, y * 0.9) * 3, band = cloudy(noise, x * 0.7 + warp, y * 2.6 + warp); return [0.35 + 1.9 * band, Math.max(0, band - 0.52) * 1.5] },
    // 공기 방울이 든 유리
    Z: (x, y) => { const [near, , tag] = seeds(x, y), size = 0.1 + tag * 0.2, ring = Math.abs(near - size); return [0.75 + 0.5 * cloudy(noise, x, y) + (ring < 0.05 ? 1.1 : near < size ? -0.35 : 0), near < size * 0.55 ? 0.34 : 0] },
    // 물에 담가 금을 낸 유리
    J: (x, y) => { const [near, second] = crack(x + 0.1 * noise(x * 5, y * 5), y), edge = second - near; return [0.5 + 0.75 * near + 0.35 * noise(x * 2, y * 2), edge < 0.13 ? 0.62 * (1 - edge / 0.13) : 0] },
    // 비스듬히 주름 잡힌 유리
    L: (x, y) => { const fold = Math.sin((x + y * 0.8) * 7.5 + noise(x * 1.6, y * 1.6) * 4); return [0.75 + 0.6 * fold, Math.max(0, -fold) ** 6 * 0.3] },
  }
}

const TEXTURE = 4
const SHARDS = 7

/** size: 한 칸의 기기 픽셀 수. */
export function bakeGlass(size) {
  const px = Math.max(8, Math.round(size)), side = px * TEXTURE, surface = surfaces()
  const textures = {}, shards = {}
  for (const kind of KINDS) {
    const canvas = canvasOf(side, side), ctx = canvas.getContext('2d'), image = ctx.createImageData(side, side)
    let above = new Float32Array(side)
    for (let y = 0; y < side; y++) {
      const row = new Float32Array(side)
      for (let x = 0; x < side; x++) {
        const [thick, white] = surface[kind](x / px, y / px)
        row[x] = thick
        // 왼쪽 위 결의 기울기가 만드는 반짝임
        const slope = Math.max(-0.25, Math.min(0.25, (thick - (x ? row[x - 1] : thick) + thick - (y ? above[x] : thick)) * px * 0.02))
        const i = (y * side + x) * 4
        for (let c = 0; c < 3; c++) image.data[i + c] = 255 * Math.min(1, Math.pow(LIGHT[kind][c], Math.max(0.12, thick)) * 1.06 + white * (0.55 + LIGHT[kind][c] * 0.45) + slope)
        image.data[i + 3] = 255
      }
      above = row
    }
    ctx.putImageData(image, 0, 0)
    textures[kind] = canvas
    shards[kind] = Array.from({ length: SHARDS }, (_, i) => bakeShard(canvas, px, i))
  }
  return { px, textures, shards }
}

function bakeShard(texture, px, index) {
  const random = seeded(index * 97 + 13), size = px * (0.65 + random() * 0.5), canvas = canvasOf(size, size), ctx = canvas.getContext('2d')
  const corners = 3 + (index % 3), start = random() * 6
  ctx.beginPath()
  for (let i = 0; i < corners; i++) {
    const a = start + ((i + random() * 0.6) / corners) * Math.PI * 2, r = size * (0.3 + random() * 0.18)
    ctx.lineTo(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.save(); ctx.clip(); ctx.drawImage(texture, -random() * px * 2, -random() * px * 2); ctx.restore()
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(1, px * 0.05); ctx.stroke()
  return canvas
}

const SIDES = [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1]]

/** 칸들을 유리와 납선으로 그린다. cells: { x, y, u, v, kind, id }[] */
export function drawGlass(ctx, cells, cell, glass) {
  const at = new Map(cells.map((one) => [one.x + one.y * 64, one])), { px, textures } = glass
  for (const { x, y, u, v, kind } of cells) ctx.drawImage(textures[kind], u * px, v * px, px, px, x * cell, y * cell, cell, cell)
  const thick = [], thin = []
  for (const one of cells) for (const [dx, dy, x0, y0, x1, y1] of SIDES) {
    const other = at.get(one.x + dx + (one.y + dy) * 64), line = [(one.x + x0) * cell, (one.y + y0) * cell, (one.x + x1) * cell, (one.y + y1) * cell]
    if (other?.id === one.id) thin.push(line); else thick.push(line)
  }
  const trace = (lines, width, style, shift = 0) => {
    ctx.beginPath()
    for (const [x0, y0, x1, y1] of lines) { ctx.moveTo(x0 + shift, y0 + shift); ctx.lineTo(x1 + shift, y1 + shift) }
    ctx.lineWidth = width; ctx.strokeStyle = style; ctx.stroke()
  }
  ctx.save(); ctx.lineCap = 'round'
  trace(thick, cell * 0.42, 'rgba(8,6,14,.2)') // 납선 옆에 낀 묵은 때
  trace(thin, Math.max(1, cell * 0.055), 'rgba(8,6,14,.55)')
  trace(thick, cell * 0.17, '#131217')
  trace(thick, Math.max(0.7, cell * 0.04), 'rgba(165,168,182,.6)', -cell * 0.03)
  ctx.restore()
}

/** 조각 하나(보관, 다음, 내려오는 조각)를 미리 구운 그림. 둘레에 납선 몫의 여백이 있다. */
export function bakePiece(kind, turn, cell, dpr, glass) {
  const cells = cellsOf(kind, turn), xs = cells.map(([x]) => x), ys = cells.map(([, y]) => y)
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1, pad = cell * 0.25
  const canvas = canvasOf((w * cell + pad * 2) * dpr, (h * cell + pad * 2) * dpr), ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr); ctx.translate(pad, pad)
  drawGlass(ctx, cells.map(([u, v]) => ({ x: u - x0, y: v - y0, u, v, kind, id: 1 })), cell, glass)
  return { canvas, x0, y0, pad, width: canvas.width / dpr, height: canvas.height / dpr, w: w * cell, h: h * cell }
}
