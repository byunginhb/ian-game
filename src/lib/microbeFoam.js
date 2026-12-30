/** 비누 거품: 얇은 막의 간섭색을 두께에서 계산해 굽고, 맞닿은 거품은 면을 맞대게 그린다. */
import { canvasOf } from './arcadeStage.js'

const TILE = 128, FRAMES = 14, SIDES = 30
const WAVES = [630, 532, 455]
const COS = Array.from({ length: SIDES }, (_, i) => Math.cos(i / SIDES * Math.PI * 2)), SIN = Array.from({ length: SIDES }, (_, i) => Math.sin(i / SIDES * Math.PI * 2))

/** 막 하나를 굽는다. phase가 한 바퀴 돌면 처음 무늬로 이어진다. */
function bakeFilm(phase) {
  const canvas = canvasOf(TILE, TILE), ctx = canvas.getContext('2d'), image = ctx.createImageData(TILE, TILE), data = image.data
  for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
    const x = (px + 0.5) / TILE * 2 - 1, y = (py + 0.5) / TILE * 2 - 1, rho = Math.hypot(x, y)
    if (rho > 1.02) continue
    const z = Math.sqrt(Math.max(0, 1 - rho * rho))
    // 막은 아래로 흘러 두꺼워지고, 소용돌이가 그 위를 흐른다.
    const swirl = Math.sin(3.1 * x + 2.2 * Math.sin(2.4 * y + phase) + phase) + 0.7 * Math.sin(4.7 * y - 2.6 * x + 1.7 * Math.sin(2.9 * x - phase))
    const thick = 300 + 170 * y + 92 * swirl + 110 * rho * rho
    const bend = Math.sqrt(1 - (1 - z * z) / 1.77)
    const rim = (1 - z) ** 1.35
    const i = (py * TILE + px) * 4
    for (let c = 0; c < 3; c++) {
      const shine = Math.sin(2 * Math.PI * 1.33 * thick * bend / WAVES[c]) ** 2
      data[i + c] = 255 * (0.06 + 0.94 * shine)
    }
    const edge = Math.min(1, Math.max(0, (1.0 - rho) * TILE * 0.5))
    let alpha = 0.19 + 0.68 * rim
    // 창문 모양 반사: 왼쪽 위의 굽은 빛과 오른쪽 아래의 되비친 빛.
    const glint = Math.max(0, 1 - Math.abs(rho - 0.7) / 0.085) * Math.max(0, 1 - Math.abs(Math.atan2(y, x) + 2.25) / 0.5)
    const back = Math.max(0, 1 - Math.abs(rho - 0.8) / 0.05) * Math.max(0, 1 - Math.abs(Math.atan2(y, x) - 0.85) / 0.55) * 0.75
    const white = Math.min(1, (glint + back) * 1.6)
    for (let c = 0; c < 3; c++) data[i + c] += (255 - data[i + c]) * white
    alpha = Math.max(alpha, white * 0.95)
    data[i + 3] = 255 * alpha * edge
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

export function createFoamArt() {
  const films = [], patterns = []
  const edge = new Float32Array(SIDES)
  return {
    /** 프레임마다 하나씩만 구워 첫 화면이 멈추지 않게 한다. */
    warm(ctx) {
      if (films.length === FRAMES) return
      const film = bakeFilm(films.length / FRAMES * Math.PI * 2)
      films.push(film); patterns.push(ctx.createPattern(film, 'no-repeat'))
    },
    draw(ctx, foam, time, visible = () => true) {
      if (!patterns.length) return
      ctx.lineJoin = 'round'
      for (let i = 0; i < foam.length; i++) {
        const bubble = foam[i]
        if (!visible(bubble)) continue
        const r = bubble.r * (0.35 + 0.65 * bubble.grow) * (bubble.age > bubble.life - 0.12 ? 1.08 : 1)
        edge.fill(r)
        for (let j = 0; j < foam.length; j++) {
          if (j === i) continue
          const other = foam[j], dx = other.x - bubble.x, dy = other.y - bubble.y, span = r + other.r
          if (dx > span || dx < -span || dy > span || dy < -span) continue
          const d = Math.hypot(dx, dy)
          if (d >= span || d < 0.5) continue
          // 두 원이 만나는 선이 곧 맞댄 면이다.
          const wall = Math.max(r * 0.16, (d * d + r * r - other.r * other.r) / (2 * d)), nx = dx / d, ny = dy / d
          if (wall >= r) continue
          for (let k = 0; k < SIDES; k++) { const facing = COS[k] * nx + SIN[k] * ny; if (facing > 0.02) edge[k] = Math.min(edge[k], wall / facing) }
        }
        const scale = r / (TILE / 2)
        ctx.save()
        ctx.translate(bubble.x, bubble.y); ctx.scale(scale, scale); ctx.translate(-TILE / 2, -TILE / 2)
        ctx.beginPath()
        for (let k = 0; k < SIDES; k++) ctx.lineTo(TILE / 2 + COS[k] * edge[k] / scale, TILE / 2 + SIN[k] * edge[k] / scale)
        ctx.closePath()
        ctx.fillStyle = patterns[Math.floor(time * 7 + bubble.tone * FRAMES) % patterns.length]
        ctx.fill()
        ctx.lineWidth = 2.1 / scale; ctx.strokeStyle = 'rgba(255,255,255,0.78)'; ctx.stroke()
        ctx.lineWidth = 0.85 / scale; ctx.strokeStyle = bubble.tone > 0.5 ? 'rgba(74,62,158,0.62)' : 'rgba(10,104,130,0.62)'; ctx.stroke()
        ctx.restore()
      }
    },
  }
}
