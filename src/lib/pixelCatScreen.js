/** 액정: 낮은 해상도 캔버스를 정수배로 키운다. 화면 배치, 도트 굽기, 글자 굽기를 맡는다. */
import { canvasOf } from './arcadeStage.js'
import { PALETTE } from './pixelCatArt.js'

/** 액정 안의 자리(점 단위). 조작 버튼을 겹쳐 놓는 화면 쪽도 같은 값을 쓴다. */
export const SCREENS = {
  tall: {
    w: 160, h: 184, field: { x: 0, y: 14, w: 160, h: 118 }, panel: { x: 0, y: 132, w: 160, h: 52, perRow: 11 },
    menu: { title: { x: 80, y: 5 }, card: { x: 4, y: 40, w: 152, h: 54 }, node: { x: 0, y: 98, w: 32, h: 34 }, info: { x: 80, y: 137 }, start: { x: 16, y: 154, w: 128, h: 27 } },
  },
  wide: {
    w: 232, h: 136, field: { x: 0, y: 14, w: 122, h: 122 }, panel: { x: 122, y: 14, w: 110, h: 122, perRow: 7 },
    menu: { title: { x: 53, y: 8 }, card: { x: 110, y: 4, w: 118, h: 56 }, node: { x: 109, y: 66, w: 24, h: 32 }, info: { x: 170, y: 108 }, start: { x: 6, y: 100, w: 94, h: 30 } },
  },
}

const FONT = "12px 'Galmuri11 Condensed'"
export const LINE = 14

export function bakeRows(rows, flip = false) {
  const canvas = canvasOf(rows[0].length, rows.length), ctx = canvas.getContext('2d')
  rows.forEach((row, y) => [...row].forEach((mark, x) => {
    if (mark === '.') return
    ctx.fillStyle = PALETTE[mark]
    ctx.fillRect(flip ? row.length - 1 - x : x, y, 1, 1)
  }))
  return canvas
}

/** 글꼴의 흐린 가장자리를 잘라 내 점으로 만든다. 같은 글은 한 번만 굽는다. */
export function createLettering() {
  const cache = new Map(), probe = canvasOf(1, 1).getContext('2d')
  probe.font = FONT
  const measure = (text) => { probe.font = FONT; return Math.ceil(probe.measureText(text).width) }

  function bake(text, ink) {
    const key = ink + text
    if (cache.has(key)) return cache.get(key)
    if (cache.size > 240) cache.delete(cache.keys().next().value)
    const width = measure(text) + 1, canvas = canvasOf(width, LINE), ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.font = FONT; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = PALETTE[ink]
    ctx.fillText(text, 0, 12)
    const pixels = ctx.getImageData(0, 0, width, LINE), tint = parseInt(PALETTE[ink].slice(1), 16)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const on = pixels.data[i + 3] > 110
      pixels.data[i] = tint >> 16; pixels.data[i + 1] = (tint >> 8) & 255; pixels.data[i + 2] = tint & 255; pixels.data[i + 3] = on ? 255 : 0
    }
    ctx.putImageData(pixels, 0, 0)
    cache.set(key, canvas)
    return canvas
  }

  /** 낱말 사이에서 줄을 바꾼다. */
  function wrap(text, width) {
    const lines = []
    for (const word of text.split(' ')) {
      const joined = lines.length ? `${lines.at(-1)} ${word}` : word
      if (lines.length && measure(joined) <= width) lines[lines.length - 1] = joined
      else lines.push(word)
    }
    return lines
  }

  return {
    measure, wrap, forget: () => cache.clear(),
    draw(ctx, text, x, y, { ink = 'w', align = 'left', shadow = null, scale = 1 } = {}) {
      if (!text) return
      const image = bake(text, ink), w = image.width * scale, left = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x)
      if (shadow) ctx.drawImage(bake(text, shadow), left + scale, y + scale, w, image.height * scale)
      ctx.drawImage(image, left, y, w, image.height * scale)
    },
  }
}
export const FONT_REQUEST = [FONT, '코딩 어드벤처 Code Adventure 0123456789']
