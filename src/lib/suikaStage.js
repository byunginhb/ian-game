/** 화면과 시간: 배치 계산, 매 프레임 그리기, 표정·과즙 같은 연출. 규칙은 suika.js가 맡는다. */
import { gameClock } from './gameClock.js'
import { localize } from './locale.js'
import { BOX, FRUITS, HOLD_Y, OVERFLOW_LIMIT, STEP, WATERMELON, clampDropX } from './suika.js'
import { SPRITE_REACH, createSprite, drawFace, juiceOf } from './suikaFruits.js'
import { LIP, POST, drawMagpie, paintCrateBack, paintCrateFront, paintLandscape } from './suikaBackdrop.js'

const TAU = Math.PI * 2
const CRATE_MARGIN = 30
const MAX_DROPS = 180
const DUSK_LEVEL = 7
const FONT = '"Yeon Sung", "Apple SD Gothic Neo", sans-serif'

/**
 * 상자가 화면 어디에 얼마나 크게 놓이는지. 간판을 위아래로 두는 배치와 양옆에 세우는 배치를 모두 재 보고
 * 상자가 더 커지는 쪽을 쓴다. 화면 분할처럼 어중간한 창에서도 상자가 사라지지 않는다.
 */
export function layoutStage(width, height) {
  const flight = 194 // 날갯짓하는 까치까지 들어가는 높이
  const fit = (wide) => {
    const spaceTop = wide ? 6 : 74, spaceBottom = wide ? 10 : 66
    const above = wide ? flight : 122 // 상자 위로 까치와 과일이 쓰는 높이
    const tall = above + BOX.height + LIP
    // 세로 배치에서 까치는 간판 높이를 나눠 쓴다. 큰 화면에선 그걸로 모자라 따로 잰다.
    const scale = Math.max(0.12, Math.min((height - spaceTop - spaceBottom) / tall, (height - spaceBottom) / (flight + BOX.height + LIP), (width - (wide ? 380 : 12)) / (BOX.width + POST * 2 + 12), 1.7))
    const slack = Math.max(0, height - spaceTop - spaceBottom - tall * scale)
    return { wide, width, height, scale, left: (width - BOX.width * scale) / 2, top: Math.max(spaceTop + slack * 0.45 + above * scale, flight * scale) }
  }
  const upright = fit(false), sideways = fit(true)
  return sideways.scale > upright.scale ? sideways : upright
}

const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width: Math.ceil(width), height: Math.ceil(height) })

export function createSuikaStage({ host, canvas, onEvent, onLayout }) {
  const ctx = canvas.getContext('2d')
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
  let layout = null, dpr = 1, region = null
  let sprites = [], icons = [], crateBack = null, crateFront = null, shadow = null
  let skies = {}, skyTime = 'day', prepaint = []
  let game = null, demo = false, frameId = null, lastTime = null, debt = 0
  let aimX = BOX.width / 2, birdX = aimX, birdSpeed = 0, facing = 1, held = 0
  let looks = new Map(), drops = [], labels = []
  let disposed = false, pointerY = HOLD_Y
  let slowUntil = 0, jolt = 0, joltSpeed = 0, warnedAt = 0, demoAt = 0

  // ── 배치와 정지 그림 ──────────────────────────────
  function makeSky(time) {
    const quality = Math.min(1.5, Math.max(1, 1100 / layout.width), window.devicePixelRatio || 1)
    const sky = canvasOf(layout.width * quality, layout.height * quality)
    sky.className = 'sk-sky'
    sky.setAttribute('aria-hidden', 'true')
    paintLandscape(sky, time, { deckTop: (layout.top + (BOX.height + LIP - 26) * layout.scale) * quality, unit: layout.scale * quality })
    return sky
  }

  function showSky(time, instant) {
    skies[time] ??= makeSky(time)
    skyTime = time
    const next = skies[time], previous = [...host.querySelectorAll('.sk-sky')].filter((sky) => sky !== next)
    if (instant || calm.matches) { previous.forEach((sky) => sky.remove()); next.style.opacity = 1; host.prepend(next); return }
    next.style.opacity = 0
    if (previous.length) previous.at(-1).after(next); else host.prepend(next)
    next.getBoundingClientRect() // 투명한 상태를 먼저 확정해야 서서히 바뀐다.
    next.style.opacity = 1
    window.setTimeout(() => { if (skyTime === time) previous.forEach((sky) => sky.remove()) }, 2600)
  }

  function resize() {
    const width = host.clientWidth, height = host.clientHeight
    if (disposed || !width || !height) return
    if (layout?.width === width && layout.height === height) return
    layout = layoutStage(width, height)
    dpr = Math.min(2, window.devicePixelRatio || 1)
    const { scale, left, top } = layout, unit = scale * dpr
    const x0 = Math.max(0, Math.floor(left - 130 * scale)), x1 = Math.min(width, Math.ceil(left + (BOX.width + 130) * scale))
    region = { x: x0, width: x1 - x0 }
    canvas.width = region.width * dpr; canvas.height = height * dpr
    Object.assign(canvas.style, { left: `${x0}px`, width: `${region.width}px`, height: `${height}px` })
    region.originX = (left - x0) * dpr; region.originY = top * dpr

    sprites = FRUITS.map((fruit, level) => createSprite(level, fruit.radius * unit))
    icons = FRUITS.map((_, level) => createSprite(level, 14.5 * unit))
    const crate = (paint) => {
      const image = canvasOf((BOX.width + CRATE_MARGIN * 2) * unit, (BOX.height + LIP + CRATE_MARGIN * 2) * unit)
      const context = image.getContext('2d')
      context.scale(unit, unit); context.translate(CRATE_MARGIN, CRATE_MARGIN)
      paint(context)
      return image
    }
    crateBack = crate(paintCrateBack); crateFront = crate(paintCrateFront)
    shadow = canvasOf(128, 128)
    const soft = shadow.getContext('2d'), blur = soft.createRadialGradient(64, 64, 34, 64, 64, 64)
    blur.addColorStop(0, 'rgba(32,62,78,0.42)'); blur.addColorStop(1, 'rgba(32,62,78,0)')
    soft.fillStyle = blur; soft.fillRect(0, 0, 128, 128)
    host.querySelectorAll('.sk-sky').forEach((sky) => sky.remove())
    skies = {}
    showSky(skyTime, true)
    // 노을과 밤은 미리 그려 둔다. 큰 과일이 태어나는 순간에 그리면 화면이 멈칫한다.
    prepaint.forEach(window.clearTimeout)
    prepaint = ['dusk', 'night'].map((time, i) => window.setTimeout(() => { skies[time] ??= makeSky(time) }, 700 + i * 700))
    onLayout(layout)
    if (game) draw() // 캔버스 크기를 바꾸면 그림이 지워진다. 일시정지 중에도 빈 상자를 보이지 않는다.
  }

  // ── 연출 ──────────────────────────────────────
  const lookOf = (fruit) => {
    if (!looks.has(fruit.id)) looks.set(fruit.id, { squash: 0, speed: 0, nx: 0, ny: 1, ouch: 0, happy: 0, awake: game.time, blink: Math.random() * 4 })
    return looks.get(fruit.id)
  }

  function splash(level, x, y, amount, power) {
    const colors = juiceOf(level)
    const count = calm.matches ? Math.ceil(amount / 4) : amount
    const fresh = Array.from({ length: count }, (_, i) => {
      const angle = Math.random() * TAU, speed = power * (0.35 + Math.random() * 0.75), from = FRUITS[level].radius * 0.7
      return { x: x + Math.cos(angle) * from, y: y + Math.sin(angle) * from, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - power * 0.45, r: 2 + Math.random() * (3 + level * 0.55), color: colors[i % colors.length], life: 0, span: 0.45 + Math.random() * 0.45 }
    })
    drops = [...drops, ...fresh].slice(-MAX_DROPS)
  }

  const say = (text, x, y, size, color, span = 0.95) => { labels = [...labels.slice(-7), { text, x: Math.max(60, Math.min(BOX.width - 60, x)), y: Math.max(26, y), size, color, span, life: 0 }] }

  function react(event) {
    if (event.type === 'hit') {
      for (const [id, sign] of [[event.a, 1], [event.b, -1]]) {
        const fruit = id && game.fruits.find((f) => f.id === id)
        if (!fruit) continue
        const look = lookOf(fruit)
        look.nx = event.nx * sign; look.ny = event.ny * sign
        look.speed += Math.min(5.5, event.speed / 190)
        look.awake = game.time
        if (event.speed > 620) look.ouch = game.time + 0.32
      }
      if (event.speed > 520 && event.level > 4) joltSpeed += event.level * 5
    } else if (event.type === 'merge') {
      const fruit = game.fruits.find((f) => f.id === event.id)
      if (fruit) Object.assign(lookOf(fruit), { happy: game.time + 1.1, speed: -5 })
      for (const f of game.fruits) if (Math.hypot(f.x - event.x, f.y - event.y) < f.r + 150) lookOf(f).awake = game.time
      splash(event.level, event.x, event.y, 12 + event.level * 3, 150 + event.level * 26)
      joltSpeed += event.level * 6
      const lift = FRUITS[event.level].radius * 0.5
      say(`+${event.points}`, event.x, event.y - lift, 25 + event.level * 2.4, '#fffdf3')
      if (event.combo > 1) say(localize(`${event.combo}연속!`, `${event.combo} in a row!`), event.x, event.y - lift - 34, 25 + Math.min(event.combo, 6) * 4, '#ffd23c', 1.15)
      if (event.level === WATERMELON) { slowUntil = game.time + 0.3; splash(event.level, event.x, event.y, 60, 620) }
      if (!demo && event.level >= DUSK_LEVEL) setTimeOfDay(event.level === WATERMELON ? 'night' : 'dusk')
    } else if (event.type === 'punch') {
      splash(WATERMELON, event.x, event.y, 110, 760)
      joltSpeed += 110; slowUntil = game.time + 0.3
      say(`+${event.points}`, event.x, event.y, 58, '#fffdf3', 1.5)
    } else if (event.type === 'reward') say(localize('흔들기 +1', 'Shake +1'), event.x, event.y + 74, 28, '#bfe7ff', 1.3)
  }

  function setTimeOfDay(time) {
    const order = ['day', 'dusk', 'night']
    if (order.indexOf(time) > order.indexOf(skyTime)) showSky(time)
  }

  function animate(dt) {
    const target = clampDropX(aimX, held)
    const before = birdX
    birdX += (target - birdX) * Math.min(1, dt * 30)
    birdSpeed += ((birdX - before) / Math.max(dt, 0.001) - birdSpeed) * Math.min(1, dt * 9)
    if (Math.abs(birdSpeed) > 45) facing = Math.sign(birdSpeed)
    joltSpeed += (-jolt * 420 - joltSpeed * 17) * dt; jolt += joltSpeed * dt
    for (const look of looks.values()) {
      look.speed += (-look.squash * 640 - look.speed * 15) * dt
      look.squash = Math.max(-0.2, Math.min(0.2, look.squash + look.speed * dt))
    }
    if (looks.size > game.fruits.length + 40) { const alive = new Set(game.fruits.map((f) => f.id)); looks = new Map([...looks].filter(([id]) => alive.has(id))) }
    drops = drops.map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, vy: p.vy + 1300 * dt, life: p.life + dt })).filter((p) => p.life < p.span)
    labels = labels.map((l) => ({ ...l, life: l.life + dt })).filter((l) => l.life < l.span)
  }

  /** 표지 뒤에서 과일이 하나씩 굴러 들어와 상자를 채운다. */
  function feedDemo() {
    if (game.time < demoAt || game.fruits.length > 13) return
    demoAt = game.time + 0.42
    game.spawn([8, 5, 9, 3, 7, 4, 6, 2, 1, 5, 0, 3, 2, 1][game.fruits.length] ?? 1, 50 + Math.random() * (BOX.width - 100), -140)
  }

  // ── 그리기 ─────────────────────────────────────
  function drawFruit(level, x, y, angle, r, mood, look, gaze) {
    const sprite = sprites[level], size = r * SPRITE_REACH
    ctx.save()
    ctx.translate(x, y)
    if (look?.squash) {
      const a = Math.atan2(look.ny, look.nx)
      ctx.rotate(a); ctx.scale(1 - look.squash, 1 + look.squash * 0.8); ctx.rotate(-a)
    }
    ctx.save(); ctx.rotate(angle); ctx.drawImage(sprite.body, -size, -size, size * 2, size * 2); ctx.restore()
    ctx.drawImage(sprite.light, -size, -size, size * 2, size * 2)
    ctx.rotate(angle); ctx.scale(r, r)
    drawFace(ctx, level, mood, gaze)
    ctx.restore()
  }

  function moodOf(fruit, look) {
    if (game.over) return 'dizzy'
    if (look.ouch > game.time) return 'ouch'
    if (look.happy > game.time) return 'happy'
    if (fruit.landedAt === null) return 'fall'
    if (game.isShaking()) return 'ouch'
    if (game.overflow > 0.25 && fruit.y - fruit.r < 150) return 'worry'
    if (Math.abs(fruit.vx) + Math.abs(fruit.vy) > 60) look.awake = game.time
    return game.time - look.awake > 9 ? 'sleep' : 'calm'
  }

  function gazeAt(fruit, x, y, angle, target, look) {
    const dx = target.x - x, dy = target.y - y, length = Math.hypot(dx, dy) || 1
    const cos = Math.cos(-angle), sin = Math.sin(-angle)
    const phase = (game.time + look.blink) % 4.2
    return { lookX: (dx * cos - dy * sin) / length, lookY: (dx * sin + dy * cos) / length, blink: phase < 0.14 ? Math.sin((phase / 0.14) * Math.PI) : 0 }
  }

  function drawGuide() {
    if (demo || game.over || !game.isReady()) return
    const x = clampDropX(birdX, held), y = game.landingY(x, held), { radius } = FRUITS[held]
    if (y < HOLD_Y + radius) return
    ctx.strokeStyle = 'rgba(38,86,104,0.42)'; ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.lineCap = 'round'
    ctx.setLineDash([1, 9])
    ctx.beginPath(); ctx.moveTo(x, Math.max(10, HOLD_Y + radius)); ctx.lineTo(x, y - radius); ctx.stroke()
    ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.arc(x, y, radius - 1, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.setLineDash([])
  }

  function drawHeld() {
    if (demo || game.over) return
    const wait = Math.max(0, game.readyAt - game.time) / 0.45 // 1 방금 놓음 → 0 준비됨
    held = game.current
    const { radius } = FRUITS[held]
    const x = birdX, hover = calm.matches ? 0 : Math.sin(game.time * 5) * 2.4
    const y = HOLD_Y + hover - Math.sin(wait * Math.PI) * 30
    const lean = Math.max(-0.3, Math.min(0.3, birdSpeed / 1500))
    ctx.save(); ctx.translate(x, y - radius * 0.96)
    drawMagpie(ctx, { flap: calm.matches ? 0.6 : game.time * (wait > 0 ? 30 : 17), lean: lean * facing, facing, blink: game.time % 3.4 < 0.12 })
    ctx.restore()
    const size = Math.min(1, (1 - wait) * 1.7)
    if (size > 0.05) drawFruit(held, x - lean * 6, y, lean * 0.7, radius * size, 'calm', null, { lookY: 0.9, blink: game.time % 3.1 < 0.11 ? 1 : 0 })
  }

  function drawOverflow() {
    if (game.overflow <= 0.05 || demo) return
    const left = 1 - Math.min(1, game.overflow / OVERFLOW_LIMIT)
    const pulse = 0.55 + 0.45 * Math.sin(game.time * 13)
    const glow = ctx.createLinearGradient(0, 0, 0, 110)
    glow.addColorStop(0, `rgba(222,38,42,${0.2 + pulse * 0.24})`); glow.addColorStop(1, 'rgba(222,38,42,0)')
    ctx.fillStyle = glow; ctx.fillRect(0, 0, BOX.width, 110)
    ctx.fillStyle = '#5a1512'; ctx.fillRect(0, -5, BOX.width, 9)
    ctx.fillStyle = '#ff4438'; ctx.fillRect((BOX.width * (1 - left)) / 2, -5, BOX.width * left, 9)
  }

  function drawLip() {
    icons.forEach((icon, level) => {
      const x = 19 + level * 38.2, y = BOX.height + LIP / 2 + 2, size = 14.5 * SPRITE_REACH
      ctx.globalAlpha = level < 5 || game.made[level] > 0 ? 1 : 0.32
      ctx.drawImage(icon.body, x - size, y - size, size * 2, size * 2)
      ctx.drawImage(icon.light, x - size, y - size, size * 2, size * 2)
    })
    ctx.globalAlpha = 1
  }

  function drawFx() {
    for (const p of drops) {
      const fade = 1 - p.life / p.span, stretch = Math.min(1.9, 1 + Math.hypot(p.vx, p.vy) / 520)
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx))
      ctx.globalAlpha = Math.min(1, fade * 2); ctx.fillStyle = p.color
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * stretch * (0.4 + fade * 0.6), (p.r / Math.sqrt(stretch)) * (0.4 + fade * 0.6), 0, 0, TAU); ctx.fill(); ctx.restore()
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'
    for (const l of labels) {
      const t = l.life / l.span, pop = Math.min(1, l.life / 0.13)
      ctx.save(); ctx.translate(l.x, l.y - (1 - (1 - t) ** 2) * 40); ctx.scale(0.5 + pop * 0.5, 0.5 + pop * 0.5); ctx.rotate(-0.05)
      ctx.globalAlpha = Math.min(1, (1 - t) * 3.2)
      ctx.font = `${l.size}px ${FONT}`
      ctx.strokeStyle = '#2b2622'; ctx.lineWidth = l.size * 0.2; ctx.strokeText(l.text, 0, 0)
      ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 0); ctx.restore()
    }
    ctx.globalAlpha = 1
  }

  function draw() {
    const unit = layout.scale * dpr, mix = Math.min(1, debt / STEP)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(unit, 0, 0, unit, region.originX, region.originY)
    ctx.save()
    if (!calm.matches) { ctx.translate(game.shakeOffset, Math.max(-6, Math.min(9, jolt))); ctx.rotate(game.shakeOffset * 0.0016) }
    // 평상에 드리운 상자 그림자
    ctx.save(); ctx.translate(BOX.width / 2 + 12, BOX.height + LIP + 1); ctx.scale(BOX.width * 0.62, 17); ctx.fillStyle = 'rgba(38,24,20,0.34)'; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore()
    const crateW = BOX.width + CRATE_MARGIN * 2, crateH = BOX.height + LIP + CRATE_MARGIN * 2
    ctx.drawImage(crateBack, -CRATE_MARGIN, -CRATE_MARGIN, crateW, crateH)
    drawOverflow()
    drawGuide()

    const placed = game.fruits.map((f) => ({ f, x: f.sx + (f.x - f.sx) * mix, y: f.sy + (f.y - f.sy) * mix, angle: f.sa + (f.angle - f.sa) * mix }))
    for (const { f, x, y } of placed) ctx.drawImage(shadow, x - f.r * 1.1, y - f.r * 1.04, f.r * 2.5, f.r * 2.5)
    const falling = placed.findLast(({ f }) => f.landedAt === null)
    const target = falling && !demo ? falling : { x: aimX, y: demo ? pointerY : HOLD_Y }
    for (const { f, x, y, angle } of placed) {
      const look = lookOf(f)
      drawFruit(f.level, x, y, angle, f.r, moodOf(f, look), look, gazeAt(f, x, y, angle, target, look))
    }
    ctx.drawImage(crateFront, -CRATE_MARGIN, -CRATE_MARGIN, crateW, crateH)
    drawLip()
    drawFx()
    ctx.restore()
    drawHeld()
  }

  function frame(time) {
    frameId = gameClock.requestAnimationFrame(frame)
    const dt = lastTime === null ? 0 : Math.min(0.05, (time - lastTime) / 1000)
    lastTime = time
    if (!game || !layout) return
    held = game.current
    debt += dt * (game.time < slowUntil && !calm.matches ? 0.3 : 1)
    while (debt >= STEP) {
      debt -= STEP
      if (demo) feedDemo()
      for (const event of game.step()) { react(event); if (!demo) onEvent(event) }
    }
    if (!demo && game.overflow > 0.3 && game.time - warnedAt > 0.75) { warnedAt = game.time; onEvent({ type: 'warn' }) }
    animate(dt)
    draw()
  }

  let settling = null
  const observer = new ResizeObserver(() => { window.clearTimeout(settling); settling = window.setTimeout(resize, 120) })
  observer.observe(host)
  resize()
  frameId = gameClock.requestAnimationFrame(frame)

  return {
    play(nextGame, { asDemo = false } = {}) {
      game = nextGame; demo = asDemo
      looks = new Map(); drops = []; labels = []
      debt = 0; slowUntil = 0; jolt = 0; joltSpeed = 0; warnedAt = 0; demoAt = 0
      aimX = BOX.width / 2; birdX = aimX
      const best = game.made.findLastIndex((count) => count > 0)
      const time = best === WATERMELON ? 'night' : best >= DUSK_LEVEL ? 'dusk' : 'day'
      if (layout && time !== skyTime) showSky(time)
    },
    aimAt(clientX, clientY) {
      if (!layout) return
      const box = host.getBoundingClientRect()
      aimX = Math.max(0, Math.min(BOX.width, (clientX - box.left - layout.left) / layout.scale))
      pointerY = (clientY - box.top - layout.top) / layout.scale
    },
    nudge(distance) { aimX = Math.max(0, Math.min(BOX.width, clampDropX(aimX, held) + distance)) },
    aim: () => aimX,
    dispose() {
      disposed = true
      window.clearTimeout(settling)
      prepaint.forEach(window.clearTimeout)
      gameClock.cancelAnimationFrame(frameId)
      observer.disconnect()
      host.querySelectorAll('.sk-sky').forEach((sky) => sky.remove())
    },
  }
}
