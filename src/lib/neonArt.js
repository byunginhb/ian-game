/** 유리관 굽기: 꺼진 관(회색 유리, 전극, 고정 클립)과 켜진 관(번짐, 색, 흰 심지)을 한 장씩 만들어 둔다. */
import { canvasOf } from './arcadeStage.js'
import { GLYPHS, NEON, PICTURES } from './neonTubes.js'

const NS = 'http://www.w3.org/2000/svg'
const samples = new Map()

export const mix = (hex, other, amount) => {
  const read = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
  const a = read(hex), b = read(other)
  return `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * amount)).join(' ')})`
}
export const alpha = (hex, value) => `${hex}${Math.round(Math.max(0, Math.min(1, value)) * 255).toString(16).padStart(2, '0')}`

/** 전극과 클립이 놓일 자리: 양 끝점과, 길이를 따라 고른 중간 점의 위치와 방향. */
function pointsOf(d) {
  if (!samples.has(d)) {
    const path = document.createElementNS(NS, 'path')
    path.setAttribute('d', d)
    const length = path.getTotalLength(), at = (l) => { const p = path.getPointAtLength(l), q = path.getPointAtLength(Math.min(length, l + 0.5)), o = path.getPointAtLength(Math.max(0, l - 0.5)); return { x: p.x, y: p.y, angle: Math.atan2(q.y - o.y, q.x - o.x) } }
    const count = length < 26 ? 0 : Math.max(1, Math.round(length / 62))
    const clips = Array.from({ length: count }, (_, i) => at(length * (i + 0.5) / count))
    samples.set(d, { ends: length < 16 ? [] : [at(0), at(length)], clips })
  }
  return samples.get(d)
}

/** groups: [색, 관…] 목록. 그림 칸 크기 box를 w×h(CSS 픽셀)로 늘려 굽는다. 관 굵기는 늘어나지 않는다. */
export function bakeTubes(groups, box, { w, h, tube, dpr, lit, calm = false }) {
  const pad = lit ? tube * 5 : tube * 2
  const canvas = canvasOf((w + pad * 2) * dpr, (h + pad * 2) * dpr), ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr); ctx.translate(pad, pad)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const sx = w / box[0], sy = h / box[1], matrix = new DOMMatrix([sx, 0, 0, sy, 0, 0])
  const tubes = groups.flatMap(([color, ...paths]) => paths.map((d) => { const path = new Path2D(); path.addPath(new Path2D(d), matrix); return { color: NEON[color] ?? color, path, d } }))

  ctx.fillStyle = '#0b0a16'; ctx.strokeStyle = '#8b90ad'
  for (const { d } of tubes) for (const { x, y, angle } of pointsOf(d).clips) {
    ctx.save(); ctx.translate(x * sx, y * sy); ctx.rotate(angle)
    ctx.lineWidth = tube * 0.3; ctx.beginPath(); ctx.moveTo(0, -tube * 0.95); ctx.lineTo(0, tube * 0.95); ctx.stroke(); ctx.restore()
  }
  if (!lit) {
    ctx.save(); ctx.translate(tube * 0.35, tube * 0.6); ctx.strokeStyle = '#05040c99'; ctx.lineWidth = tube
    for (const { path } of tubes) ctx.stroke(path)
    ctx.restore()
    for (const { path } of tubes) {
      ctx.strokeStyle = '#7d84a4'; ctx.lineWidth = tube; ctx.stroke(path)
      ctx.strokeStyle = '#3b3f5a'; ctx.lineWidth = tube * 0.62; ctx.stroke(path)
      ctx.save(); ctx.translate(-tube * 0.16, -tube * 0.18); ctx.strokeStyle = '#c4cbe4'; ctx.lineWidth = tube * 0.16; ctx.stroke(path); ctx.restore()
    }
  } else {
    for (const { path, color } of tubes) {
      ctx.strokeStyle = color; ctx.lineWidth = tube * 0.8
      ctx.shadowColor = color
      if (!calm) { ctx.shadowBlur = tube * 5 * dpr; ctx.stroke(path) }
      ctx.shadowBlur = tube * 1.8 * dpr; ctx.stroke(path)
      ctx.shadowBlur = 0; ctx.lineWidth = tube; ctx.stroke(path)
    }
    for (const { path, color } of tubes) {
      ctx.strokeStyle = mix(color, '#ffffff', 0.55); ctx.lineWidth = tube * 0.6; ctx.stroke(path)
      ctx.strokeStyle = mix(color, '#ffffff', 0.93); ctx.lineWidth = tube * 0.28; ctx.stroke(path)
    }
  }
  // 전극: 관 양 끝의 검게 칠한 부분과 금속 마개
  for (const { d } of tubes) for (const [i, { x, y, angle }] of pointsOf(d).ends.entries()) {
    ctx.save(); ctx.translate(x * sx, y * sy); ctx.rotate(angle + (i ? Math.PI : 0))
    ctx.fillStyle = '#17152a'; ctx.fillRect(-tube * 0.75, -tube * 0.56, tube * 1.25, tube * 1.12)
    ctx.fillStyle = '#a9aec6'; ctx.fillRect(-tube * 0.75, -tube * 0.56, tube * 0.34, tube * 1.12); ctx.restore()
  }
  return { canvas, pad, w: w + pad * 2, h: h + pad * 2 }
}

export const bakePicture = (word, size, options) => bakeTubes(PICTURES[word], [100, 100], { w: size, h: size, tube: Math.max(2, size * 0.037), ...options })
export const bakeLetter = (letter, color, w, h, options) => bakeTubes([[color, ...GLYPHS[letter]]], [60, 100], { w, h, tube: Math.max(2.4, Math.min(w * 0.13, h * 0.09)), ...options })
/** 아직 못 맞힌 자리에 걸린 빈 관. 글자 모양을 알려 주지 않도록 모두 같은 가로 막대다. */
export const bakeBlank = (w, h, options) => bakeTubes([['white', 'M8 86 H52']], [60, 100], { w, h, tube: Math.max(2.4, Math.min(w * 0.13, h * 0.09)), lit: false, ...options })
export const stamp = (ctx, sprite, x, y) => ctx.drawImage(sprite.canvas, x - sprite.pad, y - sprite.pad, sprite.w, sprite.h)
