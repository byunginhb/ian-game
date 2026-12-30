/** 스테인드글라스 무대. 규칙(tetris.js)을 돌리고 창, 깨지는 유리, 바닥의 색빛을 그린다. */
import { canvasOf, prefersCalm, seeded } from './arcadeStage.js'
import { bestMove, CLEAR_TIME, COLS, createTetris, PETALS, ROWS } from './tetris.js'
import { bakeFloor, bakeGrid, bakeRose, bakeSky, bakeWall, planChurch, SKIES } from './tetrisChurch.js'
import { bakeGlass, bakePiece, drawGlass, LIGHT } from './tetrisGlass.js'

const CRACK = 0.15 // 금이 가고 나서 부서지기까지
const LIGHT_W = 80, LIGHT_H = 44
const ROSE_HOLD = 1.5
const FINISH = 1.4
const SHARD_MAX = 260
const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3

/** 첫 화면에 걸어 두는, 반쯤 완성된 창. */
function decorated() {
  const game = createTetris({ random: seeded(77), clears: false })
  for (let i = 0; i < 16; i++) {
    const move = bestMove(game)
    for (let t = 0; t < move.turns; t++) game.turn(1)
    for (let s = 0; s < Math.abs(move.shift); s++) game.shift(Math.sign(move.shift))
    game.drop()
  }
  return { rows: game.rows, rose: ['I', 'O', 'Z', 'J', 'L', 'T'] }
}

export function createTetrisStage() {
  const calm = prefersCalm(), decor = decorated(), random = seeded(99)
  let plan = null, dpr = 1, glass = null, wall = null, grid = null, floor = null, skies = [], pieces = new Map()
  let game = null, mode = 'menu', time = 0, onLayout = null
  let panes = null, paneRows = [], roseShown = [], roseArt = null, roseFlash = 0, roseTimer = null, sky = 0, skyFrom = 0, skyFade = 1
  let shown = null, dropRows = null, dropTime = 1, crack = null, flash = null, streak = null, shake = 0, surge = 0, finish = null
  let shards = [], clinks = 0, dirty = true, lightKey = ''
  const still = canvasOf(LIGHT_W, LIGHT_H), stillGlow = canvasOf(COLS + 6, ROWS + 8), light = canvasOf(LIGHT_W, LIGHT_H), soft = canvasOf(LIGHT_W * 3, LIGHT_H * 3), glow = canvasOf(COLS + 6, ROWS + 8), haze = canvasOf((COLS + 6) * 4, (ROWS + 8) * 4)
  const motes = Array.from({ length: calm ? 0 : 22 }, () => ({ x: random(), y: random(), r: 0.5 + random() * 1.1, p: random() * 6 }))

  const pieceArt = (kind, turn, cell) => {
    const key = `${kind}${turn}:${cell}`
    if (!pieces.has(key)) pieces.set(key, bakePiece(kind, turn, cell, dpr, glass))
    return pieces.get(key)
  }

  function bakePanes() {
    const { board, cell } = plan
    panes ??= canvasOf(board.w * dpr, board.h * dpr)
    const ctx = panes.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, panes.width, panes.height); ctx.scale(dpr, dpr)
    drawGlass(ctx, paneRows.flatMap((row, y) => row.flatMap((one, x) => (one ? [{ ...one, x, y }] : []))), cell, glass)
    dirty = true
  }
  /** 방금 놓인 조각만 판에 덧붙인다. 줄이 사라질 때만 판 전체를 다시 그린다. */
  function addPane(piece) {
    const art = pieceArt(piece.kind, piece.turn, plan.cell), ctx = panes.getContext('2d')
    ctx.drawImage(art.canvas, (piece.x + art.x0) * plan.cell - art.pad, (piece.y + art.y0) * plan.cell - art.pad, art.width, art.height)
    paneRows = game.rows; dirty = true
  }
  const setPanes = (rows) => { paneRows = rows; if (plan) bakePanes() }
  const setRose = (kinds) => { roseShown = kinds; if (plan) roseArt = bakeRose(plan.rose, kinds, glass, dpr); dirty = true }

  function layout(size) {
    // 글꼴이 도착할 때도 불리는데, 이 무대는 캔버스에 글씨를 쓰지 않으니 다시 굽지 않는다.
    if (plan && size.width === plan.width && size.height === plan.height && size.dpr === dpr) return
    dpr = size.dpr
    plan = planChurch(size.width, size.height)
    glass = bakeGlass(plan.cell * dpr); pieces = new Map(); panes = null; shards = []
    wall = bakeWall(plan, dpr); grid = bakeGrid(plan, dpr); floor = bakeFloor(plan, dpr)
    skies = SKIES.map((one, i) => bakeSky(plan, one, i))
    if (!game) { paneRows = decor.rows; roseShown = decor.rose }
    bakePanes(); setRose(roseShown)
    onLayout?.(plan)
  }

  /** 창 안의 한 칸이 바닥 어디에 비치는지. 창 아래쪽 유리가 벽 가까이에 비친다. */
  function spotOf(x, y) {
    const deep = (k) => LIGHT_H * 0.94 * (k / 14) ** 0.97, k = ROWS - 1 - y, top = deep(k)
    const spread = 3.7 * (1 + 0.5 * (top / LIGHT_H)), lean = 7 * (top / LIGHT_H)
    return [LIGHT_W / 2 + lean + (x - COLS / 2) * spread, top, spread + 0.4, deep(k + 1) - top + 0.4]
  }
  function shine(floorCtx, wallCtx, kind, x, y) {
    const tint = SKIES[sky].tint, fade = 1 - 0.4 * ((ROWS - 1 - y) / ROWS)
    const rgb = (power) => `rgb(${tint.map((v, c) => Math.round(v * (kind ? LIGHT[kind][c] : 0.13) * power)).join()})`
    floorCtx.fillStyle = rgb(fade); floorCtx.fillRect(...spotOf(x, y))
    if (kind) { wallCtx.fillStyle = rgb(1); wallCtx.fillRect(x + 3, y + 5, 1, 1) }
  }

  /** 창에 끼워진 유리의 색을 바닥 평면에 옮긴다. 조각이 움직일 때는 그 네 칸만 더 칠한다. */
  function castLight(active) {
    const key = active ? active.map((one) => `${one.x},${one.y}`).join() + active[0].kind : ''
    if (!dirty && key === lightKey) return
    if (dirty) {
      const ctx = still.getContext('2d'), aura = stillGlow.getContext('2d')
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, LIGHT_W, LIGHT_H); aura.fillStyle = '#000'; aura.fillRect(0, 0, glow.width, glow.height)
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) shine(ctx, aura, paneRows[y]?.[x]?.kind, x, y)
    }
    dirty = false; lightKey = key
    const ctx = light.getContext('2d'), aura = glow.getContext('2d')
    ctx.drawImage(still, 0, 0); aura.drawImage(stillGlow, 0, 0)
    for (const one of active ?? []) if (one.y >= 0) shine(ctx, aura, one.kind, one.x, one.y)
    // 작은 그림을 키우면 빛이 번진 듯 부드러워진다.
    soft.getContext('2d').drawImage(light, 0, 0, soft.width, soft.height); haze.getContext('2d').drawImage(glow, 0, 0, haze.width, haze.height)
  }

  function shatter(rows, cells) {
    if (calm) return
    const { board, cell } = plan, each = rows.length > 2 ? 4 : 6
    for (const y of rows) cells[y].forEach((one, x) => {
      for (let i = 0; i < each && shards.length < SHARD_MAX; i++) {
        const spread = (x - COLS / 2 + 0.5) / COLS
        shards.push({
          art: glass.shards[one.kind][Math.floor(random() * 7)], x: board.x + (x + random()) * cell, y: board.y + (y + random()) * cell,
          vx: (spread * 7 + (random() - 0.5) * 9) * cell, vy: (-6 - random() * 9) * cell, a: random() * 6, va: (random() - 0.5) * 14, f: random() * 6, vf: 4 + random() * 12, life: 1.1 + random() * 0.5, rest: false,
        })
      }
    })
  }

  function react(events) {
    for (const event of events) {
      if (event.type === 'lock') {
        flash = { cells: event.cells, time: 0 }
        if (event.distance > 2) {
          const xs = event.cells.map((one) => one.x), low = Math.max(...event.cells.map((one) => one.y))
          streak = { x: Math.min(...xs), w: Math.max(...xs) - Math.min(...xs) + 1, y: low, h: event.distance, kind: event.kind, time: 0 }
          if (!calm) shake = Math.min(1, event.distance / 12)
        }
        addPane(event.piece)
      }
      if (event.type === 'clear') {
        crack = { rows: event.rows, time: 0, broken: false, before: game.rows }
        surge = Math.max(surge, event.count === 4 ? 1.4 : 0.35 + event.count * 0.12)
      }
      if (event.type === 'rose') roseTimer = { time: 0, petals: event.petals, level: event.level }
      if (event.type === 'collapse') {
        // 깨진 줄 위에 있던 유리가 내려앉는 거리(줄마다 다르다).
        dropRows = Array.from({ length: ROWS }, (_, y) => { let from = y; for (const row of [...event.rows].reverse()) if (from <= row) from--; return y - from })
        dropTime = 0; setPanes(game.rows)
      }
      if (event.type === 'over') { finish = { time: 0 }; surge = 1.6 }
    }
    return events
  }

  function step(dt) {
    let out = []
    if (game) { game.step(dt); out = react(game.drain()) }
    if (crack) {
      crack.time += dt
      if (!crack.broken && crack.time >= CRACK) {
        crack.broken = true
        shatter(crack.rows, crack.before)
        for (const y of crack.rows) panes.getContext('2d').clearRect(0, y * plan.cell, plan.board.w, plan.cell)
        paneRows = crack.before.map((row, y) => (crack.rows.includes(y) ? row.map(() => null) : row)); dirty = true
        setRose(roseTimer ? roseTimer.petals : game.rose); roseFlash = 1
        out = [...out, { type: 'break', count: crack.rows.length }]
      }
      if (crack.time >= CLEAR_TIME) crack = null
    }
    if (roseTimer) {
      roseTimer.time += dt
      if (roseTimer.time >= ROSE_HOLD) {
        skyFrom = sky; sky = (roseTimer.level - 1) % SKIES.length; skyFade = 0
        roseTimer = null; setRose(game.rose)
        out = [...out, { type: 'dawn', sky }]
      }
    }
    if (shards.length) {
      const { cell, floor: ground, height } = plan
      shards = shards.filter((one) => {
        one.life -= dt
        if (one.rest) return one.life > 0
        one.vy += 46 * cell * dt; one.x += one.vx * dt; one.y += one.vy * dt; one.a += one.va * dt; one.f += one.vf * dt
        const land = Math.min(height - 4, ground + 8 + (one.vf - 4) * 2.4)
        if (one.y > land) {
          if (one.vy > 14 * cell) { one.y = land; one.vy *= -0.24; one.vx *= 0.5; one.va *= 0.5; if (clinks < 5) { clinks++; out.push({ type: 'clink' }) } } else { one.rest = true; one.life = Math.min(one.life, 0.5) }
        }
        return one.life > 0
      })
      if (!shards.length) clinks = 0
    }
    if (finish) { finish.time += dt; if (finish.time >= FINISH) { finish = null; out = [...out, { type: 'finished' }] } }
    return out
  }

  function animate(dt) {
    time += dt
    dropTime = Math.min(1, dropTime + dt / 0.2); if (dropTime === 1) dropRows = null
    skyFade = Math.min(1, skyFade + dt / 1.6); if (skyFade < 1) dirty = true
    shake = Math.max(0, shake - dt * 7); surge = Math.max(0, surge - dt * 1.3); roseFlash = Math.max(0, roseFlash - dt * 1.6)
    if (flash) { flash.time += dt / 0.22; if (flash.time >= 1) flash = null }
    if (streak) { streak.time += dt / 0.25; if (streak.time >= 1) streak = null }
    const active = game?.view().active
    if (!active) { shown = null; return }
    if (!shown || shown.id !== active.id || shown.turn !== active.turn || calm) shown = { ...active }
    else { const k = 1 - Math.exp(-dt * 42); shown = { ...active, x: shown.x + (active.x - shown.x) * k, y: shown.y + (active.y - shown.y) * k } }
  }

  function drawPiece(ctx, piece, alpha = 1) {
    const { board, cell } = plan, art = pieceArt(piece.kind, piece.turn, cell)
    ctx.globalAlpha = alpha
    ctx.drawImage(art.canvas, board.x + (piece.x + art.x0) * cell - art.pad, board.y + (piece.y + art.y0) * cell - art.pad, art.width, art.height)
    ctx.globalAlpha = 1
  }

  function drawWindow(ctx, view) {
    const { board, cell } = plan
    ctx.drawImage(grid, board.x, board.y, board.w, board.h)
    if (dropRows) {
      const back = 1 - ease(dropTime)
      for (let y = 0; y < ROWS; y++) if (paneRows[y].some(Boolean)) ctx.drawImage(panes, 0, y * cell * dpr, panes.width, cell * dpr, board.x, board.y + (y - dropRows[y] * back) * cell, board.w, cell)
    } else ctx.drawImage(panes, board.x, board.y, board.w, board.h)
    if (streak) {
      const c = LIGHT[streak.kind].map((v) => Math.round(120 + v * 135))
      ctx.fillStyle = `rgba(${c},${0.3 * (1 - streak.time)})`
      ctx.fillRect(board.x + streak.x * cell, board.y + Math.max(0, streak.y - streak.h) * cell, streak.w * cell, Math.min(streak.h, streak.y) * cell)
    }
    if (view?.ghost && view.active.y !== view.ghost[0].y - view.cells[0].y + view.active.y) {
      const fall = view.ghost[0].y - view.cells[0].y
      drawPiece(ctx, { ...view.active, y: view.active.y + fall }, 0.26)
      ctx.beginPath()
      const mine = new Set(view.ghost.map((one) => `${one.x},${one.y}`))
      for (const { x, y } of view.ghost) for (const [dx, dy, x0, y0, x1, y1] of [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1]]) if (!mine.has(`${x + dx},${y + dy}`)) { ctx.moveTo(board.x + (x + x0) * cell, board.y + (y + y0) * cell); ctx.lineTo(board.x + (x + x1) * cell, board.y + (y + y1) * cell) }
      ctx.strokeStyle = 'rgba(255,252,240,.85)'; ctx.lineWidth = 1.6; ctx.lineCap = 'square'; ctx.stroke()
    }
    if (shown) {
      ctx.save(); ctx.beginPath(); ctx.rect(board.x - 6, board.y, board.w + 12, board.h + 8); ctx.clip()
      drawPiece(ctx, shown); ctx.restore()
    }
    if (flash) {
      ctx.fillStyle = `rgba(255,250,232,${0.55 * (1 - flash.time)})`
      for (const { x, y } of flash.cells) if (y >= 0) ctx.fillRect(board.x + x * cell, board.y + y * cell, cell, cell)
    }
    if (crack && !crack.broken) {
      const grow = crack.time / CRACK
      ctx.lineWidth = Math.max(1, cell * 0.06); ctx.strokeStyle = 'rgba(255,255,255,.95)'
      ctx.fillStyle = `rgba(255,250,235,${0.42 * grow})`
      ctx.beginPath()
      for (const y of crack.rows) {
        ctx.fillRect(board.x, board.y + y * cell, board.w, cell)
        for (let x = 0; x < COLS; x++) for (let i = 0; i < 4; i++) {
          const jag = Math.sin((x * 7 + y * 3 + i) * 12.9) * 0.5, a = (i / 4) * 6.28 + jag, cx = board.x + (x + 0.5 + jag * 0.4) * cell, cy = board.y + (y + 0.5) * cell
          ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a + 0.4) * cell * 0.35 * grow, cy + Math.sin(a + 0.4) * cell * 0.35 * grow); ctx.lineTo(cx + Math.cos(a) * cell * 0.75 * grow, cy + Math.sin(a) * cell * 0.75 * grow)
        }
      }
      ctx.stroke()
    }
  }

  function drawLancet(ctx, box, kinds, dim) {
    kinds.forEach((kind, i) => {
      const cell = plan.mini * (i === 0 ? 1 : 0.86), art = pieceArt(kind, 0, cell)
      const middle = box.y + box.w * 0.42 + plan.mini * (1.7 + i * 3.7)
      ctx.globalAlpha = dim ? 0.4 : 1
      ctx.drawImage(art.canvas, box.x + (box.w - art.w) / 2 - art.pad, middle - art.h / 2 - art.pad, art.width, art.height)
    })
    ctx.globalAlpha = 1
  }

  function draw(ctx) {
    const { width, height, board, apex, cell, rose, hold, next } = plan, view = game?.view()
    castLight(view?.cells)
    ctx.fillStyle = '#0b0912'; ctx.fillRect(0, 0, width, height)
    ctx.save(); if (shake) ctx.translate(0, Math.sin(shake * 9) * shake * 3)
    const paintSky = (art) => {
      ctx.drawImage(art, board.x, apex, board.w, board.y + board.h - apex)
      for (const box of [hold, next]) ctx.drawImage(art, 0, 0, art.width, art.height * 0.6, box.x, box.y, box.w, box.h)
      if (plan.flat) ctx.drawImage(art, 0, 0, art.width, art.width, rose.x - rose.r, rose.y - rose.r, rose.r * 2, rose.r * 2)
    }
    paintSky(skies[skyFade < 1 ? skyFrom : sky])
    if (skyFade < 1) { ctx.globalAlpha = skyFade; paintSky(skies[sky]); ctx.globalAlpha = 1 }
    ctx.fillStyle = 'rgba(14,12,32,.42)'
    for (const box of [hold, next]) ctx.fillRect(box.x, box.y, box.w, box.h)
    drawWindow(ctx, view)
    ctx.drawImage(wall, 0, 0, width, height)
    ctx.drawImage(roseArt, rose.x - rose.r, rose.y - rose.r, rose.r * 2, rose.r * 2)
    if (game) { drawLancet(ctx, hold, game.held ? [game.held] : [], !game.canHold); drawLancet(ctx, next, game.next) } else drawLancet(ctx, next, ['T', 'I', 'O'])

    const breath = calm ? 0 : Math.sin(time * 0.7) * 0.04
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = Math.min(1, 0.36 + breath + surge * 0.4)
    ctx.drawImage(haze, board.x - 3 * cell, board.y - 5 * cell, (COLS + 6) * cell, (ROWS + 8) * cell)
    if (roseFlash || roseTimer) {
      const power = roseTimer ? 0.75 : roseFlash * 0.6
      ctx.globalAlpha = power; ctx.drawImage(roseArt, rose.x - rose.r, rose.y - rose.r, rose.r * 2, rose.r * 2)
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
    const depth = height - plan.floor
    ctx.drawImage(floor.slab, 0, plan.floor, width, depth)
    ctx.globalCompositeOperation = 'lighter'
    const reach = (LIGHT_W / 3.7) * cell
    for (let left = Math.min(2.4, 1.45 + breath * 2 + surge * 0.8); left > 0.01; left -= 1) { ctx.globalAlpha = Math.min(1, left); ctx.drawImage(soft, width / 2 - reach / 2, plan.floor, reach, depth) }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
    ctx.drawImage(floor.joints, 0, plan.floor, width, depth)

    ctx.fillStyle = '#fff4dc'
    for (const mote of motes) {
      const x = board.x + (mote.x * 1.3 - 0.15 + Math.sin(time * 0.13 + mote.p) * 0.06) * board.w, y = board.y + ((mote.y + time * 0.008) % 1) * (height - board.y)
      ctx.globalAlpha = 0.16 + 0.16 * Math.sin(time * 0.8 + mote.p * 3); ctx.fillRect(x, y, mote.r, mote.r)
    }
    for (const one of shards) {
      const c = Math.cos(one.a), s = Math.sin(one.a), squash = Math.max(0.12, Math.abs(Math.cos(one.f))), size = one.art.width / dpr
      ctx.globalAlpha = Math.min(1, one.life * 2.4)
      ctx.save(); ctx.transform(c, s, -s * squash, c * squash, one.x, one.y); ctx.drawImage(one.art, -size / 2, -size / 2, size, size); ctx.restore()
    }
    ctx.globalAlpha = 1
    ctx.restore()
  }

  return {
    layout, step, animate, draw,
    start() {
      game = createTetris(); mode = 'playing'
      shards = []; crack = null; flash = null; streak = null; finish = null; roseTimer = null; dropRows = null; dropTime = 1; surge = 0.8; shake = 0
      sky = 0; skyFade = 1; setRose([]); setPanes(game.rows)
    },
    /** 조작 하나를 하고, 바로 일어난 사건을 돌려준다. */
    act(name, value) {
      if (!game || mode !== 'playing') return []
      game[name](value)
      return react(game.drain())
    },
    release() { game?.stopPush(); game?.setSoft(false) },
    watchLayout(listener) { onLayout = listener; if (plan) listener(plan) },
    plan: () => plan,
    game: () => game,
    petals: PETALS,
  }
}
