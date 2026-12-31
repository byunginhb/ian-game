/** 케이크 위 장식과 비스킷 배, 숫자 명판. 모두 한 번 그려 붙여 쓰는 작은 그림이다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { GLAZES } from './dessertBake.js'

const TAU = Math.PI * 2
function ball(ctx, x, y, r, light, mid, dark) {
  const fill = ctx.createRadialGradient(x - r * 0.36, y - r * 0.42, r * 0.08, x, y, r)
  fill.addColorStop(0, light); fill.addColorStop(0.42, mid); fill.addColorStop(1, dark)
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill()
  ctx.fillStyle = '#ffffffc8'; ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.46, r * 0.24, r * 0.14, -0.7, 0, TAU); ctx.fill()
}
const shade = (ctx, x, y, rx, ry) => { ctx.fillStyle = '#2a0f0560'; ctx.beginPath(); ctx.ellipse(x + 1.2, y, rx, ry, 0, 0, TAU); ctx.fill() }

const TOPPINGS = {
  strawberry(ctx) {
    shade(ctx, 0, 7, 8, 3)
    const fill = ctx.createRadialGradient(-3, -4, 1, 0, 0, 11)
    fill.addColorStop(0, '#ff8d7c'); fill.addColorStop(0.45, '#e3242f'); fill.addColorStop(1, '#8c0b1b')
    ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(0, 8.5); ctx.bezierCurveTo(-9, 3, -9.5, -6, -4, -7); ctx.quadraticCurveTo(0, -8.5, 4, -7); ctx.bezierCurveTo(9.5, -6, 9, 3, 0, 8.5); ctx.fill()
    ctx.fillStyle = '#ffe28d'; for (const [x, y] of [[-4, -2], [0, -3], [4, -2], [-2.4, 1.4], [2.4, 1.4], [0, 5]]) { ctx.beginPath(); ctx.ellipse(x, y, 0.55, 0.95, 0, 0, TAU); ctx.fill() }
    ctx.fillStyle = '#4f9a35'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.moveTo(0, -7); ctx.quadraticCurveTo(Math.cos(a - 0.4) * 4, -7 + Math.sin(a - 0.4) * 2, Math.cos(a) * 6.4, -7 + Math.sin(a) * 2.7); ctx.quadraticCurveTo(Math.cos(a + 0.4) * 4, -7 + Math.sin(a + 0.4) * 2, 0, -7) } ctx.fill()
    ctx.fillStyle = '#ffffffb0'; ctx.beginPath(); ctx.ellipse(-4, -3.6, 1.1, 2.2, 0.5, 0, TAU); ctx.fill()
  },
  cherry(ctx) { shade(ctx, 0, 6, 7, 2.6); ball(ctx, 0, 0, 7, '#ff9d92', '#c3102a', '#560414'); ctx.strokeStyle = '#5b3a18'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, -5.4); ctx.quadraticCurveTo(1.5, -13, 7, -15); ctx.stroke() },
  berries(ctx) { shade(ctx, 0, 6, 10, 3); for (const [x, y, r] of [[-5, 1.5, 4.6], [5, 1.8, 4.4], [0, -2.6, 4.8]]) { ball(ctx, x, y, r, '#b3c2f0', '#41509e', '#161c4c'); ctx.fillStyle = '#12173c'; ctx.beginPath(); ctx.arc(x + 0.4, y - 0.2, r * 0.27, 0, TAU); ctx.fill() } },
  macaron(ctx, tint = ['#ffd3dc', '#ef8ea6', '#b04c69']) {
    shade(ctx, 0, 7, 9.5, 3); ctx.fillStyle = tint[2]; ctx.beginPath(); ctx.roundRect(-9, 1.5, 18, 6, 3); ctx.fill(); ctx.fillStyle = '#fff4e2'; ctx.fillRect(-8, 0, 16, 2.6)
    const fill = ctx.createLinearGradient(-7, -8, 6, 2); fill.addColorStop(0, tint[0]); fill.addColorStop(0.6, tint[1]); fill.addColorStop(1, tint[2]); ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(0, 0.3, 9, 8, 0, Math.PI, 0); ctx.quadraticCurveTo(8, 2, 0, 2); ctx.quadraticCurveTo(-8, 2, -9, 0.3); ctx.fill()
    ctx.fillStyle = '#ffffff9c'; ctx.beginPath(); ctx.ellipse(-3.4, -4.2, 2.7, 1.2, -0.5, 0, TAU); ctx.fill()
  },
  cream(ctx) {
    shade(ctx, 0, 6, 9, 3)
    for (const [y, r] of [[3, 9], [-1.5, 6.8], [-5.6, 4.4], [-8.8, 2.2]]) { const fill = ctx.createLinearGradient(-r, 0, r, 0); fill.addColorStop(0, '#fffdf6'); fill.addColorStop(0.55, '#f7e7cb'); fill.addColorStop(1, '#c9a67c'); ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(0, y, r, r * 0.42 + 1.4, -0.12, 0, TAU); ctx.fill() }
    ctx.strokeStyle = '#d8b88c'; ctx.lineWidth = 0.7; for (const x of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(x * 1.3, 5); ctx.quadraticCurveTo(x * 0.6, 0, x * 0.16, -8); ctx.stroke() }
  },
  chocolate(ctx) {
    shade(ctx, 0, 6, 9, 3); ctx.save(); ctx.rotate(-0.2)
    ctx.fillStyle = '#38170a'; ctx.beginPath(); ctx.roundRect(-8, -5, 16, 12, 1.5); ctx.fill(); ctx.fillStyle = '#6d3518'; ctx.beginPath(); ctx.roundRect(-8, -7, 16, 11, 1.5); ctx.fill()
    for (const [x, y] of [[-6.8, -5.9], [0.6, -5.9], [-6.8, -1], [0.6, -1]]) { ctx.fillStyle = '#8b4a24'; ctx.fillRect(x, y, 6.2, 4); ctx.fillStyle = '#b87747'; ctx.fillRect(x, y, 6.2, 0.8) }
    ctx.restore()
  },
  orange(ctx) {
    shade(ctx, 0, 7, 9, 3); ctx.fillStyle = '#ef7d0c'; ctx.beginPath(); ctx.arc(0, -1, 9, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffe9bd'; ctx.beginPath(); ctx.arc(0, -1, 7.9, 0, TAU); ctx.fill()
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#ffab2e' : '#ff9d1c'; ctx.beginPath(); const a = i / 8 * TAU; ctx.moveTo(Math.cos(a + 0.39) * 1.2, -1 + Math.sin(a + 0.39) * 1.2); ctx.arc(0, -1, 7.1, a + 0.07, a + 0.72); ctx.closePath(); ctx.fill() }
    ctx.fillStyle = '#ffffff90'; ctx.beginPath(); ctx.ellipse(-3, -4.4, 2.6, 1, -0.6, 0, TAU); ctx.fill()
  },
  candle(ctx) {
    shade(ctx, 0, 7, 3.6, 1.6); ctx.fillStyle = '#fff6e4'; ctx.fillRect(-2.2, -10, 4.4, 17.5); ctx.save(); ctx.beginPath(); ctx.rect(-2.2, -10, 4.4, 17.5); ctx.clip(); ctx.strokeStyle = '#e5536b'; ctx.lineWidth = 1.7; for (let y = -12; y < 10; y += 4) { ctx.beginPath(); ctx.moveTo(-3, y + 3); ctx.lineTo(3, y); ctx.stroke() } ctx.restore()
    const flame = ctx.createRadialGradient(0, -14, 0, 0, -15, 6); flame.addColorStop(0, '#fff8cf'); flame.addColorStop(0.4, '#ffc243'); flame.addColorStop(1, '#ff7a1800'); ctx.fillStyle = flame; ctx.beginPath(); ctx.ellipse(0, -15, 4, 6, 0, 0, TAU); ctx.fill()
  },
}
// 탄이 오를수록 과일 → 베리 → 오렌지 → 생일 초로 진열이 바뀐다.
export const SHELVES = [['strawberry', 'cream', 'macaron'], ['berries', 'cream', 'chocolate'], ['orange', 'macaron', 'cherry'], ['candle', 'cherry', 'chocolate', 'strawberry']]

export function toppingSprite(name, scale) {
  const canvas = canvasOf(28 * scale, 34 * scale), ctx = canvas.getContext('2d')
  ctx.setTransform(scale, 0, 0, scale, 14 * scale, 22 * scale); TOPPINGS[name](ctx)
  return canvas
}

function shrink(image, w, h) {
  // 큰 그림을 한 번에 줄이면 깨져 보인다. 반씩 줄인다.
  let source = image, sw = image.naturalWidth ?? image.width, sh = image.naturalHeight ?? image.height
  while (sw > w * 2.2) { const next = canvasOf(sw / 2, sh / 2), ctx = next.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(source, 0, 0, next.width, next.height); source = next; sw = next.width; sh = next.height }
  const out = canvasOf(w, h), ctx = out.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(source, 0, 0, out.width, out.height)
  return out
}
/** 영웅 그림을 높이 tall에 맞춰 줄이고, 케이크와 떨어져 보이게 크림색 테두리를 두른다. */
export function heroSprite(image, team, tall) {
  // 아이언맨 그림은 양옆 여백이 넓어 가운데만 쓴다.
  const wide = image.naturalWidth, crop = team === 5 ? [wide * 0.299, 0, wide * 0.411, image.naturalHeight] : [0, 0, wide, image.naturalHeight], cut = canvasOf(crop[2], crop[3])
  cut.getContext('2d').drawImage(image, ...crop, 0, 0, crop[2], crop[3])
  const small = shrink(cut, tall * crop[2] / crop[3], tall), edge = Math.max(1, tall * 0.022), out = canvasOf(small.width + edge * 4, small.height + edge * 4), ctx = out.getContext('2d')
  const halo = canvasOf(small.width, small.height), glow = halo.getContext('2d'); glow.drawImage(small, 0, 0); glow.globalCompositeOperation = 'source-in'; glow.fillStyle = '#fff3dc'; glow.fillRect(0, 0, halo.width, halo.height)
  for (let i = 0; i < 12; i++) ctx.drawImage(halo, edge * 2 + Math.cos(i / 12 * TAU) * edge, edge * 2 + Math.sin(i / 12 * TAU) * edge)
  ctx.drawImage(small, edge * 2, edge * 2)
  return out
}

/** 비스킷 배에 탄 병사와, 케이크 위를 뛰어가는 병사 */
export function soldierSprites(hero, team, scale) {
  const make = (paint) => { const canvas = canvasOf(34 * scale, 42 * scale), ctx = canvas.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, 17 * scale, 32 * scale); ctx.imageSmoothingQuality = 'high'; paint(ctx); return canvas }
  const rider = (ctx, y, tall) => { if (!hero) return; const wide = tall * hero.width / hero.height; ctx.drawImage(hero, -wide / 2, y - tall, wide, tall) }
  return {
    boat: make((ctx) => {
      ctx.strokeStyle = '#b77c4c'; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.65; ctx.beginPath(); ctx.ellipse(0, 3.6, 14.6, 5.4, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1
      ctx.fillStyle = '#1d0a04a0'; ctx.beginPath(); ctx.ellipse(1, 4.4, 12.4, 4.6, 0, 0, TAU); ctx.fill()
      const plate = (y, color) => { ctx.fillStyle = color; ctx.beginPath(); for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU, r = 1 + Math.cos(a * 11) * 0.06; ctx.lineTo(Math.cos(a) * 11.6 * r, y + Math.sin(a) * 4.7 * r) } ctx.fill() }
      plate(3, '#9a5a20'); plate(0.8, '#edbb69'); ctx.fillStyle = '#b87a33'; for (const [x, y] of [[-6, 0.4], [6, 0.4], [-3, 2.8], [3, 2.8]]) { ctx.beginPath(); ctx.ellipse(x, y, 0.8, 0.45, 0, 0, TAU); ctx.fill() }
      ctx.strokeStyle = GLAZES[team].css; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.ellipse(0, 0.8, 9, 3.2, 0, 0, TAU); ctx.stroke()
      rider(ctx, 2.2, 27)
    }),
    walk: make((ctx) => { ctx.fillStyle = '#2a0f0566'; ctx.beginPath(); ctx.ellipse(0, 1.4, 7, 2.6, 0, 0, TAU); ctx.fill(); rider(ctx, 2, 27) }),
  }
}

/** 군사 수가 적히는 초콜릿 명판. 내 것(mine)은 금테를 두르고 작은 왕관을 얹는다. */
export function plaqueSprite(team, scale, mine = false) {
  const canvas = canvasOf(64 * scale, 38 * scale), ctx = canvas.getContext('2d'); ctx.scale(scale, scale); ctx.translate(32, 18)
  ctx.fillStyle = '#1d0a0470'; ctx.beginPath(); ctx.roundRect(-27, -12, 55, 29, 9); ctx.fill()
  ctx.fillStyle = team < 0 ? '#b68850' : mine ? '#ffc62e' : '#fff1d6'; ctx.beginPath(); ctx.roundRect(-28, -14.5, 56, 29, 9); ctx.fill()
  if (mine) { ctx.strokeStyle = '#7a4300'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-31, -8); ctx.lineTo(-32, -17.5); ctx.lineTo(-27.5, -13.5); ctx.lineTo(-24, -17.5); ctx.lineTo(-20.5, -13.5); ctx.lineTo(-16, -17.5); ctx.lineTo(-17, -8); ctx.closePath(); ctx.fill(); ctx.stroke() }
  const fill = ctx.createLinearGradient(0, -13, 0, 13), [a, b] = team < 0 ? ['#fff3da', '#ecd2a2'] : [GLAZES[team].css, GLAZES[team].dark]
  fill.addColorStop(0, a); fill.addColorStop(1, b); ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(-25.5, -12, 51, 24, 7); ctx.fill()
  ctx.fillStyle = '#ffffff40'; ctx.beginPath(); ctx.roundRect(-22, -10.5, 44, 4, 2); ctx.fill()
  return canvas
}
export function digitSprites(scale, font) {
  const make = (dark) => Array.from({ length: 10 }, (_, digit) => {
    const canvas = canvasOf(17 * scale, 27 * scale), ctx = canvas.getContext('2d'); ctx.scale(scale, scale); ctx.font = `700 23px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'
    if (!dark) { ctx.strokeStyle = '#1e0c0699'; ctx.lineWidth = 4; ctx.strokeText(digit, 8.5, 21.5) }
    ctx.fillStyle = dark ? '#4d2712' : '#fffaf0'; ctx.fillText(digit, 8.5, 21.5)
    return canvas
  })
  return { cream: make(false), cocoa: make(true) }
}

/** 부딪힐 때 튀는 부스러기 */
export function crumbSprites(scale) {
  const random = seeded(31)
  return Array.from({ length: 6 }, (_, i) => { const canvas = canvasOf(9 * scale, 9 * scale), ctx = canvas.getContext('2d'); ctx.scale(scale, scale); ctx.fillStyle = ['#efbd6b', '#c98a3f', '#fff2d8', '#8d4c22', '#f6cf8c', '#e2a552'][i]; ctx.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, r = 2 + random() * 2; ctx.lineTo(4.5 + Math.cos(a) * r, 4.5 + Math.sin(a) * r) } ctx.fill(); return canvas })
}
