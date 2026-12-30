/** 2차원 점토: 글씨를 도톰하게 빚어 굽고, 화면 단추에 입힐 지문 무늬를 만든다. */
import { canvasOf } from './arcadeStage.js'
import { noise3 } from './clayKit.js'

export const CLAY_FONT = '"Bagel Fat One", "Jua", "Apple SD Gothic Neo", sans-serif'

function blur(source, w, h, r) {
  let from = source
  for (const [step, line, count, lines] of [[1, w, w, h], [w, 1, h, w]]) {
    const to = new Float32Array(w * h)
    for (let l = 0; l < lines; l++) {
      const base = l * line
      let sum = 0
      for (let i = -r; i <= r; i++) sum += from[base + Math.min(count - 1, Math.max(0, i)) * step]
      for (let i = 0; i < count; i++) {
        to[base + i * step] = sum / (r * 2 + 1)
        sum += from[base + Math.min(count - 1, i + r + 1) * step] - from[base + Math.max(0, i - r) * step]
      }
    }
    from = to
  }
  return from
}

/** 색색의 점토로 빚은 글씨. 글자마다 조금씩 기울고 높이가 다르다. */
export function bakeClayText(text, { size, colors, gap = 0.02, wobble = 1 }) {
  const measure = canvasOf(8, 8).getContext('2d')
  measure.font = `${size}px ${CLAY_FONT}`
  const letters = [...text], widths = letters.map((letter) => measure.measureText(letter).width + (letter === ' ' ? -size * 0.08 : size * gap))
  const pad = Math.ceil(size * 0.2), w = Math.ceil(widths.reduce((sum, width) => sum + width, 0) + pad * 2), h = Math.ceil(size * 1.22 + pad * 2)
  const canvas = canvasOf(w, h), ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.font = measure.font; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.012
  let x = pad, painted = 0
  letters.forEach((letter, i) => {
    if (letter !== ' ') {
      const tint = colors[painted++ % colors.length]
      ctx.save(); ctx.translate(x + widths[i] / 2, pad + size * 0.98 + Math.sin(i * 2.4) * size * 0.022 * wobble); ctx.rotate(Math.sin(i * 1.9 + 1) * 0.05 * wobble)
      ctx.fillStyle = tint; ctx.strokeStyle = tint
      ctx.strokeText(letter, 0, 0); ctx.fillText(letter, 0, 0); ctx.restore()
    }
    x += widths[i]
  })
  const image = ctx.getImageData(0, 0, w, h), mask = new Float32Array(w * h)
  for (let i = 0; i < mask.length; i++) mask[i] = image.data[i * 4 + 3] / 255
  const near = blur(blur(mask, w, h, Math.max(1, Math.round(size * 0.02))), w, h, Math.max(1, Math.round(size * 0.02)))
  const wide = blur(blur(mask, w, h, Math.max(1, Math.round(size * 0.045))), w, h, Math.max(1, Math.round(size * 0.045)))
  const height = new Float32Array(w * h), s = 9 / size
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i
    if (!mask[k]) continue
    const ridge = Math.sin((Math.hypot(i * 0.8 - w * 0.31, j - h * 0.4) + noise3(i * s * 0.4, j * s * 0.4, 1) * size * 0.1) * 62 / size) * Math.max(0, noise3(i * s * 0.35, j * s * 0.35, 7) * 2.4 - 0.25)
    height[k] = near[k] * 0.75 + wide[k] * 0.75 + noise3(i * s * 0.5, j * s * 0.5, 3) * 0.075 + noise3(i * s * 1.6, j * s * 1.6, 9) * 0.03 + ridge * 0.021
  }
  const at = (i, j) => height[Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))]
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4
    if (!image.data[k + 3]) continue
    const nx = (at(i - 1, j) - at(i + 1, j)) * size * 0.13, ny = (at(i, j - 1) - at(i, j + 1)) * size * 0.13, len = Math.hypot(nx, ny, 1)
    const light = Math.max(0, (nx * -0.5 + ny * -0.66 + 0.56) / len), shine = Math.max(0, (nx * -0.34 + ny * -0.45 + 0.83) / len) ** 9 * 26
    // 획과 획 사이의 좁은 골은 어둡게 눌러 글자가 또렷이 읽히게 한다
    const crease = Math.min(1, Math.max(0, (near[j * w + i] - 0.45) * 2.6)), shade = (0.4 + light * 0.86) * (0.5 + 0.5 * crease)
    for (let c = 0; c < 3; c++) image.data[k + c] = Math.min(255, image.data[k + c] * shade * (c === 2 ? 0.96 + (1 - light) * 0.05 : 1) + shine)
  }
  ctx.putImageData(image, 0, 0)
  const out = canvasOf(w, h), o = out.getContext('2d')
  o.shadowColor = 'rgba(38,16,8,0.6)'; o.shadowBlur = size * 0.08; o.shadowOffsetX = size * 0.035; o.shadowOffsetY = size * 0.075
  o.drawImage(canvas, 0, 0)
  return out
}

/** 단추 위에 겹치는 지문 음영(회색 128이 원래 색). */
export function bakeClayGrain(size = 180) {
  const canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size)
  const prints = [[48, 40, 34, 0.5], [142, 104, 40, 2.4]]
  const height = (x, y) => {
    let h = noise3(Math.cos(x / size * 6.283) * 1.6, Math.sin(x / size * 6.283) * 1.6 + Math.cos(y / size * 6.283) * 1.6, Math.sin(y / size * 6.283) * 1.6) * 3.4
    h += noise3(x * 0.21, y * 0.21, 4) * 0.22
    for (const [px, py, r, turn] of prints) {
      const dx = x - px, dy = y - py, a = dx * Math.cos(turn) + dy * Math.sin(turn), b = (-dx * Math.sin(turn) + dy * Math.cos(turn)) * 1.35, d = Math.hypot(a, b) / r
      // 지문은 고리 모양이 아니라 한쪽으로 열린 활 모양이고, 군데군데 덜 찍힌다
      if (d < 1) h += Math.sin((Math.hypot(a + 9, Math.max(0, b + 6) * 0.8) + noise3(x * 0.05, y * 0.05, 2) * 5) * 1.9) * 0.3 * Math.min(1, (1 - d) * 2) * Math.max(0, noise3(x * 0.045, y * 0.045, 6) + 0.55)
    }
    return h
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = 128 + ((height(x, y) - height(x + 1, y)) + (height(x, y) - height(x, y + 1))) * -26, k = (y * size + x) * 4
    image.data[k] = image.data[k + 1] = image.data[k + 2] = v; image.data[k + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}
