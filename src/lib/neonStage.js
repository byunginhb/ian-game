/** 네온 거리 무대. 거리 지도와 가게 한 채를 같은 부품으로 그리고, 젖은 길에 통째로 비춘다. */
import { canvasOf, prefersCalm, seeded } from './arcadeStage.js'
import { bakeRoad, bakeShopParts, bakeSky, bakeTile, drawPerson, drawShop } from './neonStreet.js'
import { localize } from './locale.js'
import { SHOPS } from './neonWords.js'

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value))
/** 켜질 때 한 번 번쩍, 꺼졌다가 자리 잡는다. 1초에 두 번을 넘지 않는다. */
const strike = (age, calm) => (calm || age >= 0.3 ? 1 : age < 0.07 ? 0.85 : 0.05)
const STREET_LEAD = 20

export function createNeonStage() {
  const random = seeded(2024), queue = []
  let size = { width: 0, height: 0, dpr: 1 }, view = null, calm = false
  let mode = 'street', index = 0, stars = SHOPS.map(() => 0), next = 0, camera = 0
  let sky = null, road = null, scene = null, horizon = 0, street = null, parts = null, tiles = new Map(), roadTop = -1
  let time = 0, picture = 0, letters = [], reveal = false, won = null, blackout = 9, sparks = [], rainDebt = 0
  let drops = [], ripples = [], drawn = ''

  const warmth = () => stars.filter(Boolean).length / SHOPS.length

  function shopBox() {
    const area = view ?? { x: 0, y: 0, w: size.width, h: size.height * 0.62 }
    const ground = area.y + area.h * 0.82, H = ground - area.y - 6, W = Math.min(area.w - 10, H * 1.45, 780)
    return { W: Math.round(W), H: Math.round(H), x: Math.round(area.x + (area.w - W) / 2), ground: Math.round(ground) }
  }
  function setHorizon(y) {
    horizon = y; drawn = ''
    if (scene?.width !== Math.ceil(size.width * size.dpr) || scene?.height !== Math.ceil(y * size.dpr)) scene = canvasOf(size.width * size.dpr, y * size.dpr)
    if (roadTop !== y) { road = bakeRoad(size.width, size.height - y, size.dpr); roadTop = y; sky = null }
    sky ??= bakeSky(size.width + 160, y, warmth(), Math.min(1, size.dpr))
  }
  function tile(i, W, H) {
    const busy = mode === 'street' && i === next, key = `${i}/${stars[i] > 0}/${busy}/${W}/${H}`
    if (!tiles.has(key)) {
      if (tiles.size > 18) tiles.delete(tiles.keys().next().value)
      tiles.set(key, bakeTile(i, W, H, size.dpr, stars[i] > 0, !busy))
    }
    return tiles.get(key)
  }

  function prepare() {
    if (!size.width) return
    if (mode === 'street') { setHorizon(street.ground); parts = null; return }
    const at = shopBox()
    setHorizon(at.ground)
    if (!parts || parts.index !== index || parts.W !== at.W || parts.H !== at.H) parts = { ...bakeShopParts(index, at.W, at.H, size.dpr, calm), index }
    Object.assign(parts, at)
  }

  const visible = (extra = 0) => [Math.max(0, Math.floor((camera - STREET_LEAD) / street.pitch) - 1 - extra), Math.min(SHOPS.length - 1, Math.ceil((camera + size.width - STREET_LEAD) / street.pitch) + extra)]
  /** 곧 보일 것을 한 프레임에 하나씩 미리 굽는다. */
  function warmUp() {
    if (mode === 'shop') { parts.warm.shift()?.(); return }
    const [first, last] = visible(2), before = tiles.size
    for (let i = last; i >= first && tiles.size === before; i--) tile(i, street.W, street.H)
  }

  function drawStreet(ctx, wave) {
    const { pitch, W, H } = street, [first, last] = visible()
    const each = (draw) => { for (let i = first; i <= last; i++) draw(i, STREET_LEAD + i * pitch - camera) }
    // 켜진 가게를 나중에 그려 빛이 옆 건물로 번지게 한다.
    for (const lit of [false, true]) each((i, x) => { if (stars[i] > 0 === lit) { const t = tile(i, W, H); ctx.drawImage(t.canvas, x - t.pad, horizon - H - t.pad, t.w, t.h) } })
    if (next >= 0) drawWorker(ctx, STREET_LEAD + next * pitch - camera, W, H, wave)
  }

  /** 다음에 고칠 가게 앞의 사다리와 작업등 */
  function drawWorker(ctx, x, W, H, wave) {
    if (x > size.width || x + W < 0) return
    const foot = x + W * 0.2, top = horizon - H * 0.5
    ctx.save(); ctx.globalCompositeOperation = 'lighter'
    const beam = ctx.createLinearGradient(0, horizon, 0, horizon - H)
    beam.addColorStop(0, '#ffe9b078'); beam.addColorStop(1, '#ffe9b000')
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(x + W * 0.8, horizon - H * 0.03); ctx.lineTo(x + W * 0.02, horizon - H); ctx.lineTo(x + W * 0.98, horizon - H); ctx.closePath(); ctx.fill(); ctx.restore()
    ctx.strokeStyle = '#ffb020'; ctx.lineWidth = Math.max(2, H * 0.009); ctx.beginPath()
    for (const side of [0, W * 0.12]) { ctx.moveTo(foot + side, horizon); ctx.lineTo(foot + side + W * 0.1, top) }
    for (let i = 1; i < 9; i++) { const y = horizon - (horizon - top) * i / 9, dx = W * 0.1 * i / 9; ctx.moveTo(foot + dx, y); ctx.lineTo(foot + dx + W * 0.12, y) }
    ctx.stroke()
    drawPerson(ctx, x + W * 0.56, horizon, H * 0.2, '#ffcf33', wave, 0)
    ctx.fillStyle = '#ffcf33'; ctx.fillRect(x + W * 0.56 - H * 0.03, horizon - H * 0.2, H * 0.06, H * 0.014)
    ctx.fillStyle = '#ffb020'; ctx.fillRect(x + W * 0.77, horizon - H * 0.045, W * 0.07, H * 0.045)
  }

  function shopLevels() {
    const dim = blackout < 0.8 ? 1 - Math.sin(Math.PI * blackout / 0.8) * (calm ? 0.4 : 0.8) : 1
    return {
      dim, picture: strike(picture, calm) * dim, letters: letters.map((age) => (age === null ? 0 : strike(age, calm) * (reveal ? 0.75 : dim))),
      all: won === null ? 0 : calm ? 1 : clamp((won - 0.55) / 0.12), open: won === null ? 0 : calm ? 1 : clamp((won - 0.7) / 0.9) ** 0.7,
      wave: calm || won === null ? 0.5 : Math.round(Math.sin(time * 6) * 2) / 2,
    }
  }
  function drawShopView(ctx, { dim, ...levels }) {
    const { W, H, x } = parts
    for (const i of [index - 1, index + 1]) if (SHOPS[i] && x > 14) { const t = tile(i, W, H); ctx.drawImage(t.canvas, x + (i - index) * W - t.pad, horizon - H - t.pad, t.w, t.h) }
    ctx.save(); ctx.translate(x, horizon - H)
    drawShop(ctx, index, parts, { ...levels, reveal })
    ctx.restore()
    if (dim < 1 || reveal) { ctx.fillStyle = `rgb(4 3 12 / ${reveal ? 0.35 : (1 - dim) * 0.75})`; ctx.fillRect(0, 0, size.width, horizon) }
  }

  function drawReflection(ctx) {
    const depth = size.height - horizon, seen = Math.min(depth, 150, mode === 'shop' && view ? view.y + view.h - horizon : 150), tall = mode === 'street' ? street.H : parts.H, squeeze = Math.min(5, tall * 0.96 / seen), s = size.dpr
    ctx.fillStyle = '#07060f'; ctx.fillRect(0, horizon, size.width, depth)
    ctx.globalAlpha = 0.95
    for (let d = 0; d < seen; d += 3) {
      const from = horizon - (d + 3) * squeeze
      if (from < 0) break
      const sway = calm ? 0 : Math.sin(d * 0.21 + time * 2.1) * (0.6 + d * 0.028) + Math.sin(d * 0.53 - time * 3.3) * (0.3 + d * 0.012)
      ctx.drawImage(scene, 0, Math.floor(from * s), scene.width, Math.ceil(3 * squeeze * s), sway, horizon + d, size.width, 3.4)
    }
    ctx.globalAlpha = 1
    ctx.drawImage(road.canvas, 0, horizon, road.w, road.h)
  }

  function drawRain(ctx) {
    ctx.strokeStyle = '#c9d8ff3d'; ctx.lineWidth = 1.1; ctx.beginPath()
    for (const drop of drops) { ctx.moveTo(drop.x, drop.y); ctx.lineTo(drop.x - drop.length * 0.12, drop.y + drop.length) }
    ctx.stroke()
    ctx.strokeStyle = '#d5e2ff'; ctx.lineWidth = 1
    for (const ring of ripples) { const r = 3 + ring.age * 22; ctx.globalAlpha = 0.4 * (1 - ring.age / 0.6); ctx.beginPath(); ctx.ellipse(ring.x, ring.y, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke() }
    ctx.globalAlpha = 1
    if (sparks.length) {
      ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath()
      for (const p of sparks) { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03) }
      ctx.stroke()
    }
  }

  return {
    fonts: [['24px Gugi', localize('수리 중', 'FIXING')]],
    layout({ width, height, dpr }) {
      size = { width, height, dpr }; calm = prefersCalm()
      const low = height < 480, H = Math.round(Math.min(height * (low ? 0.6 : 0.56), 580)), W = Math.round(H * (low ? 0.9 : width < 700 ? 0.53 : 0.62))
      street = { W, H, pitch: W, ground: Math.round(height * (low ? 0.8 : 0.84)) }
      tiles = new Map(); parts = null; road = null; sky = null; roadTop = -1; scene = null
      drops = Array.from({ length: calm ? 26 : Math.round(Math.min(130, width * height / 4200)) }, () => ({ x: random() * width * 1.1, y: random() * height, length: 10 + random() * 16, speed: 620 + random() * 380 }))
      prepare()
      queue.push({ type: 'street', pitch: W, top: street.ground - H, height: H, lead: STREET_LEAD, ground: street.ground })
    },
    step(dt) {
      time += dt; picture += dt; blackout += dt
      if (won !== null) won += dt
      for (let i = 0; i < letters.length; i++) if (letters[i] !== null) letters[i] += dt
      if (!calm) for (const drop of drops) {
        drop.y += drop.speed * dt; drop.x -= drop.speed * 0.12 * dt
        if (drop.y > size.height) { drop.y = -30 - random() * 60; drop.x = random() * size.width * 1.12 }
      }
      if (!calm && random() < dt * 14) ripples.push({ x: random() * size.width, y: horizon + 8 + random() ** 1.5 * (size.height - horizon - 8), age: 0 })
      for (const ring of ripples) ring.age += dt
      if (ripples[0]?.age > 0.6) ripples.shift()
      for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt }
      if (sparks.length) sparks = sparks.filter((p) => p.life > 0)
      rainDebt += dt
      if (rainDebt > 0.45) { rainDebt = 0; queue.push({ type: 'rain' }) }
      return queue.length ? queue.splice(0) : queue
    },
    draw(ctx) {
      if (!scene) return
      // 움직인 것이 있을 때만 장면을 다시 그린다. 물결과 비는 그 위에 매번 얹는다.
      const wave = calm ? 0 : Math.round(Math.sin(time * 3) * 2) / 2, levels = mode === 'shop' ? shopLevels() : null
      const now = levels ? JSON.stringify([levels, reveal]) : `${camera}/${wave}`
      if (now !== drawn) {
        drawn = now
        const s = scene.getContext('2d')
        s.setTransform(size.dpr, 0, 0, size.dpr, 0, 0)
        s.drawImage(sky.canvas, -(mode === 'street' ? Math.min(150, camera * 0.02) : 60), 0, sky.w, sky.h)
        if (levels) drawShopView(s, levels); else drawStreet(s, wave)
      }
      warmUp()
      ctx.drawImage(scene, 0, 0, size.width, horizon)
      drawReflection(ctx); drawRain(ctx)
    },
    setStars(values) { stars = values; next = values.findIndex((value) => !value); sky = null; if (size.width) prepare() },
    scrollTo(x) { camera = x },
    showStreet() { mode = 'street'; won = null; reveal = false; sparks = []; prepare() },
    openShop(i) { mode = 'shop'; index = i; letters = [...SHOPS[i].word].map(() => null); picture = 0; won = null; reveal = false; blackout = 9; sparks = []; prepare() },
    /** 조작판이 차지하고 남은 자리. 가게는 이 안에 들어간다. */
    setView(area) { view = area; if (mode === 'shop') prepare() },
    light(slots) { for (const i of slots) letters[i] = 0 },
    win() { won = 0 },
    blow() {
      blackout = 0
      if (calm || !parts) return
      const { sign } = parts.frame, x = parts.x + sign.x + sign.w * (0.2 + random() * 0.6), y = horizon - parts.H + sign.y
      for (let i = 0; i < 16; i++) sparks.push({ x, y, vx: (random() - 0.5) * 420, vy: -120 - random() * 260, life: 0.35 + random() * 0.4 })
    },
    lose() { reveal = true },
  }
}
