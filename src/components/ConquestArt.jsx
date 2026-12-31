import { useEffect, useRef, useState } from 'react'
import { canvasOf, prefersCalm, seeded } from '../lib/arcadeStage'
import { bakeCake, pourGlaze, spongeSprite } from '../lib/dessertBake'
import { portraits } from '../lib/dessertHeroes'
import { crumbSprites, toppingSprite } from '../lib/dessertToppings'
import { gameClock } from '../lib/gameClock'

const TAU = Math.PI * 2, BERRY = { rgb: [226, 44, 74], ink: [255, 220, 220] }, CREAM = { rgb: [250, 226, 188], ink: [255, 255, 255] }

export function Commander({ team, className = '' }) {
  return <img className={`ct-portrait ct-portrait-${team.id} ${className}`} src={portraits[team.id]} alt={team.hero} draggable={false} width="160" height="192" />
}

function plate(ctx, x, y, rx) {
  const ry = rx * 0.36
  ctx.fillStyle = '#00000050'; ctx.beginPath(); ctx.ellipse(x, y + 7, rx, ry, 0, 0, TAU); ctx.fill()
  ctx.fillStyle = '#b98e5c'; ctx.beginPath(); ctx.ellipse(x, y + 3, rx, ry, 0, 0, TAU); ctx.fill()
  const china = ctx.createLinearGradient(x - rx, y - ry, x + rx * 0.6, y + ry); china.addColorStop(0, '#fffdf7'); china.addColorStop(0.6, '#f0dfc4'); china.addColorStop(1, '#d9b98c')
  ctx.fillStyle = china; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill()
  ctx.strokeStyle = '#c99a4e'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.93, ry * 0.92, 0, 0, TAU); ctx.stroke()
}
const oval = (x, y, rx, ry) => ({ box: { x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }, shape(ctx) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill() } })
function cake(ctx, scale, spec, wall, coat, seed) {
  const bake = bakeCake({ ...spec, scale, wall, seed }), glaze = canvasOf(bake.w, bake.h)
  glaze.getContext('2d').putImageData(new ImageData(pourGlaze(bake, coat), bake.w, bake.h), 0, 0)
  for (const layer of [spongeSprite(bake), glaze]) ctx.drawImage(layer, bake.x, bake.y, bake.w / scale, bake.h / scale)
}
const top = (ctx, name, x, y, size = 1) => ctx.drawImage(toppingSprite(name, 3), x - 14 * size, y - 27 * size, 28 * size, 34 * size)

function useDrawing(width, height, paint, ...keys) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d')
    canvas.width = width * 2; canvas.height = height * 2; ctx.setTransform(2, 0, 0, 2, 0, 0)
    paint(ctx)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 그림은 keys가 바뀔 때만 다시 굽는다.
  }, [width, height, ...keys])
  return ref
}

/** 진열장의 팀 케이크 */
export function TeamCake({ team }) {
  const ref = useDrawing(160, 96, (ctx) => {
    plate(ctx, 80, 66, 76)
    cake(ctx, 2, oval(80, 32, 60, 21), 34, team, team + 3)
  }, team)
  return <canvas ref={ref} className="ct-team-cake" aria-hidden="true" />
}

/** 아이는 한 단, 어른은 세 단 케이크 */
export function TierCake({ tiers }) {
  const ref = useDrawing(220, 190, (ctx) => {
    plate(ctx, 110, 152, 100)
    if (tiers === 1) {
      cake(ctx, 2, oval(110, 104, 78, 29), 46, BERRY, 4)
      for (const [name, x, y] of [['cream', 72, 104], ['cream', 148, 104], ['strawberry', 110, 92], ['cream', 92, 121], ['cream', 128, 121]]) top(ctx, name, x, y, 1.25)
    } else {
      cake(ctx, 2, oval(110, 116, 84, 28), 36, { rgb: [92, 42, 22], ink: [255, 255, 255] }, 9)
      cake(ctx, 2, oval(110, 78, 58, 20), 34, CREAM, 6)
      cake(ctx, 2, oval(110, 44, 34, 12), 30, { rgb: [92, 42, 22], ink: [255, 255, 255] }, 2)
      for (const [name, x, y, size] of [['cherry', 110, 42, 1.3], ['berries', 62, 90, 1], ['berries', 160, 90, 1], ['chocolate', 40, 126, 1.05], ['cherry', 180, 126, 1.05], ['strawberry', 110, 136, 1.15]]) top(ctx, name, x, y, size)
    }
  }, tiers)
  return <canvas ref={ref} className="ct-tier-cake" aria-hidden="true" />
}

/** 제목 글자를 케이크로 굽고 딸기 글레이즈를 붓는다. */
export function CakeTitle({ lines, size = 92 }) {
  const text = lines.join(' '), [ready, setReady] = useState(false), font = `700 ${size}px Sunflower, 'Apple SD Gothic Neo', sans-serif`
  useEffect(() => {
    let alive = true
    const show = () => alive && setReady(true)
    Promise.race([document.fonts?.load(font, text), new Promise((done) => setTimeout(done, 1500))]).then(show, show)
    return () => { alive = false }
  }, [font, text])
  const width = Math.max(...lines.map((line) => line.length)) * size * 0.94 + 30, row = size * 1.06, height = row * lines.length + 34
  const ref = useDrawing(width, height, (ctx) => {
    if (!ready) return
    lines.forEach((line, i) => {
      ctx.shadowColor = '#120401'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 9
      const y = 10 + row * i + size * 0.86
      cake(ctx, 2, { box: { x: 12, y: 8 + row * i, w: width - 24, h: size + 4 }, shape(c) { c.font = font; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = '#fff'; c.fillText(line, width / 2, y); c.strokeText(line, width / 2, y) } }, 15, BERRY, 5 + i)
    })
  }, ready, text)
  return <canvas ref={ref} className="ct-title-art" style={{ aspectRatio: `${width} / ${height}` }} aria-hidden="true" />
}

const BITES = [[232, 74, 40], [196, 112, 34], [150, 121, 33]]
/** 이기면 영웅이 온 케이크를 세 입 베어 먹는다. 지면 빈 접시와 부스러기만 남는다. */
export function Feast({ team, index, won, onBite }) {
  const [bites, setBites] = useState(() => (won && prefersCalm() ? BITES.length : 0)), bite = useRef(onBite)
  useEffect(() => { bite.current = onBite })
  useEffect(() => {
    if (!won || prefersCalm()) return
    const timers = BITES.map((_, i) => gameClock.setTimeout(() => { setBites(i + 1); bite.current?.() }, 700 + i * 620))
    return () => timers.forEach((id) => gameClock.clearTimeout(id))
  }, [won])
  const ref = useDrawing(280, 176, (ctx) => {
    plate(ctx, 132, 120, 128)
    if (won) {
      const round = oval(132, 72, 98, 40)
      cake(ctx, 2, { box: round.box, shape(c) {
        round.shape(c); c.globalCompositeOperation = 'destination-out'
        for (const [x, y, r] of BITES.slice(0, bites)) for (const [dx, dy, s] of [[0, 0, 0.8], [-r * 0.62, -r * 0.14, 0.5], [-r * 0.36, r * 0.24, 0.5], [-r * 0.3, -r * 0.36, 0.5]]) { c.beginPath(); c.ellipse(x + dx, y + dy, r * s, r * s * 0.62, 0, 0, TAU); c.fill() }
      } }, 48, index, 8)
      for (const [name, x, y] of [['strawberry', 74, 66], ['cream', 104, 54], ['strawberry', 112, 84], ['cream', 146, 56]]) top(ctx, name, x, y, 1.25)
    } else top(ctx, 'cherry', 118, 122, 1.4)
    const random = seeded(12), crumbs = crumbSprites(3)
    for (let i = 0; i < (won ? bites * 9 : 34); i++) { const a = won ? -0.1 + random() * 1.5 : random() * TAU, r = won ? 0.72 + random() * 0.24 : random() * 0.85, size = 4 + random() * 6; ctx.drawImage(crumbs[i % 6], 132 + Math.cos(a) * 118 * r, 122 + Math.sin(a) * 40 * r, size, size * 0.8) }
  }, bites, won, index)
  return <div className={`ct-feast${won ? ' is-won' : ''}`}><canvas ref={ref} aria-hidden="true" /><span key={bites} className={bites ? 'ct-feast-bite' : ''}><Commander team={team} /></span></div>
}

/** 색을 구분하기 어려운 사람을 위한 팀 무늬(전장 글레이즈와 같다) */
export function MotifIcon({ index }) {
  return <svg className="ct-motif" viewBox="0 0 20 20" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    {[<path key="0" fill="currentColor" stroke="none" d="M10 1q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9z" />, <path key="1" d="M5 2Q2 10 5 18M11 2q-3 8 0 16M17 2q-3 8 0 16" />, <g key="2" fill="currentColor" stroke="none"><circle cx="5" cy="6" r="2.8" /><circle cx="14" cy="6" r="2.8" /><circle cx="9.500" cy="14" r="2.8" /></g>, <path key="3" d="m1 8 4.500-4 4.500 4 4.500-4L19 8M1 16l4.500-4 4.500 4 4.500-4 4.500 4" />, <path key="4" d="M10 10.500a2 2 0 1 1 2-2.500c.6 3-2 5.500-5 4.500-4-1.400-4-7 0-9.200 5-2.400 10.500 1.500 10 7-.4 4-3.500 6.700-7 7" />, <path key="5" d="M2 7 13 18M7 2l11 11M13 2 2 13M18 7 7 18" />][index]}
  </g></svg>
}
