/** 관측창 밖의 바다와 조종석. 잠수 한 번의 진행과 그 연출을 함께 돌린다. */
import { canvasOf, prefersCalm } from './arcadeStage.js'
import { DEPTHS, LIVES, NUMBER_WORDS, QUESTIONS, ZONES, breathe, choose, creatureOf, next, startDive, zoneOf } from './deepSea.js'
import { BEAM_HALF, KINDS, MONO, PHASES, WATERS, bakeBeam, bakeBells, bakeMote, bakeWater, bakeWord, bellSize } from './deepSeaArt.js'
import { DIAL_FROM, DIAL_SWEEP, bakeDigits, bakeHull, bakeJar, bakeLamp, bakeScreen, cockpit, drawDrum, lampSpots } from './deepSeaHull.js'
import { GROUNDED, LIFE_H, LIFE_W, bakeLife } from './deepSeaLife.js'
import { jellyAt, placeJellies, swim } from './deepSeaSwim.js'
import { localize } from './locale.js'

const TAU = Math.PI * 2
const LINKS = 9, ARMS = 4, THREADS = 9 // 해파리 한 마리의 굵은 팔과 가는 촉수
const WAVY = new Set(['whale', 'gulper', 'snailfish'])
const ease = (t) => t * t * (3 - 2 * t)

export const equation = ({ a, b, op, answer }, solved) => `${a} ${op} ${b} = ${solved ? answer : '?'}`

export function createSeaStage() {
  const calm = prefersCalm(), random = Math.random
  let plan = null, dpr = 1, glass = 0, view = null, art = null, sea = null, size = { width: 0, height: 0 }
  let mode = 'menu', dive = null, jellies = [], clock = 0, wait = 0, depth = 0, depthFrom = 0, oxygen = 1, shake = 0
  let aim = null, held = 0, beam = 0, life = null, showKeys = false, screen = null, screenKey = '', hum = 0, warned = 0, fade = 0
  const lives = new Map(), words = new Map()
  const motes = Array.from({ length: 96 }, () => ({ x: random() * 2 - 1, y: random() * 2 - 1, z: 0.35 + random() ** 2 * 0.95, sway: random() * TAU }))

  /* ── 굽기 ── */
  function bakeZone() {
    const zone = dive ? zoneOf(dive.level) : 0
    if (sea?.zone === zone && sea.glass === glass) return
    const [r, g, b] = WATERS[zone].jelly
    sea = {
      zone, glass, ...bakeWater(zone, Math.min(1000, glass * 2.1 * Math.min(dpr, 1.6))), bells: bakeBells(zone, view.bell, dpr),
      jars: Object.fromEntries(['wait', 'full', 'empty'].map((state) => [state, bakeJar(art.jarW, plan.jars.h, dpr, state, [r, g, b])])),
      thread: `rgb(${r},${g},${b})`,
    }
    lives.clear()
  }
  function layout({ width, height, dpr: ratio }) {
    const before = view
    size = { width, height }; dpr = ratio; plan = cockpit(width, height); glass = plan.port.R * 0.87
    view = { x: plan.port.x, y: plan.port.y, r: glass * 0.97, bell: glass * 0.32 }
    if (before) { // 화면이 돌아가도 해파리와 전조등은 창 안의 같은 자리에 있다
      const k = view.r / before.r, move = (p) => ({ ...p, x: view.x + (p.x - before.x) * k, y: view.y + (p.y - before.y) * k })
      jellies = jellies.map((jelly) => ({ ...move(jelly), chain: null })); if (aim) aim = move(aim)
    }
    const lamp = plan.lamps.r, cell = plan.drum.w / 5
    art = {
      hull: bakeHull(width, height, dpr, plan), beam: bakeBeam(Math.min(700, glass * 2.2)), mote: bakeMote(24), bubble: bakeMote(20, [190, 225, 235]),
      on: bakeLamp(lamp, dpr, true), off: bakeLamp(lamp, dpr, false), digits: bakeDigits(cell - 2, plan.drum.h, dpr),
      jarW: Math.min(plan.jars.w / QUESTIONS, plan.jars.h * 0.95), light: canvasOf(glass * 2 * dpr * 0.66, glass * 2 * dpr * 0.66),
    }
    art.lightCtx = art.light.getContext('2d')
    words.clear(); lives.clear(); sea = null; screenKey = ''
    bakeZone()
  }
  function wordOf(text, long) {
    const key = `${text}`
    if (!words.has(key)) words.set(key, bakeWord(text, long ? Math.min(view.bell * 0.56, (view.bell * 1.72) / (text.length * 0.5)) : view.bell * 0.36, dpr))
    return words.get(key)
  }
  function lifeOf(id) {
    if (!lives.has(id)) lives.set(id, bakeLife(id, Math.min(1100, glass * 1.5 * dpr), WATERS[sea.zone].murk))
    return lives.get(id)
  }
  function setScreen() {
    const lines = mode === 'after' ? [] : mode === 'descend' ? [[localize(`${DEPTHS[dive.level].toLocaleString()}m까지`, `Diving to`), 0.36], [localize('내려가요', `${DEPTHS[dive.level].toLocaleString()} m`), 0.36]]
      : dive.status === 'asking' ? [[equation(dive.problem), 0.66]] : [[equation(dive.problem, true), 0.5], [NUMBER_WORDS[dive.problem.answer], 0.4]]
    const key = lines.map(([text]) => text).join('|') + (mode === 'after' ? '' : dive.status)
    if (key === screenKey) return
    screenKey = key; screen = bakeScreen(plan.screen, dpr, lines, mode !== 'after' && dive.status === 'missed')
  }

  /* ── 진행 ── */
  function ask() {
    jellies = placeJellies(dive.choices, view, random)
    warned = 4; fade = 0
    if (dive.question === 2) life = { id: creatureOf(dive.level).id, t: 0, span: 15, told: false }
    return { type: 'ask', dive }
  }
  function resolve(after, picked) {
    dive = after; mode = 'resolve'; wait = dive.status === 'caught' ? 1.6 : 3
    const answer = dive.problem.answer
    jellies = jellies.map((jelly) => ({ ...jelly, age: 0, from: { x: jelly.x, y: jelly.y }, state: jelly.value === answer ? (dive.status === 'caught' ? 'caught' : 'shown') : jelly.value === picked ? 'flee' : 'leave' }))
    if (dive.status === 'missed') { const right = jellies.find((jelly) => jelly.value === answer); aim = { x: right.x, y: right.y }; held = 3; if (!calm) shake = 1 }
    return { type: dive.status, dive }
  }

  function step(dt) {
    if (mode === 'menu') return []
    const events = []
    clock += dt; hum -= dt
    if (hum <= 0) { hum = 4; events.push({ type: 'hum' }) }
    if (mode === 'descend') {
      wait -= dt
      depth = depthFrom + (DEPTHS[dive.level] - depthFrom) * ease(1 - Math.max(0, wait) / (calm ? 0.4 : 2.3))
      if (wait <= 0) { mode = 'play'; events.push(ask()) }
    } else if (mode === 'play') {
      const before = dive
      dive = breathe(dive, dt)
      if (dive.timeLeft <= warned - 1 && dive.timeLeft > 0) { warned = Math.ceil(dive.timeLeft); events.push({ type: 'low' }) }
      if (before.status === 'asking' && dive.status === 'missed') events.push(resolve(dive, null))
    } else if (mode === 'resolve') {
      wait -= dt
      if (wait <= 0) {
        dive = next(dive, random)
        if (dive.status === 'asking') { mode = 'play'; events.push(ask()) } else {
          mode = 'after'; jellies = jellies.map((jelly) => (jelly.state === 'caught' || jelly.state === 'flee' ? jelly : { ...jelly, state: 'leave' }))
          aim = null; life = dive.status === 'passed' ? { id: creatureOf(dive.level).id, t: 0, span: 0, told: true } : null
          events.push({ type: 'ended', dive })
        }
      }
    }
    if (life) {
      life = { ...life, t: life.t + dt }
      if (life.span && !life.told && life.t > life.span * 0.42) { life = { ...life, told: true }; events.push({ type: 'seen', id: life.id }) }
      if (life.span && life.t > life.span) life = null
    }
    jellies = swim(jellies, view, ZONES[sea.zone].speed, dt, random).map((jelly) => carry(jelly, dt)).filter((jelly) => jelly.state === 'swim' || jelly.state === 'shown' || jelly.age < 2.2)
    for (const jelly of jellies) trail(jelly, dt)
    return events
  }

  /** 잡힌 해파리는 아래 채집구로 빨려 들고, 나머지는 어둠 속으로 물러난다. swim이 만든 복사본만 고친다. */
  function carry(jelly, dt) {
    if (jelly.state === 'caught') { const t = ease(Math.min(1, jelly.age / 1.15)); jelly.x = jelly.from.x + (view.x - jelly.from.x) * t; jelly.y = jelly.from.y + (view.y + glass * 1.12 - jelly.from.y) * t ** 1.5; jelly.scale = 1 - 0.62 * t }
    if (jelly.state === 'leave' || jelly.state === 'flee') { const away = Math.atan2(jelly.y - view.y, jelly.x - view.x), speed = glass * (jelly.state === 'flee' ? 1.5 : 0.32) * Math.min(1, jelly.age * 2); jelly.x += Math.cos(away) * speed * dt; jelly.y += (Math.sin(away) - 0.4) * speed * dt }
    return jelly
  }

  /** 팔과 촉수: 갓 가장자리에 매달린 사슬이 물의 저항을 받으며 뒤따라온다. */
  function trail(jelly, dt) {
    const { w, h } = bellSize(jelly.phase, view.bell, KINDS[sea.zone]), scale = jelly.scale ?? 1, total = ARMS + THREADS
    const cos = Math.cos(jelly.lean), sin = Math.sin(jelly.lean), fresh = !jelly.chain
    if (fresh) { jelly.chain = new Float32Array(total * LINKS * 4) }
    const chain = jelly.chain, keep = Math.exp(-2.6 * dt)
    for (let k = 0; k < total; k++) {
      const arm = k < ARMS, u = arm ? ((k + 0.5) / ARMS - 0.5) * 0.62 : ((k - ARMS) / (THREADS - 1) - 0.5) * 1.84
      const lx = u * w * scale, ly = (arm ? 0.26 : 0.42) * h * scale, link = (view.bell * (arm ? 1.15 : 1.5 + (k % 3) * 0.22) * scale) / LINKS
      let px = jelly.x + lx * cos - ly * sin, py = jelly.y + lx * sin + ly * cos
      for (let i = 0; i < LINKS; i++) {
        const o = (k * LINKS + i) * 4
        if (fresh) { chain[o] = chain[o + 2] = px; chain[o + 1] = chain[o + 3] = py + link }
        const x = chain[o], y = chain[o + 1]
        let nx = x + (x - chain[o + 2]) * keep + Math.sin(clock * 0.9 + k * 1.7 + i * 0.55) * glass * 0.5 * dt * dt * (i / LINKS), ny = y + (y - chain[o + 3]) * keep + glass * 2.6 * dt * dt
        const dx = nx - px, dy = ny - py, d = Math.hypot(dx, dy) || 1
        nx = px + (dx / d) * link; ny = py + (dy / d) * link
        chain[o] = nx; chain[o + 1] = ny; chain[o + 2] = x; chain[o + 3] = y; px = nx; py = ny
      }
    }
  }

  function animate(dt) {
    if (mode === 'menu' || !view) return
    held = Math.max(0, held - dt); shake = Math.max(0, shake - dt * 2.4)
    fade = Math.min(1, fade + dt * 1.6)
    const met = mode === 'after' ? placeLife() : null, rest = met ? { x: met.x + Math.sin(clock * 0.5) * met.w * 0.2, y: met.y } : { x: view.x + Math.sin(clock * 0.31) * glass * 0.5, y: view.y - glass * 0.15 }, look = held > 0 && aim ? aim : rest
    const wanted = Math.max(-1.12, Math.min(1.12, Math.atan2(look.x - view.x, view.y + glass * 1.06 - look.y)))
    beam += (wanted - beam) * Math.min(1, dt * (held > 0 ? 11 : 1.6))
    const full = dive ? dive.timeLeft / ZONES[zoneOf(dive.level)].seconds : 1
    oxygen += ((mode === 'descend' ? 1 : full) - oxygen) * Math.min(1, dt * 7)
    const rush = mode === 'descend' && !calm ? Math.sin(Math.min(1, Math.max(0, wait) / 2.3) * Math.PI) * 2.6 : 0
    for (const mote of motes) { // 바다눈은 천천히 가라앉고, 잠수정이 내려가면 위로 스쳐 간다
      mote.y += (0.035 * mote.z - rush * mote.z) * dt; mote.x += Math.sin(clock * 0.4 + mote.sway) * 0.012 * dt * mote.z
      if (mote.y > 1.05) mote.y = -1.05
      if (mote.y < -1.05) { mote.y = 1.05; mote.x = random() * 2 - 1 }
      mote.rush = rush
    }
  }

  /* ── 그리기 ── */
  const lit = (x, y) => { const dx = x - view.x, dy = view.y + glass * 1.06 - y, a = (Math.atan2(dx, dy) - beam) / BEAM_HALF; return Math.exp(-a * a * 1.7) * Math.max(0, 1.1 - Math.hypot(dx, dy) / glass * 0.32) }

  function placeLife() {
    if (!life) return null
    const { canvas, size: scale } = lifeOf(life.id), after = !life.span, w = glass * (after ? Math.min(1.78, scale * 1.62) : scale * 1.05), h = (w * LIFE_H) / LIFE_W, grounded = GROUNDED.has(life.id)
    const x = after ? view.x + glass * 2.1 * (1 - ease(Math.min(1, life.t / 2.6))) : view.x + glass * 0.1 + (glass + w / 2) * (1 - (life.t / life.span) * 2)
    const y = grounded ? view.y + glass * 0.88 - h / 2 : view.y + glass * (after ? -0.06 : -0.1) + Math.sin(clock * 0.8) * glass * 0.025
    return { canvas, x, y, w, h, wavy: WAVY.has(life.id) && !calm }
  }
  function drawLife(ctx, place) {
    const { canvas, x, y, w, h, wavy } = place
    if (!wavy) { ctx.drawImage(canvas, x - w / 2, y - h / 2, w, h); return }
    ctx.drawImage(ripple(canvas), x - w / 2, y - h / 2, w, h)
  }
  /** 꼬리로 갈수록 크게 물결치게 세로로 잘라 옮긴다. 반투명하게 겹치면 이음매가 보여 먼저 한 장으로 모은다. */
  let rippled = null, rippledAt = -1
  function ripple(canvas) {
    if (rippledAt === clock && rippled?.width === canvas.width) return rippled
    if (rippled?.width !== canvas.width) rippled = canvasOf(canvas.width, canvas.height)
    rippledAt = clock
    const pen = rippled.getContext('2d'), sw = Math.ceil(canvas.width / 40)
    pen.clearRect(0, 0, rippled.width, rippled.height)
    for (let x = 0; x < canvas.width; x += sw) { const t = x / canvas.width; pen.drawImage(canvas, x, 0, sw, canvas.height, x, Math.sin(clock * 1.7 - t * 4.2) * canvas.height * 0.075 * t ** 1.4, sw, canvas.height) }
    return rippled
  }

  function draw(ctx) {
    if (mode === 'menu' || !art) return
    const { x: cx, y: cy } = view, left = cx - glass, top = cy - glass, D = glass * 2
    ctx.fillStyle = '#01050a'; ctx.fillRect(left, top, D, D)
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, glass + 1, 0, TAU); ctx.clip()
    if (shake > 0) ctx.translate(Math.sin(clock * 47) * shake * 5, Math.cos(clock * 39) * shake * 4)
    const slide = -Math.sin(beam) * glass * 0.03, sink = mode === 'descend' && !calm ? ease(Math.max(0, wait) / 2.3) : 0, water = [left - glass * 0.05 + slide, top - glass * 0.05, D * 1.05, D * 1.05]
    ctx.globalAlpha = 1 - sink * 0.85; ctx.drawImage(sea.dim, ...water); ctx.globalAlpha = 1 // 내려가는 동안 새 해역이 어둠에서 떠오른다
    const place = placeLife()
    if (place) { ctx.globalAlpha = life.span ? 0.36 : 0.85; drawLife(ctx, place); ctx.globalAlpha = 1 }

    // 전조등이 닿은 곳만 밝은 판에서 오려 붙인다
    const layer = art.lightCtx, k = art.light.width / D, reach = glass * 2.4, oy = cy + glass * 1.06
    layer.setTransform(1, 0, 0, 1, 0, 0); layer.globalCompositeOperation = 'copy'; layer.fillStyle = WATERS[sea.zone].lit[0]; layer.fillRect(0, 0, art.light.width, art.light.height)
    layer.globalCompositeOperation = 'source-over'; layer.setTransform(k, 0, 0, k, -left * k, -top * k)
    layer.drawImage(sea.lit, ...water)
    if (place) drawLife(layer, place)
    layer.globalCompositeOperation = 'destination-in'; layer.translate(cx, oy); layer.rotate(beam); if (mode === 'after') layer.scale(1.9, 1); layer.drawImage(art.beam, -reach / 2, -reach, reach, reach)
    ctx.drawImage(art.light, left, top, D, D)
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.17; ctx.translate(cx, oy); ctx.rotate(beam); if (mode === 'after') ctx.scale(1.9, 1); ctx.drawImage(art.beam, -reach / 2, -reach, reach, reach); ctx.restore()

    ctx.globalCompositeOperation = 'lighter'
    for (const mote of motes) {
      const x = cx + mote.x * glass, y = cy + mote.y * glass, s = glass * 0.021 * mote.z * (mote.z > 1.1 ? 1.7 : 1)
      ctx.globalAlpha = Math.min(0.95, 0.07 + lit(x, y) * 0.75)
      ctx.drawImage(art.mote, x - s / 2, y - s / 2, s, s * (1 + (mote.rush ?? 0) * 3 * mote.z))
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1

    drawJellies(ctx)
    ctx.restore()
    ctx.drawImage(art.hull, 0, 0, size.width, size.height)
    drawGauges(ctx)
  }

  function drawJellies(ctx) {
    const shown = jellies.map((jelly) => { const gone = jelly.state === 'leave' || jelly.state === 'flee' ? Math.max(0, 1 - jelly.age / (jelly.state === 'flee' ? 0.9 : 1.7)) : 1; return { jelly, light: lit(jelly.x, jelly.y), alpha: gone * (jelly.state === 'swim' ? fade : 1) } })
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = sea.thread
    for (const { jelly, light, alpha } of shown) {
      if (!jelly.chain) continue
      for (let pass = 0; pass < 3; pass++) { // 넓고 옅은 팔, 가운데 심, 가는 촉수
        const from = pass === 2 ? ARMS : 0, to = pass === 2 ? ARMS + THREADS : ARMS
        ctx.globalAlpha = alpha * [0.13, 0.26, 0.3][pass] * (0.55 + light * 0.9); ctx.lineWidth = view.bell * [0.17, 0.05, 0.018][pass] * (jelly.scale ?? 1)
        ctx.beginPath()
        for (let c = from; c < to; c++) { const o = c * LINKS * 4; ctx.moveTo(jelly.chain[o], jelly.chain[o + 1]); for (let i = 1; i < LINKS - 1; i++) { const a = o + i * 4; ctx.quadraticCurveTo(jelly.chain[a], jelly.chain[a + 1], (jelly.chain[a] + jelly.chain[a + 4]) / 2, (jelly.chain[a + 1] + jelly.chain[a + 5]) / 2) } }
        ctx.stroke()
      }
    }
    shown.forEach(({ jelly, light, alpha }) => {
      const side = view.bell * 3, bell = sea.bells[Math.floor(jelly.phase * PHASES) % PHASES], glow = jelly.state === 'shown' ? 1 : light
      ctx.save(); ctx.translate(jelly.x, jelly.y); ctx.rotate(jelly.lean); if (jelly.scale) ctx.scale(jelly.scale, jelly.scale)
      ctx.globalAlpha = alpha * (0.72 + glow * 0.28); ctx.drawImage(bell, -side / 2, -side / 2, side, side)
      if (glow > 0.03) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha * Math.min(1, glow) * 0.42; ctx.drawImage(bell, -side / 2, -side / 2, side, side); ctx.globalCompositeOperation = 'source-over' }
      const word = wordOf(NUMBER_WORDS[jelly.value], true)
      ctx.globalAlpha = alpha * (0.86 + Math.min(1, glow) * 0.14); ctx.drawImage(word.canvas, -word.w / 2, -word.h / 2 + view.bell * 0.03, word.w, word.h)
      if (showKeys && jelly.state === 'swim') { const key = wordOf(String(dive.choices.indexOf(jelly.value) + 1)); ctx.drawImage(key.canvas, -key.w / 2, -view.bell * 0.68 - key.h / 2, key.w, key.h) }
      ctx.restore()
      if (jelly.state === 'caught') for (let i = 0; i < 9; i++) { const t = (jelly.age * 1.3 + i * 0.11) % 1, s = view.bell * (0.06 + (i % 3) * 0.035); ctx.globalAlpha = (1 - t) * 0.5; ctx.drawImage(art.bubble, jelly.x + Math.sin(i * 2.4 + t * 5) * view.bell * 0.55, jelly.y - t * view.bell * 1.9, s, s) }
    })
    ctx.globalAlpha = 1
  }

  function drawGauges(ctx) {
    const { dial, drum, jars, lamps } = plan
    setScreen()
    ctx.drawImage(screen.canvas, plan.screen.x - 4, plan.screen.y - 4, screen.w, screen.h)
    drawDrum(ctx, art.digits, drum, depth)
    const angle = DIAL_FROM + DIAL_SWEEP * oxygen, face = dial.r * 0.87
    ctx.save(); ctx.translate(dial.x, dial.y); ctx.rotate(angle)
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(-face * 0.14, 1, face * 0.9, 3)
    ctx.fillStyle = '#a5311f'; ctx.beginPath(); ctx.moveTo(-face * 0.18, -face * 0.045); ctx.lineTo(face * 0.8, -1); ctx.lineTo(face * 0.8, 1); ctx.lineTo(-face * 0.18, face * 0.045); ctx.fill()
    ctx.fillStyle = '#2a2a26'; ctx.beginPath(); ctx.arc(0, 0, face * 0.12, 0, TAU); ctx.fill(); ctx.restore()
    const s = lamps.r * 5
    lampSpots(lamps).forEach(([x, y], i) => ctx.drawImage(i < (dive?.lives ?? LIVES) ? art.on : art.off, x - s / 2, y - s / 2, s, s))
    const slot = jars.w / QUESTIONS
    for (let i = 0; i < QUESTIONS; i++) {
      const got = dive?.log[i], landing = i === dive.log.length - 1 && jellies.some((jelly) => jelly.state === 'caught' && jelly.age < 1.05)
      ctx.drawImage(sea.jars[got === undefined || landing ? 'wait' : got ? 'full' : 'empty'], jars.x + slot * (i + 0.5) - art.jarW / 2, jars.y - jars.h * 0.02, art.jarW, jars.h * 0.94)
    }
  }

  return {
    fonts: [[`700 20px ${MONO}`, '0123456789+−×=? abcdefghijklmnopqrstuvwxyzDivngtoOxyep산소수심까지내려가요m,']],
    layout, step, animate, draw,
    start(level, from = 0) {
      dive = startDive(level, random); mode = 'descend'; wait = calm ? 0.4 : 2.3; depthFrom = from; depth = from; jellies = []; life = null; aim = null; held = 0; oxygen = 1; hum = 0; shake = 0
      if (view) { bakeZone(); lifeOf(creatureOf(level).id) } // 지나갈 생물도 미리 구워 문제 도중에 끊기지 않게 한다
    },
    leave() { mode = 'menu'; jellies = []; life = null },
    /** 전조등을 돌린다. 손을 떼도 잠시 그대로 비춘다. */
    look(x, y) { aim = { x, y }; held = 2.6 },
    at: (x, y) => (mode === 'play' ? jellyAt(jellies, view, x, y)?.value ?? null : null),
    lookAt(value) { const jelly = jellies.find((one) => one.value === value); if (jelly) { aim = { x: jelly.x, y: jelly.y }; held = 2.6 } },
    pick(value) {
      if (mode !== 'play') return null
      const after = choose(dive, value)
      return after === dive ? null : resolve(after, value)
    },
    showKeys(value) { showKeys = value },
    dive: () => dive,
    where: () => jellies.filter((jelly) => jelly.state === 'swim').map(({ value, x, y }) => ({ value, x, y })),
  }
}
