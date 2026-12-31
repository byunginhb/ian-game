/** 움직이는 소품: 무기, 등지기, 등불. 매 프레임 그린다. */
import { FIGURES } from './noirFigures.js'

const INK = '#0a0a0c', LIGHT = '#f6f3ea', TAU = Math.PI * 2, RED = '#d3141c'

function gear(ctx, x, y, r, turn) {
  ctx.beginPath()
  for (let i = 0; i < 16; i++) { const a = turn + i / 16 * TAU, d = i % 4 < 2 ? r : r * 0.78; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) }
  ctx.moveTo(x + r * 0.36, y); ctx.arc(x, y, r * 0.36, 0, TAU, true); ctx.fill('evenodd')
}

/** 힘을 올리면 몸집이 커지고, 속도를 올리면 톱니바퀴가 는다. */
export function drawWeapon(ctx, slot, x, y, side, time) {
  const { kind, power, speed, kick } = slot, size = 1.06 + power * 0.085
  ctx.save(); ctx.translate(x, y + 8); ctx.fillStyle = ctx.strokeStyle = INK
  for (let i = 0; i < speed; i++) gear(ctx, side * (-19 + i * 8.5), -2 + (i % 2) * 3, 6.4 - (i % 2) * 1.4, time * (2 + speed * 0.7) * (i % 2 ? -1 : 1))
  ctx.beginPath(); ctx.moveTo(-11 * size, 0); ctx.lineTo(-4, -17); ctx.lineTo(4, -17); ctx.lineTo(11 * size, 0); ctx.fill()
  const flip = Math.cos(slot.look) < 0 ? -1 : 1
  if (kind === 'magic') {
    // 번개를 모으는 탑: 고리가 힘만큼 쌓인다
    const tall = 26 * size
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -12 - tall); ctx.stroke()
    ctx.lineWidth = 2.6; ctx.beginPath()
    for (let i = 0; i <= power; i++) { const ry = -17 - i * (tall - 6) / 5, r = 10 - i * 0.9; ctx.moveTo(r, ry); ctx.ellipse(0, ry, r, 3, 0, 0, TAU) }
    ctx.stroke()
    ctx.beginPath(); ctx.arc(0, -15 - tall, 6 + power * 0.5, 0, TAU); ctx.fill()
    ctx.fillStyle = LIGHT; ctx.globalAlpha = 0.55 + kick * 0.45; ctx.beginPath(); ctx.arc(-1.4, -16.4 - tall, 2 + kick * 3 + Math.sin(time * 9) * 0.5, 0, TAU); ctx.fill()
    ctx.restore(); return
  }
  ctx.translate(0, -20); ctx.scale(flip, 1); ctx.rotate(flip > 0 ? slot.look : Math.PI - slot.look); ctx.scale(size, size)
  if (kind === 'arrow') {
    const bows = power >= 4 ? 3 : power >= 2 ? 2 : 1, pull = 1 - kick
    ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-15, 1); ctx.lineTo(17, 0); ctx.stroke()
    for (let i = 0; i < bows; i++) {
      const at = 14 - i * 8, r = 17 - i * 2.4
      ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(at - 7, -r); ctx.quadraticCurveTo(at + 7, -r * 0.4, at + 3, 0); ctx.quadraticCurveTo(at + 7, r * 0.4, at - 7, r); ctx.stroke()
      ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(at - 7, -r); ctx.lineTo(at - 7 - pull * 10, 0); ctx.lineTo(at - 7, r); ctx.stroke()
    }
    if (pull > 0.4) { ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(26, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(24, -3.4); ctx.lineTo(24, 3.4); ctx.fill() }
  } else if (kind === 'cannon') {
    ctx.translate(-kick * 8, 0)
    ctx.beginPath(); ctx.moveTo(-15, -7); ctx.quadraticCurveTo(-23, 0, -15, 8); ctx.lineTo(20, 5.6); ctx.lineTo(20, 8); ctx.lineTo(26, 8); ctx.lineTo(26, -8); ctx.lineTo(20, -8); ctx.lineTo(20, -5.6); ctx.fill()
    if (power >= 3) { ctx.beginPath(); ctx.rect(-6, -14, 27, 7); ctx.fill() }
    ctx.fillStyle = '#77756f'; for (let i = 0; i <= Math.min(3, power); i++) ctx.fillRect(-9 + i * 7, -6.6, 1.5, 13)
    ctx.beginPath(); ctx.fillStyle = INK; ctx.arc(-4, 9, 8, 0, TAU); ctx.fill()
  } else {
    // 눈을 뿜는 나팔
    ctx.beginPath(); ctx.arc(-8, 0, 9, 0, TAU); ctx.moveTo(-4, -4); ctx.quadraticCurveTo(12, -4, 23, -12); ctx.lineTo(23, 12); ctx.quadraticCurveTo(12, 4, -4, 4); ctx.fill()
    ctx.strokeStyle = LIGHT; ctx.lineWidth = 1.3; ctx.beginPath()
    const arms = 3 + Math.min(3, power)
    for (let i = 0; i < arms; i++) { const a = time * 0.8 + i / arms * TAU; ctx.moveTo(-8, 0); ctx.lineTo(-8 + Math.cos(a) * 6.4, Math.sin(a) * 6.4) }
    ctx.stroke()
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath()
    for (let i = 0; i < 3 + power; i++) { const h = 5 + ((i * 5) % 7); ctx.moveTo(-14 + i * 6, 5); ctx.lineTo(-14 + i * 6, 5 + h) }
    ctx.stroke()
  }
  ctx.restore()
}

/** 등을 돌리는 등지기. 목도리만 색이 있다. 등불의 반대편에 서서 손잡이를 민다. */
export function drawKeeper(ctx, aim, time, { alarmed, calm, level }) {
  const side = Math.sin(aim) >= 0 ? -1 : 1, x = side * 25, y = -297, bounce = alarmed ? Math.abs(Math.sin(time * 11)) * 3 : Math.sin(time * 2.2) * 0.7
  ctx.save()
  // 등불 몸통
  ctx.translate(0, -335); ctx.fillStyle = ctx.strokeStyle = INK
  ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-15, 38); ctx.lineTo(-15, 6); ctx.moveTo(15, 38); ctx.lineTo(15, 6); ctx.stroke()
  ctx.save(); ctx.rotate(aim - Math.PI / 2)
  const r = 13 + level * 1.5
  ctx.beginPath(); ctx.moveTo(-17, -r * 0.7); ctx.quadraticCurveTo(-25, 0, -17, r * 0.7); ctx.lineTo(9, r); ctx.lineTo(15, r + 3); ctx.lineTo(15, -r - 3); ctx.lineTo(9, -r); ctx.fill()
  for (let i = 0; i < level; i++) ctx.fillRect(-15 + i * 5, -r - 3, 2.4, r * 2 + 6)
  ctx.fillStyle = LIGHT; ctx.beginPath(); ctx.ellipse(15, 0, 4, r + 1, 0, 0, TAU); ctx.fill()
  ctx.restore(); ctx.restore()

  ctx.save(); ctx.translate(x, y - bounce); ctx.scale(-side, 1); ctx.fillStyle = ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  // 목도리: 바람 부는 쪽으로 길게
  const sway = calm ? 0 : time * 5
  ctx.strokeStyle = RED
  for (const [k, w, len] of [[0, 6.4, 1], [1, 4.6, 0.74]]) {
    ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-3, -25)
    for (let i = 1; i <= 8; i++) ctx.lineTo(-3 - i * 6.6 * len, -25 + k * 3 + Math.sin(sway - i * 0.75 + k) * i * 1.15 + i * (k ? 1.7 : 0.4))
    ctx.stroke()
  }
  ctx.strokeStyle = INK
  ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(-6, 0); ctx.moveTo(3, -9); ctx.lineTo(5, 0); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-6, -24); ctx.quadraticCurveTo(-11, -10, -11, -5); ctx.lineTo(8, -6); ctx.quadraticCurveTo(7, -18, 5, -24); ctx.fill()
  ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(1, -21); ctx.lineTo(14, -29 + Math.sin(aim * 4) * 3); ctx.stroke()
  ctx.beginPath(); ctx.arc(0, -33, 8.4, 0, TAU); ctx.fill()
  // 삐죽한 모자
  ctx.beginPath(); ctx.moveTo(-10, -36); ctx.quadraticCurveTo(-7, -50, -15 + Math.sin(sway * 0.6) * 2, -55); ctx.quadraticCurveTo(4, -52, 10, -36); ctx.quadraticCurveTo(0, -40, -10, -36); ctx.fill()
  ctx.fillStyle = LIGHT; ctx.beginPath(); ctx.arc(4, -32.5, alarmed ? 2.6 : 1.9, 0, TAU); ctx.fill()
  ctx.strokeStyle = RED; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-6, -25.6); ctx.quadraticCurveTo(0, -23, 6, -25.6); ctx.stroke()
  ctx.restore()
}

const portraits = new Map()
/** 단추와 자막 카드에 붙이는 그림. 종이색 바탕 위에 놓는다. */
export function portrait(kind, power = 0, speed = 0) {
  const key = `${kind}${power}${speed}`
  if (!portraits.has(key)) {
    const figure = FIGURES[kind === 'dragon' ? 'dragonHead' : kind], canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')
    ctx.lineCap = ctx.lineJoin = 'round'
    if (figure) {
      const [draw, left, top, right, bottom] = figure, size = 240, scale = Math.min(size / (right - left), size / (bottom - top)) * 0.96
      canvas.width = canvas.height = size
      ctx.setTransform(scale, 0, 0, scale, size / 2 - (left + right) / 2 * scale, size / 2 - (top + bottom) / 2 * scale); draw(ctx, 0.12)
    } else {
      canvas.width = 168; canvas.height = 144; ctx.setTransform(2, 0, 0, 2, 84, 114); ctx.lineCap = ctx.lineJoin = 'round'
      drawWeapon(ctx, { kind, power, speed, kick: 0, look: kind === 'magic' ? 0 : -0.28 }, 0, 0, 1, 0)
    }
    portraits.set(key, canvas.toDataURL())
  }
  return portraits.get(key)
}
