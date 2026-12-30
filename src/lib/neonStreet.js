/** 비 오는 골목의 그림: 하늘과 먼 건물, 가게 건물, 셔터 안의 사람들, 젖은 길. 직선과 금속만 쓴다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { alpha, bakeBlank, bakeLetter, bakePicture, bakeTubes, mix, stamp } from './neonArt.js'
import { localize } from './locale.js'
import { NEON } from './neonTubes.js'
import { SHOPS } from './neonWords.js'

const WALLS = [['#2a2550', '#191534'], ['#20304f', '#121c33'], ['#3a2148', '#21122d'], ['#1f3a4b', '#11212f'], ['#3b2740', '#23152a'], ['#2b2c56', '#181a37']]
const TRIMS = { pink: 'yellow', orange: 'cyan', yellow: 'pink', cyan: 'red', violet: 'green', blue: 'yellow', green: 'orange', red: 'blue', white: 'violet' }
const COATS = ['#0d0a1c', '#140d22', '#0b1120']
const TOPS = [0, 0.055, 0.02, 0.075, 0.035, 0.06]
const box = (ctx, x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h) }

/** 가게 한 칸 안의 자리. 거리 지도와 확대 화면이 같은 비율을 쓴다. */
export function shopFrame(index, W, H) {
  const count = SHOPS[index].word.length
  const picture = Math.min(W * 0.72, H * 0.37)
  const sign = { x: W * 0.05, y: H * 0.475, w: W * 0.9, h: H * 0.19 }
  const slot = Math.min((sign.w - W * 0.05) / count, sign.h * 0.98)
  const left = sign.x + (sign.w - slot * count) / 2
  const letter = { w: slot * 0.66, h: sign.h * 0.68 }
  return {
    count, sign, letter,
    picture: { size: picture, x: (W - picture) / 2, y: H * 0.075 + (H * 0.37 - picture) / 2 },
    slots: Array.from({ length: count }, (_, i) => ({ x: left + slot * i + slot * 0.17, y: sign.y + sign.h * 0.16 })),
    front: { x: W * 0.07, y: H * 0.735, w: W * 0.86, h: H * 0.245 },
  }
}

function wallPattern(ctx, W, H, top, kind) {
  ctx.strokeStyle = '#00000038'; ctx.lineWidth = 1
  const row = H * [0.026, 0.05, 0.11, 0.022][kind], col = W * [0.09, 0.1, 0.25, 0][kind]
  ctx.beginPath()
  for (let y = top, i = 0; y < H; y += row, i++) {
    ctx.moveTo(0, y); ctx.lineTo(W, y)
    if (col) for (let x = kind === 0 && i % 2 ? col / 2 : 0; x < W; x += col) { ctx.moveTo(x, y); ctx.lineTo(x, Math.min(H, y + row)) }
  }
  ctx.stroke()
}

/** 꺼진 건물 한 채. 간판 자리에는 빈 강철판만 있다. */
export function bakeBuilding(index, W, H, dpr) {
  const canvas = canvasOf(W * dpr, H * dpr), ctx = canvas.getContext('2d'), random = seeded(index * 77 + 5)
  ctx.scale(dpr, dpr)
  const [light, dark] = WALLS[index % WALLS.length], top = TOPS[index % TOPS.length] * H * 0.8, frame = shopFrame(index, W, H), u = H / 100
  const wall = ctx.createLinearGradient(0, top, 0, H)
  wall.addColorStop(0, dark); wall.addColorStop(0.55, light); wall.addColorStop(1, dark)
  box(ctx, 0, top, W, H - top, wall)
  wallPattern(ctx, W, H, top, index % 4)
  box(ctx, 0, top, W, u * 1.6, '#0a0818'); box(ctx, 0, top + u * 1.6, W, u * 0.4, '#5a5a86')
  // 건물 사이의 틈과 세로 배관
  box(ctx, 0, top, u * 0.9, H, '#08060f'); box(ctx, W - u * 0.9, top, u * 0.9, H, '#08060f')
  const pipe = index % 2 ? u * 2.4 : W - u * 4
  box(ctx, pipe, top + u * 2, u * 1.6, H, '#0d0c1c'); box(ctx, pipe, top + u * 2, u * 0.4, H, '#6a6d92')
  for (let y = top + u * 12; y < H * 0.7; y += u * 17) box(ctx, pipe - u * 0.5, y, u * 2.6, u * 1.1, '#3a3c5a')
  // 에어컨 실외기
  const acX = index % 2 ? W - u * 13 : u * 3, acY = top + u * (5 + random() * 2)
  if (W > H * 0.72) { box(ctx, acX, acY, u * 10, u * 7, '#4b4e70'); box(ctx, acX + u, acY + u, u * 5, u * 5, '#1b1b32'); for (let i = 0; i < 4; i++) box(ctx, acX + u * 7, acY + u * (1 + i * 1.4), u * 2.2, u * 0.5, '#23243d') }
  // 그림 네온이 걸리는 철제 격자
  const { picture: p, sign, front } = frame, m = p.size * 0.07
  ctx.strokeStyle = '#0a0916'; ctx.lineWidth = u * 0.9
  ctx.strokeRect(p.x - m, p.y - m, p.size + m * 2, p.size + m * 2)
  ctx.fillStyle = '#0c0a1ac0'; ctx.fillRect(p.x - m, p.y - m, p.size + m * 2, p.size + m * 2)
  ctx.strokeStyle = '#30335280'; ctx.lineWidth = Math.max(1, u * 0.35); ctx.beginPath()
  for (let i = 1; i < 6; i++) { const v = p.y - m + (p.size + m * 2) * i / 6; ctx.moveTo(p.x - m, v); ctx.lineTo(p.x + p.size + m, v) }
  ctx.stroke()
  // 글자 간판: 옆면이 보이는 강철 상자
  box(ctx, sign.x + u * 0.8, sign.y + u * 1.4, sign.w, sign.h, '#05040cb0')
  box(ctx, sign.x, sign.y, sign.w, sign.h, '#4a4d72')
  box(ctx, sign.x + u * 0.7, sign.y + u * 0.7, sign.w - u * 1.4, sign.h - u * 1.4, '#100e22')
  const hatch = ctx.createLinearGradient(0, sign.y, 0, sign.y + sign.h); hatch.addColorStop(0, '#ffffff10'); hatch.addColorStop(0.5, '#ffffff00')
  box(ctx, sign.x + u * 0.7, sign.y + u * 0.7, sign.w - u * 1.4, sign.h - u * 1.4, hatch)
  // 차양: 곧은 줄무늬 철판
  const tone = NEON[SHOPS[index].color], stripes = Math.max(6, Math.round(front.w / (u * 5)))
  for (let i = 0; i < stripes; i++) box(ctx, front.x - u * 1.5 + (front.w + u * 3) * i / stripes, front.y - u * 5, (front.w + u * 3) / stripes + 0.5, u * 5, i % 2 ? mix(tone, '#0e0a1e', 0.66) : '#3d3a57')
  box(ctx, front.x - u * 1.5, front.y - u * 0.5, front.w + u * 3, u * 0.8, '#07060f')
  // 셔터 틀과 인도 턱
  box(ctx, front.x, front.y, front.w, front.h, '#0a0817')
  box(ctx, 0, H * 0.98, W, H * 0.02, '#3b3c58')
  return { canvas, w: W, h: H, frame, pad: 0 }
}

/** 가게 안: 따뜻한 불빛, 선반, 유리 살, 반기는 사람들. */
export function bakeInterior(index, frame, dpr) {
  const { w, h } = frame.front, canvas = canvasOf(w * dpr, h * dpr), ctx = canvas.getContext('2d'), random = seeded(index * 31 + 9)
  ctx.scale(dpr, dpr)
  const tone = NEON[SHOPS[index].color], glow = ctx.createLinearGradient(0, 0, 0, h)
  glow.addColorStop(0, '#fff3cf'); glow.addColorStop(0.45, mix('#ffc266', tone, 0.18)); glow.addColorStop(1, mix('#b8562c', tone, 0.3))
  box(ctx, 0, 0, w, h, glow)
  ctx.fillStyle = '#7a3a2a55'
  for (let row = 0; row < 2; row++) {
    const y = h * (0.3 + row * 0.24)
    ctx.fillRect(w * 0.04, y, w * 0.6, h * 0.025)
    for (let x = w * 0.06; x < w * 0.6; x += h * 0.13) { const tall = h * (0.06 + random() * 0.1); ctx.fillRect(x, y - tall, h * 0.08, tall) }
  }
  for (let x = w * 0.1; x < w; x += w * 0.2) { box(ctx, x - h * 0.006, 0, h * 0.012, h * 0.09, '#4a2418'); box(ctx, x - h * 0.05, h * 0.09, h * 0.1, h * 0.03, '#4a2418') }
  return { canvas, w, h, pad: 0 }
}

/** 사람 실루엣. 네온 표지판의 사람처럼 단순한 덩어리로 그리고 한 팔을 든다. */
export function drawPerson(ctx, x, ground, tall, tone, wave, coat) {
  const w = tall * 0.3, neck = ground - tall * 0.74
  ctx.fillStyle = COATS[coat % 3]
  ctx.beginPath(); ctx.arc(x, ground - tall * 0.86, tall * 0.125, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.roundRect(x - w / 2, neck, w, tall * 0.44, [w * 0.4, w * 0.4, w * 0.1, w * 0.1]); ctx.fill()
  ctx.fillRect(x - w * 0.36, ground - tall * 0.34, w * 0.3, tall * 0.34); ctx.fillRect(x + w * 0.06, ground - tall * 0.34, w * 0.3, tall * 0.34)
  ctx.strokeStyle = COATS[coat % 3]; ctx.lineWidth = w * 0.26; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath(); ctx.moveTo(x + w * 0.36, neck + w * 0.22); ctx.lineTo(x + w * 0.95, neck + w * 0.2); ctx.lineTo(x + w * (1.25 + wave * 0.22), neck - w * 0.6)
  ctx.moveTo(x - w * 0.36, neck + w * 0.22); ctx.lineTo(x - w * 0.56, neck + w * 1.15); ctx.stroke()
  ctx.strokeStyle = tone; ctx.lineWidth = Math.max(1, tall * 0.014)
  ctx.beginPath(); ctx.arc(x, ground - tall * 0.86, tall * 0.125, -2.6, -0.5); ctx.stroke()
}
export function drawPeople(ctx, index, front, open, wave) {
  const tone = NEON[SHOPS[index].color], count = front.w > front.h * 2.4 ? 3 : 2, ground = front.y + front.h
  for (let i = 0; i < count; i++) drawPerson(ctx, front.x + front.w * (count === 3 ? [0.24, 0.58, 0.8] : [0.32, 0.7])[i], ground, front.h * [0.84, 0.6, 0.8][(i + index) % 3] * open, tone, (i + index) % 2 ? wave : -wave, i + index)
}
/** 골진 철제 셔터. open 0(닫힘)~1(열림) */
export function drawShutter(ctx, front, open, notice = true) {
  const h = front.h * (1 - open)
  if (h > 0) {
    const pitch = front.h / 11, bottom = front.y + h
    ctx.fillStyle = '#33365a'; ctx.fillRect(front.x, front.y, front.w, h)
    for (let y = bottom - pitch; y > front.y - pitch; y -= pitch) { const from = Math.max(front.y, y); ctx.fillStyle = '#1a1b33'; ctx.fillRect(front.x, Math.max(front.y, y + pitch * 0.62), front.w, Math.max(0, pitch * 0.38)); ctx.fillStyle = '#565a85'; ctx.fillRect(front.x, from, front.w, Math.max(1, pitch * 0.12)) }
    ctx.fillStyle = '#0b0a18'; ctx.fillRect(front.x, bottom - pitch * 0.5, front.w, pitch * 0.5)
    // 셔터에 자석으로 붙인 수리 안내판. 셔터와 함께 말려 올라간다.
    const w = Math.min(front.w * 0.62, front.h * 1.15), tall = w * 0.34, y = bottom - front.h * 0.3 - tall
    if (notice && y > front.y) {
      const x = front.x + (front.w - w) / 2
      ctx.fillStyle = '#07060f'; ctx.fillRect(x + 2, y + 3, w, tall)
      ctx.fillStyle = '#ffb020'; ctx.fillRect(x, y, w, tall)
      ctx.fillStyle = '#17152a'; for (let i = 0; i < 9; i++) if (i % 2 === 0) { ctx.fillRect(x + w * i / 9, y, w / 9, tall * 0.1); ctx.fillRect(x + w * i / 9, y + tall * 0.9, w / 9, tall * 0.1) }
      ctx.font = `${Math.round(tall * 0.56)}px Gugi, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(localize('수리 중', 'FIXING'), x + w / 2, y + tall * 0.54)
    }
  }
  if (open > 0.05) { ctx.fillStyle = '#1b1430'; for (const at of [0, 0.44, 0.985]) ctx.fillRect(front.x + front.w * at, front.y, front.w * 0.015, front.h) }
}

/** 벽에 번지는 네온 빛. 더하기 합성으로 얹는다. */
export function bakeGlow(color, w, h, strength = 0.5) {
  const canvas = canvasOf(128, 128), ctx = canvas.getContext('2d'), g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
  g.addColorStop(0, alpha(color, strength)); g.addColorStop(0.4, alpha(color, strength * 0.4)); g.addColorStop(1, alpha(color, 0))
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128)
  return { canvas, w, h }
}

export function bakeShopParts(index, W, H, dpr, calm) {
  const building = bakeBuilding(index, W, H, dpr), { frame } = building, info = SHOPS[index], { sign, letter } = frame, tone = NEON[info.color]
  const m = Math.min(sign.h, sign.w) * 0.055, trim = { w: sign.w - m * 2, h: sign.h - m * 2, tube: Math.max(1.6, H * 0.007), dpr, calm }
  const border = [[TRIMS[info.color], 'M3 0 H97 Q100 0 100 6 V94 Q100 100 97 100 H3 Q0 100 0 94 V6 Q0 0 3 0 Z']]
  const lazy = (make) => { let made; return () => (made ??= make()) }
  const parts = {
    building, frame, tone, trimAt: { x: sign.x + m, y: sign.y + m },
    picture: { off: lazy(() => bakePicture(info.word, frame.picture.size, { dpr, lit: false })), on: lazy(() => bakePicture(info.word, frame.picture.size, { dpr, lit: true, calm })) },
    letters: [...info.word].map((ch) => ({ off: lazy(() => bakeLetter(ch, info.color, letter.w, letter.h, { dpr, lit: false })), on: lazy(() => bakeLetter(ch, info.color, letter.w, letter.h, { dpr, lit: true, calm })) })),
    blank: lazy(() => bakeBlank(letter.w, letter.h, { dpr })),
    trim: { on: lazy(() => bakeTubes(border, [100, 100], { ...trim, lit: true })) },
    interior: lazy(() => bakeInterior(index, frame, dpr)),
    glow: bakeGlow(tone, W * 1.7, H * 1.15, 0.5),
  }
  // 연출 중에 멈칫하지 않도록 무대가 한 프레임에 하나씩 미리 굽는다.
  parts.warm = [parts.interior, parts.trim.on, ...parts.letters.flatMap((letter) => [letter.on, letter.off])]
  return parts
}

/** 지도에 놓을 가게 한 채를 켜진 모습이나 꺼진 모습으로 한 장에 굽는다. */
export function bakeTile(index, W, H, dpr, lit, notice) {
  const parts = bakeShopParts(index, W, H, dpr, false), pad = Math.round(W * 0.16)
  const canvas = canvasOf((W + pad * 2) * dpr, (H + pad) * dpr), ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr); ctx.translate(pad, pad)
  drawShop(ctx, index, parts, { picture: lit ? 1 : 0, letters: parts.letters.map(() => (lit ? 1 : 0)), reveal: false, all: lit ? 1 : 0, open: lit ? 1 : 0, wave: 0.5, notice })
  return { canvas, pad, w: W + pad * 2, h: H + pad }
}

/** 가게 한 채. levels는 0(꺼짐)~1(켜짐) 밝기다. */
export function drawShop(ctx, index, parts, { picture, letters, reveal, all, open, wave, notice }) {
  const { building, frame, glow } = parts, { w: W, h: H } = building, { front } = frame
  ctx.drawImage(building.canvas, 0, 0, W, H)
  if (open > 0) {
    const inside = parts.interior()
    ctx.drawImage(inside.canvas, front.x, front.y, front.w, front.h)
    ctx.save(); ctx.beginPath(); ctx.rect(front.x, front.y - front.h * 0.1, front.w, front.h * 1.1); ctx.clip(); drawPeople(ctx, index, front, 1, wave); ctx.restore()
  }
  drawShutter(ctx, front, open, notice)
  const level = Math.max(all, picture * 0.5, letters.filter(Boolean).length / letters.length * 0.55)
  ctx.save(); ctx.beginPath(); ctx.rect(0, building.h * TOPS[index % TOPS.length] * 0.8, W, H); ctx.clip()
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = level
  ctx.drawImage(glow.canvas, (W - glow.w) / 2, H * 0.36 - glow.h / 2, glow.w, glow.h)
  ctx.restore()
  const put = (tube, x, y, on) => { if (on < 1) stamp(ctx, tube.off(), x, y); if (on > 0) { ctx.globalAlpha = on; stamp(ctx, tube.on(), x, y); ctx.globalAlpha = 1 } }
  put(parts.picture, frame.picture.x, frame.picture.y, picture)
  frame.slots.forEach((slot, i) => { if (letters[i] > 0 || reveal) put(parts.letters[i], slot.x, slot.y, letters[i]); else stamp(ctx, parts.blank(), slot.x, slot.y) })
  if (all > 0) { ctx.globalAlpha = all; stamp(ctx, parts.trim.on(), parts.trimAt.x, parts.trimAt.y); ctx.globalAlpha = 1 }
}

/** 하늘과 먼 도시. warmth 0~1은 고친 가게의 비율로, 거리가 밝아질수록 안개가 색을 띤다. */
export function bakeSky(width, height, warmth, dpr) {
  const canvas = canvasOf(width * dpr, height * dpr), ctx = canvas.getContext('2d'), random = seeded(404)
  ctx.scale(dpr, dpr)
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, mix('#0a0820', '#241056', warmth)); sky.addColorStop(0.55, mix('#15123a', '#5a1c80', warmth)); sky.addColorStop(1, mix('#241b4c', '#d0407e', warmth))
  box(ctx, 0, 0, width, height, sky)
  for (let layer = 0; layer < 2; layer++) for (let x = -20; x < width;) {
    const w = 34 + random() * 60, h = height * ((layer ? 0.38 : 0.55) + random() * 0.26)
    box(ctx, x, height - h, w, h, mix(layer ? '#0f0c26' : '#1a1640', '#8a2a78', warmth * (layer ? 0.18 : 0.34)))
    for (let wy = height - h + 8; wy < height - 10; wy += 11) for (let wx = x + 6; wx < x + w - 6; wx += 9) if (random() < (layer ? 0.1 : 0.07) + warmth * 0.12) box(ctx, wx, wy, 3.5, 4.5, random() < 0.75 ? '#ffd27a66' : '#7fd8ff55')
    x += w + (layer ? 6 : 0)
  }
  return { canvas, w: width, h: height }
}

/** 젖은 아스팔트의 결: 비친 빛 위에 얹는 어두운 알갱이와 차선. */
export function bakeRoad(width, height, dpr) {
  const canvas = canvasOf(width * dpr, height * dpr), ctx = canvas.getContext('2d'), random = seeded(818)
  ctx.scale(dpr, dpr)
  const shade = ctx.createLinearGradient(0, 0, 0, height)
  shade.addColorStop(0, '#07061400'); shade.addColorStop(1, '#0706149c')
  box(ctx, 0, 0, width, height, shade)
  for (let i = 0; i < width * height / 34; i++) { const y = random() * height, s = 0.6 + y / height * 1.5; box(ctx, random() * width, y, s * 1.8, s * 0.7, random() < 0.72 ? '#05040e70' : '#c8d4ff14') }
  for (let x = 14; x < width; x += 92) box(ctx, x, height * 0.52, 46, Math.max(2, height * 0.035), '#cfd2e626')
  return { canvas, w: width, h: height }
}
