/** 현미경 시야를 움직이고 그리는 무대. 놀이판 좌표(반지름 200)를 둥근 접안렌즈 크기에 맞춘다. */
import { canvasOf, prefersCalm } from './arcadeStage.js'
import { createMicrobeArt } from './microbeArt.js'
import { createFoamArt } from './microbeFoam.js'
import { bakeEyepiece, bakeSkin } from './microbeSkin.js'
import { createWash, FIELD, reach } from './microbeWash.js'

const INTRO = 1.25, RINSE = 1.5, DEMO = 6
const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3

export function createMicrobeStage() {
  const art = createMicrobeArt(), foamArt = createFoamArt(), skins = new Map(), calm = prefersCalm()
  let wash = null, mode = 'demo', modeTime = 0, time = 0, scale = 1, eyepiece = null, skin = null, back = null, drops = [], hurry = 0, half = 0
  const cursor = { x: 0, y: 40, keys: false }, demo = { x: -120, y: 60, until: 0 }

  const skinOf = (part, lens) => { const key = `${part}-${lens}`; if (!skins.has(key)) skins.set(key, bakeSkin(part, lens)); return skins.get(key) }
  function load(index, next) {
    wash = createWash(index); mode = next; modeTime = 0; drops = []; hurry = 0
    skin = skinOf(wash.stage.part, wash.stage.lens)
    // 초점이 맞지 않는 뒤쪽 층: 같은 미생물을 작게 그려 키워 흐리게 만든다.
    const sharp = canvasOf(200, 200), ctx = sharp.getContext('2d')
    ctx.scale(0.5, 0.5); ctx.translate(200, 200)
    for (const germ of createWash(index).germs.filter((one) => !one.layers).slice(0, 8)) art.draw(ctx, germ, 0, 0.5, 0.8)
    back = [50, 25, 50, 100, 200].reduce((from, size) => { const to = canvasOf(size, size), brush = to.getContext('2d'); brush.imageSmoothingQuality = 'high'; brush.drawImage(from, 0, 0, size, size); return to }, sharp)
  }
  load(DEMO, 'demo')

  function burst({ x, y, r }, color) {
    if (calm) return
    const count = Math.min(7, 2 + Math.floor(r / 5))
    for (let i = 0; i < count && drops.length < 150; i++) { const way = Math.random() * Math.PI * 2, fast = 26 + Math.random() * 70; drops.push({ x: x + Math.cos(way) * r, y: y + Math.sin(way) * r, vx: Math.cos(way) * fast, vy: Math.sin(way) * fast, r: 0.8 + Math.random() * 1.9, life: 0.25 + Math.random() * 0.3, color }) }
  }
  function autoplay(dt) {
    const target = wash.germs.filter((germ) => !germ.lift && !germ.layers).sort((a, b) => reach(a, demo.x, demo.y).distance - reach(b, demo.x, demo.y).distance)[0]
    if (!target || wash.germs.length < 4) { load(DEMO, 'demo'); return }
    const wobble = target.rad + 12, tx = target.x + Math.sin(time * 9) * wobble, ty = target.y + Math.cos(time * 7) * wobble, d = Math.hypot(tx - demo.x, ty - demo.y) || 1, move = Math.min(d, 150 * dt)
    demo.x += (tx - demo.x) / d * move; demo.y += (ty - demo.y) / d * move
    if (Math.sin(time * 0.9) > -0.35) wash.drag(demo.x, demo.y); else wash.release()
  }

  return {
    start(index) { load(index, 'intro') },
    demo() { load(DEMO, 'demo') },
    wash: () => wash,
    mode: () => mode,
    press(x, y, keys = false) { cursor.x = x; cursor.y = y; cursor.keys = keys; if (mode === 'play') wash.press(x, y) },
    drag(x, y, keys = false) { cursor.x = x; cursor.y = y; cursor.keys = keys; if (mode === 'play') wash.drag(x, y) },
    aim(x, y) { cursor.x = x; cursor.y = y; cursor.keys = true },
    release() { wash.release() },
    cursor,

    layout({ width, dpr }) { scale = width / (FIELD * 2); eyepiece = bakeEyepiece(Math.round(width * dpr)) },

    step(dt) {
      modeTime += dt
      if (mode === 'intro') { if (modeTime > INTRO) { mode = 'play'; return [{ type: 'ready' }] } return [] }
      if (mode === 'demo') autoplay(dt)
      // 거품 계산은 화면이 바뀌는 만큼이면 충분해서 두 걸음에 한 번만 한다.
      half += dt
      if (half < dt * 1.5) return []
      const events = wash.step(half)
      half = 0
      for (const event of events) {
        if (event.type === 'pop') burst(event, '#ffffff')
        if (event.type === 'lifted' || event.type === 'layer') { burst(event, art.colorOf(event.kind)); burst(event, '#ffffff') }
        if (event.type === 'second') hurry = event.left <= 5 ? 1 : 0
        if (event.type === 'cleared' && mode === 'play') { mode = 'rinse'; modeTime = 0 }
        if (event.type === 'late' && mode === 'play') { mode = 'late'; modeTime = 0 }
      }
      if (mode === 'rinse') {
        const front = -FIELD * 1.25 + ease(modeTime / RINSE) * FIELD * 2.7
        for (const bubble of wash.foam) if (bubble.x < front) bubble.age = bubble.life + 1
        if (modeTime > RINSE) { mode = 'clean'; events.push({ type: 'rinsed' }) }
      }
      return mode === 'demo' ? [] : events
    },
    animate(dt) {
      time += dt
      drops = drops.filter((drop) => (drop.life -= dt) > 0)
      for (const drop of drops) { drop.x += drop.vx * dt; drop.y += drop.vy * dt; drop.vx *= 0.94; drop.vy *= 0.94 }
    },

    draw(ctx) {
      foamArt.warm(ctx)
      ctx.save(); ctx.scale(scale, scale); ctx.translate(FIELD, FIELD)
      const zoom = mode === 'intro' && !calm ? ease(modeTime / INTRO) : 1, F = FIELD
      const size = F * 2 * (mode === 'intro' && !calm ? 1.9 - 0.9 * zoom : 1)
      ctx.drawImage(skin, -size / 2, -size / 2, size, size)
      if (mode !== 'clean') {
        const drift = calm ? 0 : Math.sin(time * 0.22) * 14, fade = mode === 'rinse' ? 1 - modeTime / RINSE : 1
        ctx.globalAlpha = 0.5 * Math.max(0, fade); ctx.drawImage(back, -F * 1.1 + drift, -F * 1.1 - drift * 0.6, F * 2.2, F * 2.2); ctx.globalAlpha = 1
      }
      if (mode === 'intro') { ctx.globalAlpha = zoom; ctx.scale(0.55 + 0.45 * zoom, 0.55 + 0.45 * zoom) }
      for (const germ of wash.germs) {
        const lifting = germ.lift ? germ.lift / 0.42 : 0
        art.draw(ctx, germ, calm ? time * 0.3 : time, (mode === 'intro' ? zoom : 1) * (1 - lifting * 0.55), 1 + lifting * 0.22)
      }
      ctx.globalAlpha = 1
      foamArt.draw(ctx, wash.foam, calm ? 0 : time)
      for (const drop of drops) { ctx.fillStyle = drop.color; ctx.globalAlpha = Math.min(1, drop.life * 4); ctx.beginPath(); ctx.arc(drop.x, drop.y, drop.r, 0, 7); ctx.fill() }
      ctx.globalAlpha = 1

      if (mode === 'rinse' && !calm) {
        const front = -F * 1.25 + ease(modeTime / RINSE) * F * 2.7
        const wave = (offset, wide) => { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const y = -F + i / 24 * F * 2; ctx.lineTo(front + offset + Math.sin(y * 0.034 + time * 7 + offset) * 13 + Math.sin(y * 0.09 - time * 5) * 4, y) } for (let i = 24; i >= 0; i--) { const y = -F + i / 24 * F * 2; ctx.lineTo(front + offset - wide + Math.sin(y * 0.028 + time * 6) * 16, y) } ctx.closePath() }
        // 겹겹이 옅어지는 물살과, 물속에서 모인 가는 빛줄기.
        for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(92,196,232,0.13)'; wave(-i * 7, 40 + i * 26); ctx.fill() }
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; wave(0, 3); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.34)'; for (const [at, wide] of [[-20, 5], [-37, 2], [-61, 7], [-88, 3], [-116, 5]]) { wave(at, wide); ctx.fill() }
      }
      if (mode === 'late') { ctx.fillStyle = `rgba(255,255,255,${0.42 * Math.min(1, modeTime * 2)})`; ctx.fillRect(-F, -F, F * 2, F * 2) }
      if (cursor.keys && (mode === 'play' || mode === 'intro')) {
        const { x, y } = cursor
        ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + a * 8, y + b * 8); ctx.lineTo(x + a * 24, y + b * 24) }
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#0b3a47'; ctx.stroke()
      }
      if (hurry && mode === 'play') { ctx.beginPath(); ctx.arc(0, 0, F * 0.95, 0, 7); ctx.lineWidth = 10; ctx.strokeStyle = `rgba(255,70,70,${0.22 + 0.16 * Math.sin(time * 6)})`; ctx.stroke() }
      ctx.restore()
      ctx.drawImage(eyepiece, 0, 0, FIELD * 2 * scale, FIELD * 2 * scale)
    },
  }
}
