/** 로봇 공장의 표면: 도장 강판·고무·경고 줄무늬를 한 장에 모은 그림책과 벨트·바닥·숫자판. 모두 캔버스로 굽는다. */
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three'
import { canvasOf, seeded } from './arcadeStage.js'

const CELL = 256, GRID = 4
/** 그림책 칸 이름. 모델은 이 이름으로 표면을 고른다. */
export const CELLS = {
  robot: 0, panel: 1, steel: 2, rubber: 3,
  stripe: 4, plate: 5, lens: 6, grill: 7,
  paint: 8, corrugated: 9, crate: 10, brick: 11,
  rivet: 12, glow: 13, cable: 14, rust: 15,
}
const corner = (name) => [(CELLS[name] % GRID) * CELL, Math.floor(CELLS[name] / GRID) * CELL]

export function textureOf(canvas, { srgb = true, repeat = false, anisotropy = 4 } = {}) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = anisotropy
  return texture
}

function speckle(ctx, x, y, w, h, count, colors, size, random) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(random() * colors.length)]
    const s = size * (0.3 + random())
    ctx.fillRect(x + random() * (w - s), y + random() * (h - s), s, s * (0.5 + random()))
  }
}
function scratches(ctx, x, y, count, color, random, length = 60) {
  ctx.strokeStyle = color
  for (let i = 0; i < count; i++) {
    const sx = x + 10 + random() * (CELL - 20), sy = y + 10 + random() * (CELL - 20), a = random() * 6.28, l = length * (0.2 + random())
    ctx.lineWidth = 0.5 + random() * 1.4
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); ctx.stroke()
  }
}

/** 색(정점 색과 곱해진다), 거칠기·금속, 높이 세 장을 함께 그린다. */
function paintAtlas() {
  const size = CELL * GRID, random = seeded(41)
  const [color, orm, height] = [0, 1, 2].map(() => canvasOf(size, size))
  const c = color.getContext('2d'), o = orm.getContext('2d'), h = height.getContext('2d')
  const fill = (name, base, rough, metal) => {
    const [x, y] = corner(name)
    for (const [ctx, style] of [[c, base], [o, `rgb(255,${Math.round(rough * 255)},${Math.round(metal * 255)})`], [h, '#808080']]) {
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, CELL, CELL); ctx.clip(); ctx.fillStyle = style; ctx.fillRect(x, y, CELL, CELL); ctx.restore()
    }
    return [x, y]
  }
  const inside = (x, y, draw) => { for (const ctx of [c, o, h]) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, CELL, CELL); ctx.clip() } draw(); for (const ctx of [c, o, h]) ctx.restore() }
  const bolt = (x, y, r = 8) => {
    c.fillStyle = '#5a5c5e'; c.beginPath(); c.arc(x + 1.5, y + 2.5, r + 1.5, 0, 6.3); c.fill()
    c.fillStyle = '#c9cbca'; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos(i * 1.047) * r, y + Math.sin(i * 1.047) * r); c.fill()
    o.fillStyle = 'rgb(255,85,235)'; o.beginPath(); o.arc(x, y, r, 0, 6.3); o.fill()
    h.fillStyle = '#e8e8e8'; h.beginPath(); h.arc(x, y, r, 0, 6.3); h.fill()
  }
  /** 도장이 벗겨져 강철이 드러난 모서리 */
  const wear = (x, y, amount) => {
    for (let i = 0; i < amount; i++) {
      const side = Math.floor(random() * 4), t = random() * CELL, d = random() ** 2.4 * 16, w = 4 + random() * 20, k = 2 + random() * 6
      const [px, py, pw, ph] = side === 0 ? [t, d, w, k] : side === 1 ? [t, CELL - d - k, w, k] : side === 2 ? [d, t, k, w] : [CELL - d - k, t, k, w]
      c.fillStyle = random() < 0.6 ? '#8d8f8e' : '#4a4644'; c.fillRect(x + px, y + py, pw, ph)
      o.fillStyle = 'rgb(255,90,220)'; o.fillRect(x + px, y + py, pw, ph)
      h.fillStyle = '#6a6a6a'; h.fillRect(x + px, y + py, pw, ph)
    }
  }
  const grime = (x, y) => {
    const g = c.createLinearGradient(0, y, 0, y + CELL)
    g.addColorStop(0, 'rgba(40,34,28,0)'); g.addColorStop(0.72, 'rgba(40,34,28,.05)'); g.addColorStop(1, 'rgba(40,34,28,.38)')
    c.fillStyle = g; c.fillRect(x, y, CELL, CELL)
    for (let i = 0; i < 7; i++) { const sx = x + random() * CELL, l = 30 + random() * 90, sg = c.createLinearGradient(0, y + 20, 0, y + 20 + l); sg.addColorStop(0, 'rgba(50,40,32,.24)'); sg.addColorStop(1, 'rgba(50,40,32,0)'); c.fillStyle = sg; c.fillRect(sx, y + 20, 2 + random() * 5, l) }
  }
  const seam = (x1, y1, x2, y2) => {
    for (const [ctx, style, w] of [[c, 'rgba(20,18,16,.7)', 3], [h, '#2a2a2a', 4]]) { ctx.strokeStyle = style; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke() }
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x1 + 2, y1 + 2.5); c.lineTo(x2 + 2, y2 + 2.5); c.stroke()
  }

  for (const [name, rough] of [['robot', 0.42], ['paint', 0.5]]) {
    const [x, y] = fill(name, '#f4f4f2', rough, 0.12)
    inside(x, y, () => { speckle(c, x, y, CELL, CELL, 500, ['rgba(0,0,0,.035)', 'rgba(255,255,255,.12)'], 5, random); grime(x, y); scratches(c, x, y, 16, 'rgba(70,64,58,.3)', random); wear(x, y, 34) })
  }
  let [x, y] = fill('panel', '#f2f2ef', 0.45, 0.15)
  inside(x, y, () => {
    speckle(c, x, y, CELL, CELL, 400, ['rgba(0,0,0,.04)', 'rgba(255,255,255,.14)'], 5, random); grime(x, y)
    seam(x + 14, y + 128, x + 242, y + 128); seam(x + 14, y + 14, x + 242, y + 14); seam(x + 14, y + 242, x + 242, y + 242); seam(x + 14, y + 14, x + 14, y + 242); seam(x + 242, y + 14, x + 242, y + 242)
    scratches(c, x, y, 14, 'rgba(70,64,58,.3)', random); wear(x, y, 30)
    for (const [bx, by] of [[32, 32], [224, 32], [32, 224], [224, 224], [32, 108], [224, 108]]) bolt(x + bx, y + by)
  })
  ;[x, y] = fill('steel', '#c6c8c8', 0.34, 0.92)
  inside(x, y, () => { for (let i = 0; i < 260; i++) { c.fillStyle = random() < 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(20,24,28,.09)'; c.fillRect(x, y + random() * CELL, CELL, 0.6 + random() * 1.6); o.fillStyle = `rgba(255,${60 + random() * 90},235,.4)`; o.fillRect(x, y + random() * CELL, CELL, 1.4) } speckle(c, x, y, CELL, CELL, 60, ['rgba(60,44,30,.25)'], 14, random) })
  ;[x, y] = fill('rubber', '#d6d6d6', 0.88, 0)
  inside(x, y, () => { for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x, y + i * 16, CELL, 6); h.fillStyle = '#303030'; h.fillRect(x, y + i * 16, CELL, 6); h.fillStyle = '#c0c0c0'; h.fillRect(x, y + i * 16 + 8, CELL, 5) } speckle(c, x, y, CELL, CELL, 200, ['rgba(255,255,255,.14)', 'rgba(0,0,0,.2)'], 6, random) })
  ;[x, y] = fill('stripe', '#e9b41c', 0.5, 0.05)
  inside(x, y, () => { for (const [ctx, style] of [[c, '#1f1f20']]) { ctx.fillStyle = style; for (let i = -4; i < 8; i++) { ctx.beginPath(); ctx.moveTo(x + i * 64, y + CELL); ctx.lineTo(x + i * 64 + 32, y + CELL); ctx.lineTo(x + i * 64 + 32 + 128, y); ctx.lineTo(x + i * 64 + 128, y); ctx.fill() } } grime(x, y); scratches(c, x, y, 26, 'rgba(120,116,108,.55)', random, 40); wear(x, y, 26) })
  ;[x, y] = fill('plate', '#ece6d4', 0.5, 0.05)
  ;[x, y] = fill('lens', '#17181a', 0.3, 0.6)
  inside(x, y, () => {
    const cx = x + 128, cy = y + 128
    const disc = (r, style) => { c.fillStyle = style; c.beginPath(); c.arc(cx, cy, r, 0, 6.3); c.fill() }
    disc(126, '#8f9293'); disc(112, '#1b1c1e'); disc(100, '#2c2e31')
    const glass = c.createRadialGradient(cx - 24, cy - 30, 8, cx, cy, 92); glass.addColorStop(0, '#fff3cf'); glass.addColorStop(0.35, '#ffc84a'); glass.addColorStop(0.72, '#c46a12'); glass.addColorStop(1, '#3b1d08'); disc(90, glass)
    disc(38, '#1a0d06'); c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.ellipse(cx - 34, cy - 40, 24, 15, -0.7, 0, 6.3); c.fill(); c.beginPath(); c.arc(cx + 30, cy + 34, 8, 0, 6.3); c.fill()
    o.fillStyle = 'rgb(255,30,60)'; o.beginPath(); o.arc(cx, cy, 92, 0, 6.3); o.fill()
    for (let i = 0; i < 8; i++) bolt(cx + Math.cos(i * 0.785) * 107, cy + Math.sin(i * 0.785) * 107, 5)
  })
  ;[x, y] = fill('grill', '#3a3c3e', 0.6, 0.6)
  inside(x, y, () => { for (let i = 0; i < 9; i++) { c.fillStyle = '#0e0f10'; c.fillRect(x + 22, y + 20 + i * 25, 212, 13); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x + 22, y + 33 + i * 25, 212, 2); h.fillStyle = '#181818'; h.fillRect(x + 22, y + 20 + i * 25, 212, 13) } })
  ;[x, y] = fill('corrugated', '#e6e6e2', 0.62, 0.35)
  inside(x, y, () => { for (let i = 0; i < 16; i++) { const g = c.createLinearGradient(x + i * 16, 0, x + i * 16 + 16, 0); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(0.5, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); c.fillStyle = g; c.fillRect(x + i * 16, y, 16, CELL); const k = h.createLinearGradient(x + i * 16, 0, x + i * 16 + 16, 0); k.addColorStop(0, '#404040'); k.addColorStop(0.5, '#c0c0c0'); k.addColorStop(1, '#404040'); h.fillStyle = k; h.fillRect(x + i * 16, y, 16, CELL) } grime(x, y) })
  ;[x, y] = fill('crate', '#c79a62', 0.86, 0)
  inside(x, y, () => { speckle(c, x, y, CELL, CELL, 500, ['rgba(90,56,24,.14)', 'rgba(255,230,190,.16)'], 9, random); c.fillStyle = 'rgba(222,206,170,.9)'; c.fillRect(x + 104, y, 48, CELL); c.fillStyle = '#efe9da'; c.fillRect(x + 164, y + 150, 72, 60); c.fillStyle = '#26221e'; for (let i = 0; i < 12; i++) c.fillRect(x + 170 + i * 5, y + 184, 1 + random() * 3, 20); c.fillRect(x + 170, y + 158, 44, 6); c.fillRect(x + 170, y + 169, 30, 5); c.strokeStyle = 'rgba(70,42,16,.6)'; c.lineWidth = 6; c.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4) })
  ;[x, y] = fill('brick', '#5b4a42', 0.92, 0)
  inside(x, y, () => { for (let r = 0; r < 10; r++) for (let i = -1; i < 5; i++) { const bx = x + i * 56 + (r % 2) * 28 + 2, by = y + r * 25.6 + 2, t = random(); c.fillStyle = `rgb(${120 + t * 50},${88 + t * 40},${76 + t * 36})`; c.fillRect(bx, by, 52, 21.6); h.fillStyle = `rgb(${170 + t * 40},${170 + t * 40},${170 + t * 40})`; h.fillRect(bx, by, 52, 21.6) } speckle(c, x, y, CELL, CELL, 260, ['rgba(20,14,10,.25)', 'rgba(255,220,190,.08)'], 9, random) })
  ;[x, y] = fill('rivet', '#b9bbba', 0.5, 0.75)
  inside(x, y, () => { speckle(c, x, y, CELL, CELL, 130, ['rgba(80,50,28,.2)', 'rgba(255,255,255,.1)'], 18, random); seam(x + 128, y, x + 128, y + CELL); for (let i = 0; i < 8; i++) for (const bx of [18, 110, 146, 238]) bolt(x + bx, y + 16 + i * 32, 5) })
  ;[x, y] = fill('glow', '#ffffff', 1, 0)
  ;[x, y] = fill('cable', '#cfcfcf', 0.75, 0)
  inside(x, y, () => { c.strokeStyle = h.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = h.lineWidth = 5; for (let i = -16; i < 32; i++) for (const ctx of [c, h]) { ctx.beginPath(); ctx.moveTo(x + i * 16, y); ctx.lineTo(x + i * 16 + 90, y + CELL); ctx.stroke() } })
  ;[x, y] = fill('rust', '#8a5330', 0.95, 0.2)
  inside(x, y, () => { speckle(c, x, y, CELL, CELL, 900, ['rgba(60,28,12,.4)', 'rgba(196,110,52,.35)', 'rgba(110,104,98,.35)'], 16, random); speckle(h, x, y, CELL, CELL, 500, ['#606060', '#a8a8a8'], 10, random) })
  return { color, orm, height }
}

/** 높이 그림을 법선으로 바꾼다. */
function normalFrom(source, strength = 2.2) {
  const { width, height } = source, from = source.getContext('2d').getImageData(0, 0, width, height).data
  const out = canvasOf(width, height), ctx = out.getContext('2d'), image = ctx.createImageData(width, height), to = image.data
  const at = (x, y) => from[(Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4] / 255
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, l = 1 / Math.hypot(nx, ny, 1), i = (y * width + x) * 4
    to[i] = (nx * l * 0.5 + 0.5) * 255; to[i + 1] = (ny * l * 0.5 + 0.5) * 255; to[i + 2] = (l * 0.5 + 0.5) * 255; to[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return out
}

let baked = null
/** 로봇 도장과 번호판만 스킨마다 다르고 나머지는 한 번만 굽는다. */
export function createAtlas(skin, { normals = true } = {}) {
  baked ??= paintAtlas()
  if (normals) baked.normal ??= normalFrom(baked.height)
  const orm = canvasOf(baked.orm.width, baked.orm.height), o = orm.getContext('2d')
  o.drawImage(baked.orm, 0, 0)
  o.globalCompositeOperation = 'lighten'
  o.fillStyle = `rgb(0,0,${Math.round(skin.metal * 255)})`; o.fillRect(...corner('robot'), CELL, CELL); o.fillRect(...corner('panel'), CELL, CELL)
  o.globalCompositeOperation = 'multiply'
  o.fillStyle = `rgb(255,${Math.round(Math.min(1, skin.gloss / 0.42) * 255)},255)`; o.fillRect(...corner('robot'), CELL, CELL); o.fillRect(...corner('panel'), CELL, CELL)
  const color = canvasOf(baked.color.width, baked.color.height), c = color.getContext('2d'), [x, y] = corner('plate')
  c.drawImage(baked.color, 0, 0)
  // 등판 스티커: 번호와 경고 표지
  c.fillStyle = '#e9b41c'; c.fillRect(x, y, CELL, 62)
  c.fillStyle = '#1c1c1d'; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(x + i * 32 - 20, y + 62); c.lineTo(x + i * 32 - 4, y + 62); c.lineTo(x + i * 32 + 20, y + 40); c.lineTo(x + i * 32 + 4, y + 40); c.fill() }
  c.font = '800 172px "Big Shoulders Display", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('07', x + 128, y + 160, 220)
  c.font = '800 30px "Big Shoulders Display", Impact, sans-serif'; c.fillText('IAN ROBOTICS', x + 128, y + 22, 236)
  return {
    map: textureOf(color), orm: textureOf(orm, { srgb: false }), normal: normals ? textureOf(baked.normal, { srgb: false }) : null,
    dispose() { this.map.dispose(); this.orm.dispose(); this.normal?.dispose() },
  }
}

/** 로봇 장화가 끌린 자국 */
function scuffs(ctx, random) {
  for (let i = 0; i < 70; i++) { ctx.fillStyle = random() < 0.6 ? 'rgba(12,12,14,.22)' : 'rgba(210,200,180,.07)'; ctx.beginPath(); ctx.ellipse(40 + random() * 432, random() * 512, 2 + random() * 5, 12 + random() * 46, (random() - 0.5) * 0.3, 0, 6.3); ctx.fill() }
}
/** 한 칸이 4m인 고무 벨트. 이음쇠와 가운데 화살표가 흐르는 방향을 알려 준다. */
export function beltTexture() {
  const canvas = canvasOf(512, 512), ctx = canvas.getContext('2d'), random = seeded(7)
  ctx.fillStyle = '#35363a'; ctx.fillRect(0, 0, 512, 512)
  speckle(ctx, 0, 0, 512, 512, 5200, ['rgba(255,255,255,.05)', 'rgba(0,0,0,.14)', 'rgba(150,130,100,.07)'], 2.6, random)
  for (let i = 0; i < 32; i++) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, i * 16, 512, 3); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(0, i * 16 + 3, 512, 2) }
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, 512, 12)
  ctx.fillStyle = '#8b8d8d'; for (let i = 0; i < 24; i++) ctx.fillRect(i * 21.5 + 3, 2, 14, 8)
  ctx.fillStyle = 'rgba(233,180,28,.55)'; ctx.fillRect(253, 60, 6, 392)
  for (const x of [0, 484]) { ctx.fillStyle = '#c99b1e'; ctx.fillRect(x, 0, 28, 512); ctx.fillStyle = '#1c1c1d'; for (let i = -1; i < 9; i++) { ctx.beginPath(); ctx.moveTo(x, i * 64 + 40); ctx.lineTo(x + 28, i * 64); ctx.lineTo(x + 28, i * 64 + 32); ctx.lineTo(x, i * 64 + 72); ctx.fill() } }
  scuffs(ctx, random)
  return textureOf(canvas, { repeat: true, anisotropy: 8 })
}

/** 공장 바닥: 콘크리트 판, 이음매, 기름 자국. 공장마다 색과 얼룩이 다르다. */
export function floorTexture(look) {
  const canvas = canvasOf(512, 512), ctx = canvas.getContext('2d'), random = seeded(19)
  ctx.fillStyle = look.floor; ctx.fillRect(0, 0, 512, 512)
  speckle(ctx, 0, 0, 512, 512, 3000, ['rgba(255,255,255,.04)', 'rgba(0,0,0,.06)'], 11, random)
  for (let i = 0; i < 22; i++) { const x = random() * 512, y = random() * 512, r = 14 + random() * 54, g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, look.stain); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2) }
  for (const splat of look.splats ?? []) for (let i = 0; i < 5; i++) {
    const x = 30 + random() * 450, y = 30 + random() * 450, r = 7 + random() * 22
    ctx.fillStyle = splat; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill()
    for (let j = 0; j < 9; j++) { const a = random() * 6.3, d = r * (1 + random() * 1.1); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.22 * random() + 1, 0, 6.3); ctx.fill() }
    ctx.globalAlpha = 1
  }
  ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 4; ctx.strokeRect(0, 0, 512, 512)
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2; ctx.strokeRect(4, 4, 504, 504)
  return textureOf(canvas, { repeat: true, anisotropy: 8 })
}

/** 안개 너머 배경. 발사대만 별과 달이 뜬 하늘이고, 나머지는 천장 어둠으로 흐려진다. */
export function backdropTexture(look) {
  const canvas = canvasOf(256, 512), ctx = canvas.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, 512), random = seeded(5)
  g.addColorStop(0, look.high); g.addColorStop(0.46, look.fog); g.addColorStop(1, look.fog)
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512)
  if (look.stars) for (let i = 0; i < 120; i++) { ctx.globalAlpha = 0.25 + random() * 0.7; ctx.fillStyle = random() < 0.2 ? '#ffe2a8' : '#dfe8ff'; const r = random() < 0.12 ? 1.5 : 0.8; ctx.fillRect(random() * 256, random() ** 1.4 * 250, r, r) }
  return textureOf(canvas)
}

/** 부드러운 원: 바닥 그림자, 조명 웅덩이, 불빛에 함께 쓴다. */
export function softDisc(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', power = 0.45) {
  const canvas = canvasOf(128, 128), ctx = canvas.getContext('2d'), g = ctx.createRadialGradient(64, 64, 2, 64, 64, 63)
  g.addColorStop(0, inner); g.addColorStop(power, inner.replace(/[\d.]+\)$/, (a) => `${parseFloat(a) * 0.45})`)); g.addColorStop(1, outer)
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128)
  return textureOf(canvas)
}

const BOARD = { w: 340, h: 148 }
/** 기계 위 뒤집히는 숫자판을 한 장에 모은다. items: { text, tone, small } → { texture, uv(i) } */
export function boardSheet(items) {
  const columns = 5, rows = Math.max(1, Math.ceil(items.length / columns)), canvas = canvasOf(columns * BOARD.w, rows * BOARD.h), ctx = canvas.getContext('2d')
  const tones = { gain: '#7dd36f', loss: '#ff5a3c', quiz: '#ffc53a', pack: '#ffffff', scrap: '#ff5a3c' }
  items.forEach((item, i) => {
    const x = (i % columns) * BOARD.w, y = Math.floor(i / columns) * BOARD.h, w = BOARD.w, h = BOARD.h
    ctx.fillStyle = '#2b2c2e'; ctx.fillRect(x, y, w, h)
    ctx.fillStyle = '#0f1011'; ctx.fillRect(x + 8, y + 8, w - 16, h - 16)
    const top = ctx.createLinearGradient(0, y + 8, 0, y + h - 8)
    top.addColorStop(0, '#2c2d30'); top.addColorStop(0.49, '#1c1d1f'); top.addColorStop(0.5, '#333538'); top.addColorStop(1, '#202123')
    ctx.fillStyle = top; ctx.fillRect(x + 14, y + 13, w - 28, h - 26)
    ctx.fillStyle = tones[item.tone]; ctx.fillRect(x + 14, y + h - 20, w - 28, 7)
    ctx.fillStyle = '#f7f0dc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = item.small ? '700 62px "IBM Plex Sans KR", sans-serif' : '800 118px "Big Shoulders Display", Impact, sans-serif'
    ctx.fillText(item.text, x + w / 2, y + h / 2 + (item.small ? 0 : 3), w - 40)
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x + 14, y + h / 2 - 2, w - 28, 3)
    ctx.fillStyle = '#8b8d8d'; for (const bx of [10, w - 16]) ctx.fillRect(x + bx, y + h / 2 - 9, 6, 18)
  })
  const texture = textureOf(canvas)
  return { texture, uv: (i) => { const u = (i % columns) / columns, v = 1 - (Math.floor(i / columns) + 1) / rows; return [u, v, 1 / columns, 1 / rows] } }
}
