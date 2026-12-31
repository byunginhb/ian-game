/** 초콜릿 바다 위의 케이크 전장. 규칙(conquest.js)의 상태를 받아 그리기만 한다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { containsPoint, marchingSoldiers } from './conquest.js'
import { bakeCake, bakeSea, flowInto, flowTimes, pourGlaze, slicePath, spongeSprite, WALL } from './dessertBake.js'
import { crumbSprites, digitSprites, heroSprite, plaqueSprite, SHELVES, soldierSprites, toppingSprite } from './dessertToppings.js'

const FLOW = 1.15, GRID = 10, TAU = Math.PI * 2, HERO = 66, CREAM = '#fff6e2'
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2

/** 장식을 숫자판과 영웅에 가리지 않는 자리에 놓는다. */
export function toppingSpots(land, seed, want) {
  const random = seeded(seed * 131 + 7), xs = land.polygon.map(([x]) => x), ys = land.polygon.map(([, y]) => y), left = Math.min(...xs), top = Math.min(...ys), spots = []
  const clear = (x, y) => Array.from({ length: 8 }, (_, i) => i / 8 * TAU).every((a) => containsPoint(land.polygon, { x: x + Math.cos(a) * 15, y: y + Math.sin(a) * 13 }))
  for (let n = 0; n < 160 && spots.length < want; n++) {
    const x = left + random() * (Math.max(...xs) - left), y = top + random() * (Math.max(...ys) - top)
    if (Math.abs(x - land.x) < 42 && y > land.y - 80 && y < land.y + 54) continue
    if (clear(x, y) && spots.every((one) => Math.hypot(one.x - x, one.y - y) > 27)) spots.push({ x, y })
  }
  return spots.sort((a, b) => a.y - b.y)
}

export function createDessertStage({ canvas, images, calm = false, font = 'Sunflower, sans-serif' }) {
  const sea = bakeSea(320)
  let ctx = canvas.getContext('2d', { alpha: false }), width = 0, height = 0, dpr = 1, k = 1, ox = 0, oy = 0, art = null, backdrop = null, board = null, glows = [], lands = [], order = [], queue = [], clock = 0, ground = null, world = null, stale = true

  const box = (land) => { const xs = land.polygon.map(([x]) => x), ys = land.polygon.map(([, y]) => y), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y } }
  const scale = () => Math.min(1.8, Math.max(0.7, k * dpr))

  function setWorld(next) {
    world = next; clock = 0
    const shelf = SHELVES[Math.floor((next.config.level - 1) / 5) % SHELVES.length]
    lands = next.territories.map((land) => ({ id: land.id, x: land.x, y: land.y, owner: land.owner, path: slicePath(land.polygon), box: box(land), spots: toppingSpots(land, land.id + next.config.level * 40, 2).map((spot, i) => ({ ...spot, name: shelf[(land.id + i) % shelf.length] })), crown: shelf[land.id % shelf.length], bake: null, face: null, flow: null, pop: 0, shake: 0, bump: 0, troops: land.troops }))
    order = [...lands].sort((a, b) => a.y - b.y)
    // 병사가 케이크 위에 있는지 바다에 있는지 빠르게 알아보는 격자
    ground = { w: Math.ceil(next.width / GRID), cells: new Uint8Array(Math.ceil(next.width / GRID) * Math.ceil(next.height / GRID)) }
    for (let i = 0; i < ground.cells.length; i++) { const point = { x: (i % ground.w + 0.5) * GRID, y: (Math.floor(i / ground.w) + 0.5) * GRID }; ground.cells[i] = next.territories.some((land) => containsPoint(land.polygon, point)) ? 1 : 0 }
    if (width) rebuild()
  }

  function layout(next) {
    ({ width, height, dpr, k, x: ox, y: oy } = next)
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr)
    if (world) rebuild()
  }

  function rebuild() {
    const sprite = Math.max(1, k * dpr)
    art = {
      sprite, heroes: [], soldiers: [],
      plaques: [-1, 0, 1, 2, 3, 4, 5].map((team) => plaqueSprite(team, sprite, team === world.player)), digits: digitSprites(sprite, font), crumbs: crumbSprites(sprite),
      toppings: Object.fromEntries([...new Set(SHELVES.flat())].map((name) => [name, toppingSprite(name, sprite)])), dot: dollop(sprite), fork: fork(sprite), wake: wake(sprite), glint: glint(sprite), gleam: gleam(sprite),
    }
    dressHeroes(); paintBackdrop()
    // 배율이 바뀐 케이크만 다시 굽는다. 새로 구워질 때까지 옛 케이크를 늘려 그려 깜박이지 않게 한다.
    queue = order.filter((land) => land.bake?.scale !== scale()); bakeSome(calm ? 1e9 : 0)
  }

  /** 영웅 그림은 늦게 도착할 수 있다. 그동안은 비스킷만 떠다닌다. */
  function dressHeroes() {
    if (!art) return
    art.heroes = images.map((image, team) => (image?.naturalWidth ? heroSprite(image, team, HERO * art.sprite) : null))
    art.soldiers = art.heroes.map((hero, team) => soldierSprites(hero, team, art.sprite))
  }

  function paintBackdrop() {
    const tile = Math.round(430 * k * dpr), w = canvas.width, h = canvas.height, base = canvasOf(tile, tile)
    base.getContext('2d').drawImage(sea[0], 0, 0, tile, tile)
    base.getContext('2d').globalAlpha = 0.7; base.getContext('2d').drawImage(sea[1], 0, 0, tile, tile)
    backdrop = canvasOf(w, h); board = canvasOf(w, h)
    const c = backdrop.getContext('2d', { alpha: false })
    for (let x = 0; x < w; x += tile) for (let y = 0; y < h; y += tile) c.drawImage(base, x, y)
    // 진열장 조명은 왼쪽 위에서 따뜻하게 내려온다.
    const lamp = c.createRadialGradient(w * 0.34, h * 0.16, 0, w * 0.45, h * 0.4, Math.max(w, h) * 0.78)
    lamp.addColorStop(0, '#ffb05a2e'); lamp.addColorStop(0.45, '#a24f1c12'); lamp.addColorStop(1, '#0a0302a6'); c.fillStyle = lamp; c.fillRect(0, 0, w, h)
    // 케이크가 잠긴 자리의 그늘과 물결 띠
    for (const [blur, color, spread, grow] of [[26, '#0c0302', 0.9, 3], [0, '#8d5330', 0.34, 11], [0, '#1c0b06', 0.8, 7]]) for (const land of lands) {
      c.save(); c.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, (oy + (WALL - 2) * k) * dpr); c.globalAlpha = spread; c.fillStyle = color; c.strokeStyle = color; c.lineWidth = grow; c.lineJoin = 'round'
      if (blur) { c.shadowColor = color; c.shadowBlur = blur * k * dpr; c.shadowOffsetY = 7 * k * dpr }
      c.fill(land.path); c.stroke(land.path); c.restore()
    }
    // 바다 위에서 천천히 밝아졌다 사라지는 윤기 자리
    const random = seeded(5); glows = []
    for (let n = 0; n < 200 && glows.length < 16; n++) { const x = (random() * width - ox) / k, y = (random() * height - oy) / k; if (!onCake(x, y) && !onCake(x + 24, y) && !onCake(x - 24, y) && !onCake(x, y - 34)) glows.push({ x, y, at: random() * TAU, size: 0.7 + random() * 0.8 }) }
    stale = true
  }

  function bakeLand(land) {
    const s = scale(), bake = bakeCake({ scale: s, seed: land.id + 1, box: land.box, tone: (land.id % 3) * 0.3, shape(c) { c.fill(land.path); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(land.path) } })
    land.bake = bake; land.face = spongeSprite(bake); stale = true
    if (land.owner >= 0) { const coat = canvasOf(bake.w, bake.h); coat.getContext('2d').putImageData(new ImageData(pourGlaze(bake, land.owner), bake.w, bake.h), 0, 0); land.face.getContext('2d').drawImage(coat, 0, 0) }
  }
  function bakeSome(budget) {
    const until = performance.now() + budget
    do {
      const next = queue.findIndex((land) => !land.flow) // 글레이즈가 흐르는 중이면 다 덮인 뒤에 굽는다.
      if (next < 0) return
      bakeLand(queue.splice(next, 1)[0])
    } while (performance.now() < until)
  }

  /** 섬의 주인이 바뀌었다. from은 공격해 온 자리. */
  function capture(id, owner, from) {
    const land = lands[id]
    if (land.flow) settle(land)
    land.owner = owner; land.bump = 1
    if (!land.bake) return
    const { bake } = land, coat = canvasOf(bake.w, bake.h)
    land.flow = { t: 0, coat, ctx: coat.getContext('2d'), color: pourGlaze(bake, owner), times: flowTimes(bake, { x: land.x - from.x, y: land.y - from.y }), frame: new ImageData(bake.w, bake.h) }
    if (calm) settle(land)
  }
  function settle(land) {
    const { flow } = land
    flow.ctx.putImageData(new ImageData(flow.color, land.bake.w, land.bake.h), 0, 0); land.face.getContext('2d').drawImage(flow.coat, 0, 0); land.flow = null; stale = true
  }

  const put = (sprite, x, y, size = 1) => { const w = sprite.width / art.sprite * size, h = sprite.height / art.sprite * size; ctx.drawImage(sprite, x - w / 2, y - h, w, h) }

  const toMap = () => ctx.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr)
  const touches = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h + WALL && b.y < a.y + a.h + WALL

  function drawLand(land, raise = 0, still = false) {
    if (!land.face) return
    const { bake } = land, grow = still || calm ? 1 : land.pop < 1 ? Math.max(0.01, back(land.pop)) : 1 + Math.sin(land.bump * Math.PI) * 0.035
    const sway = !still && land.shake > 0 ? Math.sin(land.shake * 30) * 7 * land.shake : 0
    ctx.save(); ctx.translate(land.x + sway, land.y - raise); ctx.scale(grow, grow); ctx.translate(-land.x, -land.y)
    const w = bake.w / bake.scale, h = bake.h / bake.scale
    ctx.drawImage(land.face, bake.x, bake.y, w, h)
    if (land.flow && !still) ctx.drawImage(land.flow.coat, bake.x, bake.y, w, h)
    for (const spot of land.spots) put(art.toppings[spot.name], spot.x, spot.y + 20, 1.15)
    ctx.restore()
  }
  function drawGuard(land, raise = 0) {
    if (land.pop < 0.6) return
    const sway = land.shake > 0 ? Math.sin(land.shake * 30) * 7 * land.shake : 0, x = land.x + sway, bob = calm ? 0 : Math.abs(Math.sin(clock * 2.2 + land.id * 1.7)) * 2.4
    const hero = art.heroes[land.owner]
    if (land.owner < 0) { put(art.toppings[land.crown], x, land.y + 12 - raise, 1.7); return }
    if (!hero || (land.flow && land.flow.t < 0.5)) return
    ctx.fillStyle = '#1d0a0455'; ctx.beginPath(); ctx.ellipse(x + 2, land.y + 5 - raise, 21, 7, 0, 0, TAU); ctx.fill()
    put(hero, x, land.y + 9 - raise - bob - (land.flow ? (1 - land.flow.t) * 26 : 0))
  }
  function drawBadge(land, troops, raise = 0) {
    if (land.pop < 0.6) return
    const sway = land.shake > 0 ? Math.sin(land.shake * 30) * 7 * land.shake : 0, x = land.x + sway, y = land.y + 19.5 - raise, plaque = art.plaques[land.owner + 1]
    ctx.drawImage(plaque, x - 32, y - 18, 64, 38)
    const text = land.owner < 0 ? art.digits.cocoa : art.digits.cream, size = troops > 99 ? 3 : troops > 9 ? 2 : 1, wide = 13.4
    for (let i = 0, rest = troops; i < size; i++, rest = Math.floor(rest / 10)) ctx.drawImage(text[rest % 10], x + ((size - 1) / 2 - i) * wide - 8.5, y - 13.5, 17, 27)
  }

  function drawMarch(time) {
    for (const fleet of world.fleets) {
      const sprites = art.soldiers[fleet.owner], target = world.territories[fleet.toId], soldiers = marchingSoldiers(fleet, target, time)
      if (!soldiers.length) continue
      const angle = Math.atan2(target.y - fleet.y, target.x - fleet.x)
      for (let i = 0, wave = -1, n = 0, sx = 0, sy = 0; i <= soldiers.length; i++) {
        const one = soldiers[i]
        if (!one || one.wave !== wave) {
          if (n && !onCake(sx / n, sy / n)) { ctx.save(); ctx.translate(sx / n, sy / n + 3); ctx.rotate(angle); ctx.drawImage(art.wake, -58, -48 - n * 2, 60, 96 + n * 4); ctx.restore() }
          if (!one) break
          wave = one.wave; n = 0; sx = 0; sy = 0
        }
        n++; sx += one.x; sy += one.y
      }
      for (const one of soldiers) {
        const cake = onCake(one.x, one.y), hop = calm ? 0 : cake ? Math.abs(Math.sin(time * 9 + one.id * 1.3)) * 5 : Math.sin(time * 4 + one.id) * 1.2
        ctx.drawImage(cake ? sprites.walk : sprites.boat, one.x - 17, one.y - 25 - hop, 34, 42)
      }
    }
  }
  const onCake = (x, y) => x >= 0 && x < ground.w * GRID && ground.cells[Math.floor(y / GRID) * ground.w + Math.floor(x / GRID)] === 1

  function drawClashes(time) {
    for (const clash of world.clashes) {
      const t = (time - clash.time) / 0.36
      if (t < 0 || t > 1) continue
      ctx.globalAlpha = 1 - t * t
      ctx.drawImage(art.glint, clash.x - 20 - t * 8, clash.y - 30 - t * 8, 40 + t * 16, 40 + t * 16)
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + clash.time, r = 5 + t * 24; ctx.drawImage(art.crumbs[i], clash.x + Math.cos(a) * r - 4.5, clash.y - 12 + Math.sin(a) * r * 0.7 - 14 * t + 24 * t * t, 9, 9) }
    }
    ctx.globalAlpha = 1
  }

  /** 출발 섬에서 손가락까지 생크림을 짜서 길을 그리고, 끝에 포크를 꽂는다. */
  function drawAim(from, to) {
    const mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - 34, long = Math.hypot(to.x - from.x, to.y - from.y), count = Math.max(2, Math.floor(long / 19)), slide = calm ? 0 : (clock * 1.6) % 1
    for (let i = 0; i < count; i++) {
      const t = (i + slide) / count, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t
      ctx.drawImage(art.dot, from.x * a + mx * b + to.x * c - 11, from.y * a + my * b + to.y * c - 11, 22, 22)
    }
    ctx.save(); ctx.translate(to.x, to.y - 4); ctx.rotate(Math.atan2(to.y - my, to.x - mx) - Math.PI / 2); ctx.drawImage(art.fork, -17, -66, 34, 74); ctx.restore()
  }
  function outline(land, color, raise, wide) {
    ctx.save(); ctx.translate(0, -raise); ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a0f05'; ctx.lineWidth = wide + 4; ctx.stroke(land.path); ctx.strokeStyle = color; ctx.lineWidth = wide; ctx.stroke(land.path); ctx.restore()
  }

  /** ui: { source, drag: { x, y, target } | null, focus } */
  function frame(dt, next, time, ui) {
    world = next; clock += dt
    if (!width || !art) return
    bakeSome(9)
    let moving = false
    for (const land of order) {
      const now = world.territories[land.id]
      if (land.face && land.pop < 1) { land.pop = calm ? 1 : Math.min(1, land.pop + dt / 0.38); if (land.pop === 1) stale = true }
      if (now.troops > land.troops + 1.8) land.bump = 1
      land.troops = now.troops; land.shake = Math.max(0, land.shake - dt * 1.9); land.bump = calm ? 0 : Math.max(0, land.bump - dt * 4)
      if (land.flow) { land.flow.t += dt / FLOW; if (land.flow.t >= 1) settle(land); else { flowInto(land.flow.frame, land.flow.color, land.flow.times, land.flow.t); land.flow.ctx.putImageData(land.flow.frame, 0, 0) } }
      land.live = land.flow !== null || land.pop < 1 || land.shake > 0 || land.bump > 0
      moving ||= land.live
    }
    if (stale) {
      // 가만히 있는 섬은 바다와 한 장으로 합쳐 두고, 움직이는 섬과 그 앞을 가리는 섬만 다시 그린다.
      const c = ctx; ctx = board.getContext('2d', { alpha: false }); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(backdrop, 0, 0); toMap()
      for (const land of order) if (land.pop === 1) drawLand(land, 0, true)
      ctx = c; stale = false
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(board, 0, 0); toMap()
    if (!calm) for (const glow of glows) { const light = Math.sin(clock * 0.8 + glow.at); if (light > 0) { ctx.globalAlpha = light * 0.5; ctx.drawImage(art.gleam, glow.x - 40 * glow.size + Math.sin(clock * 0.3 + glow.at) * 14, glow.y - 12 * glow.size, 80 * glow.size, 24 * glow.size) } }
    ctx.globalAlpha = 1
    if (moving) for (let i = 0; i < order.length; i++) {
      const land = order[i]
      for (let n = 0; n < i && !land.live; n++) if (order[n].live && touches(order[n].box, land.box)) land.live = true
      if (land.live) drawLand(land)
    }
    const source = lands[ui.source], target = ui.drag ? lands[ui.drag.target] : null, picked = source && source.face
    if (!picked) for (const land of order) drawGuard(land)
    drawMarch(time)
    if (picked) {
      // 끄는 동안 다른 섬은 어둡게 물러나고 출발·도착 섬만 떠오른다.
      for (const land of order) if (land !== source && land !== target) drawGuard(land)
      ctx.fillStyle = ui.drag ? '#1204016e' : '#12040133'; ctx.fillRect(-ox / k, -oy / k, width / k, height / k)
      const pulse = calm ? 0 : Math.sin(clock * 9) * 1.5
      const pair = target ? [source, target].sort((a, b) => a.y - b.y) : [source]
      for (const land of pair) { outline(land, land === target ? '#ffd34d' : CREAM, 8, 9 + (land === target ? pulse : 0)); drawLand(land, 8) }
      for (const land of pair) drawGuard(land, 8)
      if (ui.drag) drawAim({ x: source.x, y: source.y - 14 }, target ? { x: target.x, y: target.y - 10 } : ui.drag)
    }
    drawClashes(time)
    for (const land of order) drawBadge(land, Math.floor(world.territories[land.id].troops), picked && (land === source || land === target) ? 8 : 0)
  }

  return { setWorld, layout, frame, capture, dressHeroes, refuse(id) { if (lands[id].shake <= 0) lands[id].shake = 1 }, get ready() { return queue.length === 0 } }
}

function dollop(scale) {
  const canvas = canvasOf(24 * scale, 24 * scale), c = canvas.getContext('2d'); c.scale(scale, scale)
  c.fillStyle = '#1d0a0480'; c.beginPath(); c.arc(13, 14, 9, 0, TAU); c.fill()
  const fill = c.createRadialGradient(9, 8, 1, 12, 12, 10); fill.addColorStop(0, '#ffffff'); fill.addColorStop(0.6, '#fff0d4'); fill.addColorStop(1, '#d2a671'); c.fillStyle = fill
  c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 8.4 + Math.cos(a * 7) * 0.9; c.lineTo(12 + Math.cos(a) * r, 12 + Math.sin(a) * r) } c.fill()
  c.fillStyle = '#fff'; c.beginPath(); c.arc(11.4, 10.6, 3, 0, TAU); c.fill()
  return canvas
}
function fork(scale) {
  const canvas = canvasOf(34 * scale, 74 * scale), c = canvas.getContext('2d'); c.scale(scale, scale); c.lineCap = 'round'
  const shape = () => { c.beginPath(); for (const x of [8, 14, 20, 26]) { c.moveTo(x, 70); c.lineTo(x, 54) } c.moveTo(8, 54); c.quadraticCurveTo(8, 44, 17, 43); c.quadraticCurveTo(26, 44, 26, 54); c.moveTo(17, 43); c.lineTo(17, 5) }
  c.strokeStyle = '#1d0a04'; c.lineWidth = 7.5; shape(); c.stroke()
  const steel = c.createLinearGradient(5, 0, 29, 0); steel.addColorStop(0, '#fffdf8'); steel.addColorStop(0.45, '#d9d3cb'); steel.addColorStop(0.6, '#8f867d'); steel.addColorStop(1, '#f7f2ea'); c.strokeStyle = steel; c.lineWidth = 4; shape(); c.stroke()
  return canvas
}
function wake(scale) {
  const canvas = canvasOf(60 * scale, 100 * scale), c = canvas.getContext('2d'); c.scale(scale, scale); c.lineCap = 'round'
  for (const [x, wide, alpha] of [[50, 42, 0.5], [32, 46, 0.32], [15, 49, 0.17]]) { c.strokeStyle = `rgba(214,146,98,${alpha})`; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 11, 50 - wide); c.quadraticCurveTo(x + 7, 50, x - 11, 50 + wide); c.stroke() }
  return canvas
}
function gleam(scale) {
  const canvas = canvasOf(80 * scale, 24 * scale), c = canvas.getContext('2d'); c.scale(80 * scale / 80, 24 * scale / 80)
  const fill = c.createRadialGradient(40, 40, 0, 40, 40, 40); fill.addColorStop(0, '#ffd9a8d0'); fill.addColorStop(0.4, '#d99a6470'); fill.addColorStop(1, '#8a4b2a00'); c.fillStyle = fill; c.fillRect(0, 0, 80, 80)
  return canvas
}
function glint(scale) {
  const canvas = canvasOf(40 * scale, 40 * scale), c = canvas.getContext('2d'); c.scale(scale, scale); c.translate(20, 20)
  const fill = c.createRadialGradient(0, 0, 1, 0, 0, 19); fill.addColorStop(0, '#fffdf0'); fill.addColorStop(0.35, '#ffdc8ccc'); fill.addColorStop(1, '#ffb84a00'); c.fillStyle = fill; c.beginPath()
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 9 : 19; c.lineTo(Math.cos(a) * r, Math.sin(a) * r) } c.fill()
  return canvas
}
