/** 태엽 탱크 네 대와 포신, 열쇠, 포탄. 오른쪽을 보는 모습으로 그리고, 왼쪽 탱크는 뒤집어 다시 굽는다. */
import { bump, dots, forge } from './tinMetal.js'
import { TANK } from './tin.js'

export const TOY = { w: 100, h: 104, cx: 50, ground: 98 }
const TAU = Math.PI * 2, CREAM = '#efdfb8', INK = '#2b2320'

const blob = (points) => (ctx) => {
  ctx.beginPath(); ctx.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 6) ctx.bezierCurveTo(points[i], points[i + 1], points[i + 2], points[i + 3], points[i + 4], points[i + 5])
  ctx.closePath()
}
const box = (x, y, w, h, r) => (ctx) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }
const oval = (x, y, rx, ry, turn = 0) => (ctx) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, turn, 0, TAU) }

/** 판 한 장. dome [x, y, r]은 가장 볼록한 자리, hi/lo는 솟은 높이(128이 평평). */
const part = (path, color, dome, { hi = 240, lo = 120, print, press } = {}) => ({ path, color, dome, hi, lo, print, press })
const gray = (value) => `rgb(${value},${value},${value})`

const rivets = (list, r = 1.3) => (ctx) => { for (const [x, y] of list) bump(ctx, x, y, r, '#ffffff', 'rgba(150,150,150,0)') }
const eye = (ctx, x, y, r, look = 0.35) => {
  ctx.fillStyle = '#fbf3dc'; oval(x, y, r, r * 1.12)(ctx); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.7; ctx.stroke()
  ctx.fillStyle = INK; oval(x + r * look, y + r * 0.1, r * 0.55, r * 0.68)(ctx); ctx.fill()
  ctx.fillStyle = '#fff'; oval(x + r * look - r * 0.18, y - r * 0.2, r * 0.18, r * 0.2)(ctx); ctx.fill()
}
const smile = (ctx, x, y, w, lift = 0.6) => { ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + w * lift * 2, x + w, y); ctx.stroke() }
const star = (ctx, x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * 0.42 : r; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) } ctx.fill() }

/** 인쇄된 무한궤도: 바퀴도 실제 바퀴가 아니라 그림이다. */
const tracks = (main, hub) => part(box(16, 76, 68, 22, 11), '#4a4038', [50, 80, 40], { hi: 215, lo: 96,
  print(ctx) {
    ctx.fillStyle = '#332b27'; for (let x = 18; x < 84; x += 5.2) { ctx.fillRect(x, 76, 2.4, 3.4); ctx.fillRect(x, 94.6, 2.4, 3.4) }
    ctx.fillStyle = main; box(20, 79.5, 60, 15, 7.5)(ctx); ctx.fill()
    dots(ctx, 20, 86, 60, 9, '#2b232066', { step: 2.2, from: 0.2, to: 0.75 })
    for (const x of [28, 39, 50, 61, 72]) { ctx.fillStyle = CREAM; oval(x, 87, 5.2, 5.2)(ctx); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke(); ctx.fillStyle = hub; oval(x, 87, 2.6, 2.6)(ctx); ctx.fill() }
  },
  press(ctx) { for (const x of [28, 39, 50, 61, 72]) bump(ctx, x, 87, 5.4, 'rgba(255,255,255,.55)', 'rgba(255,255,255,0)') } })

const TOYS = {
  rabbit: { barrel: '#b8322a', parts: [
    part(blob([33, 40, 24, 22, 25, 4, 33, 4, 41, 5, 42, 24, 43, 40]), '#c23a2e', [33, 18, 24], { print(ctx) { ctx.fillStyle = '#eab7a0'; blob([34, 36, 29, 24, 30, 10, 34, 10, 38, 11, 38, 26, 38, 36])(ctx); ctx.fill() } }),
    part(blob([51, 40, 49, 22, 54, 5, 62, 7, 69, 10, 65, 28, 60, 42]), '#c23a2e', [59, 20, 24], { print(ctx) { ctx.fillStyle = '#eab7a0'; blob([54, 36, 54, 24, 57, 12, 61, 13, 64, 15, 62, 28, 58, 37])(ctx); ctx.fill() } }),
    tracks('#c23a2e', '#c23a2e'),
    part(blob([19, 80, 17, 62, 30, 56, 50, 56, 70, 56, 83, 62, 81, 80]), '#c23a2e', [48, 62, 40], { hi: 250, print(ctx) {
      ctx.fillStyle = CREAM; ctx.fillRect(10, 71, 80, 4.4); ctx.fillStyle = '#25666a'; ctx.fillRect(10, 72.4, 80, 1.5)
      dots(ctx, 18, 60, 66, 20, '#5a120fbb', { step: 2.4, from: 0, to: 0.62 }); star(ctx, 29, 65, 4.6, '#f0c04a')
    }, press: rivets([[23, 77.5], [34, 77.5], [66, 77.5], [77, 77.5]]) }),
    part(oval(48, 50, 20, 17), CREAM, [45, 44, 24], { hi: 255, lo: 128, print(ctx) {
      dots(ctx, 28, 46, 40, 22, '#b9854999', { step: 2.2, from: 0, to: 0.6 })
      ctx.fillStyle = '#e2745e'; oval(38, 56, 4.4, 3.2)(ctx); ctx.fill(); oval(62, 56, 3.4, 3)(ctx); ctx.fill()
      eye(ctx, 45, 47, 4.6); eye(ctx, 58, 47, 4.2); ctx.fillStyle = '#c23a2e'; oval(53, 53.4, 2.4, 1.7)(ctx); ctx.fill(); smile(ctx, 53, 57, 3.6)
      ctx.fillStyle = '#fbf3dc'; ctx.fillRect(51.3, 58.8, 3.2, 3)
    } }),
  ] },
  beetle: { barrel: '#1f5f6b', parts: [
    part((ctx) => { ctx.beginPath(); ctx.moveTo(62, 50); ctx.quadraticCurveTo(66, 30, 80, 22); ctx.lineTo(81.6, 24.4); ctx.quadraticCurveTo(69, 33, 65.6, 51); ctx.closePath() }, '#33302e', [72, 34, 20]),
    part((ctx) => { ctx.beginPath(); ctx.moveTo(56, 48); ctx.quadraticCurveTo(56, 26, 66, 14); ctx.lineTo(68.4, 15.6); ctx.quadraticCurveTo(60, 28, 60, 48); ctx.closePath() }, '#33302e', [62, 28, 20]),
    part(oval(81.5, 22, 3.6, 3.6), '#e0a53a', [80.6, 21, 4], { hi: 255 }), part(oval(68, 13, 3.6, 3.6), '#e0a53a', [67, 12, 4], { hi: 255 }),
    tracks('#1f5f6b', '#e0a53a'),
    part(oval(66, 62, 15, 14), '#33454a', [63, 56, 18], { hi: 235, print(ctx) { eye(ctx, 66, 58, 4.7); eye(ctx, 76, 58, 3.6); smile(ctx, 72, 66, 4) } }),
    part(blob([17, 80, 14, 54, 26, 35, 45, 34, 62, 34, 68, 56, 66, 80]), '#27808a', [38, 46, 36], { hi: 255, lo: 118, print(ctx) {
      dots(ctx, 14, 52, 54, 30, '#0b333c99', { step: 2.5, from: 0, to: 0.72 })
      for (const [x, y, r] of [[27, 58, 5], [37, 44, 4.2], [40, 65, 5.6], [54, 48, 4.4], [57, 66, 4.6]]) { ctx.fillStyle = CREAM; oval(x, y, r, r)(ctx); ctx.fill(); ctx.fillStyle = '#c23a2e'; oval(x + 0.5, y + 0.4, r * 0.62, r * 0.62)(ctx); ctx.fill() }
      ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(47, 34); ctx.quadraticCurveTo(50, 56, 47, 80); ctx.stroke()
      ctx.fillStyle = CREAM; ctx.fillRect(12, 75, 56, 3)
    }, press(ctx) { ctx.strokeStyle = 'rgba(40,40,40,.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(47, 34); ctx.quadraticCurveTo(50, 56, 47, 80); ctx.stroke(); rivets([[21, 76.5], [32, 76.5], [43, 76.5], [55, 76.5]])(ctx) } }),
  ] },
  duck: { barrel: '#3c6f73', parts: [
    part(blob([18, 62, 8, 58, 8, 46, 14, 46, 20, 50, 26, 54, 34, 56]), '#e0a02c', [18, 54, 14]),
    tracks('#3c6f73', '#d8622c'),
    part(blob([16, 78, 10, 60, 24, 54, 42, 56, 60, 52, 84, 56, 83, 72, 82, 80, 76, 82, 70, 82]), '#eab43c', [44, 62, 38], { hi: 250, print(ctx) {
      dots(ctx, 12, 62, 72, 20, '#a5521fbb', { step: 2.4, from: 0, to: 0.7 })
      ctx.fillStyle = '#f3dba0'; blob([26, 62, 34, 57, 50, 60, 52, 66, 50, 74, 34, 76, 28, 70])(ctx); ctx.fill(); ctx.strokeStyle = '#9a4a1c'; ctx.lineWidth = 1; ctx.stroke()
      for (const y of [66, 69.5]) { ctx.beginPath(); ctx.moveTo(33, y); ctx.quadraticCurveTo(42, y + 3, 49, y - 0.5); ctx.stroke() }
    }, press(ctx) { ctx.fillStyle = 'rgba(255,255,255,.35)'; blob([26, 62, 34, 57, 50, 60, 52, 66, 50, 74, 34, 76, 28, 70])(ctx); ctx.fill() } }),
    part(oval(82, 47, 11, 4.4, 0.12), '#d8622c', [80, 45, 10], { hi: 240, print(ctx) { ctx.strokeStyle = '#7b2c10'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(72, 47); ctx.lineTo(92, 49); ctx.stroke() } }),
    part(oval(62, 42, 16, 15.4), '#eab43c', [58, 36, 20], { hi: 255, lo: 128, print(ctx) { dots(ctx, 46, 44, 32, 16, '#a5521f99', { step: 2.2, from: 0, to: 0.6 }); eye(ctx, 65, 40, 4.6); ctx.fillStyle = '#e2745e'; oval(57, 48, 3.6, 2.6)(ctx); ctx.fill() } }),
    part(box(48, 24, 26, 7, 3), CREAM, [58, 25, 16], { hi: 230, print(ctx) { ctx.fillStyle = '#25666a'; ctx.fillRect(46, 27.6, 30, 1.7) } }),
    part(box(53, 17, 16, 8, 4), CREAM, [59, 19, 12], { hi: 245, print(ctx) { ctx.fillStyle = '#c23a2e'; oval(61, 17.4, 2.4, 1.6)(ctx); ctx.fill() } }),
  ] },
  rhino: { barrel: '#4c4a3c', parts: [
    part((ctx) => { ctx.beginPath(); ctx.moveTo(78, 52); ctx.quadraticCurveTo(88, 46, 91, 30); ctx.quadraticCurveTo(95, 48, 86, 60); ctx.closePath() }, CREAM, [87, 46, 14], { hi: 250 }),
    part((ctx) => { ctx.beginPath(); ctx.moveTo(69, 46); ctx.quadraticCurveTo(75, 42, 76, 33); ctx.quadraticCurveTo(80, 44, 77, 50); ctx.closePath() }, CREAM, [75, 43, 9], { hi: 240 }),
    part(blob([47, 40, 42, 30, 46, 24, 51, 25, 57, 27, 58, 34, 56, 42]), '#76735c', [50, 32, 11]),
    tracks('#5b5a48', '#c23a2e'),
    part(blob([15, 80, 11, 52, 24, 42, 42, 42, 56, 42, 62, 50, 62, 80]), '#76735c', [36, 52, 34], { hi: 250, print(ctx) {
      dots(ctx, 10, 54, 54, 28, '#2d2b2099', { step: 2.5, from: 0, to: 0.75 }); ctx.fillStyle = '#c23a2e'; ctx.fillRect(10, 70, 54, 5); ctx.fillStyle = CREAM; ctx.fillRect(10, 69, 54, 1.2); ctx.fillRect(10, 74.8, 54, 1.2)
      star(ctx, 27, 58, 5.6, '#e0a53a'); ctx.strokeStyle = '#3a382c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(38, 43); ctx.lineTo(39, 69); ctx.stroke()
    }, press(ctx) { ctx.strokeStyle = 'rgba(30,30,30,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(38, 43); ctx.lineTo(39, 69); ctx.stroke(); rivets([[20, 48], [34, 46.5], [42.5, 46.5], [54, 48], [18, 66.5], [34, 66.5], [43, 66.5], [55, 66.5]], 1.5)(ctx) } }),
    part(blob([48, 52, 50, 38, 70, 36, 80, 48, 90, 56, 88, 72, 74, 72, 58, 72, 48, 68, 48, 52]), '#87846b', [64, 50, 24], { hi: 255, lo: 124, print(ctx) {
      dots(ctx, 46, 56, 44, 18, '#2d2b2088', { step: 2.3, from: 0, to: 0.68 }); eye(ctx, 65, 51, 4.2); ctx.fillStyle = '#5d5b49'; ctx.beginPath(); ctx.moveTo(59, 45); ctx.lineTo(71, 47.6); ctx.lineTo(70, 50); ctx.lineTo(59, 47.4); ctx.fill()
      ctx.fillStyle = INK; oval(82.5, 60, 1.5, 1.1)(ctx); ctx.fill(); smile(ctx, 77, 66, 4.4, 0.3)
    }, press: rivets([[53, 66], [60, 69], [68, 69.6]], 1.3) }),
  ] },
}
export const TOY_KINDS = Object.keys(TOYS)

function paintParts(parts, mode) {
  return (ctx) => {
    for (const one of parts) {
      ctx.save(); one.path(ctx)
      if (mode === 'ink') {
        ctx.fillStyle = one.color; ctx.fill()
        ctx.save(); ctx.clip(); one.print?.(ctx); ctx.restore()
        one.path(ctx); ctx.strokeStyle = '#2b232099'; ctx.lineWidth = 0.7; ctx.stroke()
      } else {
        const [x, y, r] = one.dome, glow = ctx.createRadialGradient(x, y, 0, x, y, r)
        glow.addColorStop(0, gray(one.hi)); glow.addColorStop(0.5, gray(Math.round(one.lo + (one.hi - one.lo) * 0.76))); glow.addColorStop(1, gray(one.lo))
        ctx.fillStyle = glow; ctx.fill(); ctx.save(); ctx.clip(); one.press?.(ctx); ctx.restore()
        one.path(ctx); ctx.strokeStyle = gray(Math.max(40, one.lo - 34)); ctx.lineWidth = 1.2; ctx.stroke()
      }
      ctx.restore()
    }
  }
}

const turned = (width, flip, paint) => (ctx) => { if (flip) { ctx.translate(width, 0); ctx.scale(-1, 1) } paint(ctx) }

/** 탱크 몸통. bake(dents)로 찌그러짐을 더한다. dents의 x·y는 dentSpot으로 만든다. */
export function forgeToy(kind, unit, flip = false, seed = 7) {
  const { parts } = TOYS[kind]
  return forge({ width: TOY.w, height: TOY.h, unit, seed, age: 0.42, depth: 1.1, ink: turned(TOY.w, flip, paintParts(parts, 'ink')), relief: turned(TOY.w, flip, paintParts(parts, 'relief')) })
}
export const dentSpot = ({ dx, dy, damage }, seed) => ({ x: TOY.cx + dx * 0.72, y: Math.min(TOY.ground - 12, TOY.ground + dy * 0.82), r: 8 + Math.min(11, damage * 0.17), deep: 3 + Math.min(3.6, damage * 0.06), skew: seed * 2.4 })

/** 포신: 왼쪽 끝 가운데가 회전축이다. */
export const BARREL = { w: TANK.barrel + 12, h: 18, x: 6 }
export function forgeBarrel(kind, unit) {
  const color = TOYS[kind].barrel, paint = (mode) => (ctx) => {
    const shape = (path, ink, lo, hi, y0, y1) => {
      path(ctx)
      if (mode) { ctx.fillStyle = ink; ctx.fill(); return }
      const roll = ctx.createLinearGradient(0, y0, 0, y1)
      roll.addColorStop(0, gray(lo)); roll.addColorStop(0.24, gray(hi - 24)); roll.addColorStop(0.5, gray(hi)); roll.addColorStop(0.76, gray(hi - 24)); roll.addColorStop(1, gray(lo))
      ctx.fillStyle = roll; ctx.fill()
    }
    shape(box(2, 4.4, TANK.barrel, 9.2, 2), color, 70, 230, 4.4, 13.6)
    if (mode) { ctx.fillStyle = CREAM; for (const x of [12, 18]) ctx.fillRect(x, 4.4, 2.4, 9.2); dots(ctx, 2, 9, TANK.barrel, 5, '#1c161488', { step: 2, from: 0, to: 0.8 }) }
    shape(box(TANK.barrel - 4, 2, 11, 14, 2.4), '#d59a35', 70, 255, 2, 16)
    if (mode) { ctx.fillStyle = '#1c1512'; ctx.fillRect(TANK.barrel + 5.6, 4, 1.4, 10) }
  }
  return forge({ width: BARREL.w, height: BARREL.h, unit, seed: 21, age: 0.4, depth: 1.1, ink: paint(true), relief: paint(false) })
}

/** 태엽 열쇠: 나비 모양 놋쇠 */
export const KEY = { w: 26, h: 26 }
export function forgeKey(unit, size = 1) {
  const wing = (ctx, side) => { ctx.beginPath(); ctx.moveTo(13, 11); ctx.bezierCurveTo(13 + side * 5, 2, 13 + side * 13, 2, 13 + side * 12, 13); ctx.bezierCurveTo(13 + side * 13, 24, 13 + side * 5, 24, 13, 15); ctx.closePath() }
  const hole = (ctx, side) => { ctx.beginPath(); ctx.ellipse(13 + side * 7.2, 13, 2.7, 3.9, 0, 0, TAU) }
  return forge({ width: 26 * size, height: 26 * size, unit, seed: 5, age: 0.3, depth: 1,
    ink(ctx) { ctx.scale(size, size); ctx.fillStyle = '#d59a35'; for (const side of [-1, 1]) { wing(ctx, side); ctx.fill() } ctx.fillStyle = '#b87a22'; oval(13, 13, 3.4, 3.4)(ctx); ctx.fill(); ctx.globalCompositeOperation = 'destination-out'; for (const side of [-1, 1]) { hole(ctx, side); ctx.fill() } },
    relief(ctx) { ctx.scale(size, size); for (const side of [-1, 1]) { wing(ctx, side); const glow = ctx.createRadialGradient(13 + side * 7, 13, 2, 13 + side * 7, 13, 10); glow.addColorStop(0, gray(120)); glow.addColorStop(0.45, gray(225)); glow.addColorStop(1, gray(90)); ctx.fillStyle = glow; ctx.fill() } bump(ctx, 13, 13, 4.4, '#ffffff', '#b0b0b0') } })
}

/** 포탄 다섯 가지. 24x24 칸에 그린다. 날아갈 때와 선반에 놓일 때 함께 쓴다. */
const SHOTS = {
  ball: [part(oval(12, 12, 9, 9), '#c23a2e', [9.6, 9, 12], { hi: 255, lo: 70, print(ctx) { ctx.fillStyle = CREAM; ctx.fillRect(0, 9.6, 24, 4.8); ctx.fillStyle = '#25666a'; ctx.fillRect(0, 11.2, 24, 1.6) } })],
  marbles: [[7, 8, '#25666a'], [17, 8.4, '#eab43c'], [12, 12.4, '#c23a2e'], [6.6, 16.6, '#eab43c'], [17, 17, '#3c7d5a']].map(([x, y, color]) => part(oval(x, y, 4.6, 4.6), color, [x - 1.2, y - 1.4, 5.6], { hi: 255, lo: 80 })),
  banana: [part(blob([4.6, 4, 6.4, 2.6, 8, 3.4, 7.8, 5.4, 7.4, 11.4, 12.4, 15.4, 20.4, 14.6, 22.6, 14.4, 23, 16.6, 21, 17.6, 12, 22.6, 1.4, 17.4, 4.6, 4]), '#eab43c', [8.6, 13, 11], { hi: 250, lo: 80, print(ctx) { ctx.strokeStyle = '#a5661f'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(5.8, 6); ctx.quadraticCurveTo(5.6, 17, 20.4, 16.2); ctx.stroke(); ctx.fillStyle = '#5b3a1c'; oval(6, 4, 2, 1.6)(ctx); ctx.fill(); oval(21.6, 16, 1.4, 1.6)(ctx); ctx.fill() } })],
  rocket: [
    part((ctx) => { ctx.beginPath(); ctx.moveTo(6, 8); ctx.lineTo(1, 3); ctx.lineTo(3, 12); ctx.lineTo(1, 21); ctx.lineTo(6, 16); ctx.closePath() }, '#c23a2e', [4, 12, 9]),
    part(blob([4, 7.4, 10, 6.4, 18, 7, 23, 12, 18, 17, 10, 17.6, 4, 16.6]), CREAM, [11, 9.6, 9], { hi: 245, lo: 70, print(ctx) { ctx.fillStyle = '#c23a2e'; ctx.fillRect(17, 5, 8, 14); ctx.fillStyle = '#25666a'; oval(11.4, 12, 2.6, 2.6)(ctx); ctx.fill() } })],
  jack: [
    part(oval(12, 6.6, 4.6, 4.4), '#eab43c', [10.8, 5.4, 6], { hi: 250, lo: 90, print(ctx) { ctx.fillStyle = INK; oval(10.8, 6.4, 0.8, 1)(ctx); ctx.fill(); oval(14, 6.4, 0.8, 1)(ctx); ctx.fill(); smile(ctx, 12.4, 8.2, 1.8) } }),
    part(box(3, 10.6, 18, 11.8, 1.4), '#25666a', [10, 14, 14], { hi: 215, lo: 110, print(ctx) { star(ctx, 12, 16.6, 4.4, '#f0c04a'); ctx.fillStyle = '#c23a2e'; ctx.fillRect(2, 10, 20, 2) } })],
}
export const SHOT = 24
export const forgeShot = (id, unit) => forge({ width: SHOT, height: SHOT, unit, seed: 11, age: 0.28, depth: 0.8, ink: paintParts(SHOTS[id], 'ink'), relief: paintParts(SHOTS[id], 'relief') })
