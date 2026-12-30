/** 픽셀 고양이의 화면. 놀이판, 명령 줄, 월드 고르기, 전원 켜기를 낮은 해상도 한 장에 그린다. */
import { canvasOf, prefersCalm, seeded } from './arcadeStage.js'
import { gameClock } from './gameClock.js'
import { localize } from './locale.js'
import { ARROWS, CAT, DIR_INK, GEM, PALETTE, SMALL_STAR, STAR, TINY, WORLD_ART } from './pixelCatArt.js'
import { LEVELS, LEVELS_PER_WORLD, WORLDS } from './pixelCatLevels.js'
import { FONT_REQUEST, LINE, SCREENS, bakeRows, createLettering } from './pixelCatScreen.js'

const T = 16, STEP_TIME = 0.36, WALK_TIME = 0.3, BOOT_TIME = 1.7, WIPE_TIME = 0.44

export function createPixelCatStage({ canvas, emit }) {
  const ctx = canvas.getContext('2d'), letters = createLettering()
  const art = {
    cat: Object.fromEntries(Object.entries(CAT).flatMap(([name, rows]) => [[name, bakeRows(rows)], [`${name}~`, bakeRows(rows, true)]])),
    star: bakeRows(STAR), gem: bakeRows(GEM), small: bakeRows(SMALL_STAR), smallOff: bakeRows(SMALL_STAR.map((row) => row.replace(/y/g, 'E'))),
    worlds: WORLD_ART.map((world) => ({ wall: world.wall.map((rows) => bakeRows(rows)), scenery: world.scenery.map((frames) => frames.map((rows) => bakeRows(rows))) })),
  }
  let shape = SCREENS.tall, time = 0, boot = prefersCalm() ? BOOT_TIME : 0, wipe = null, frame = null, last = null
  let ground = null, props = [], groundKey = ''
  let view = { screen: 'menu', world: 0, cursor: 0, stars: [], level: null, program: [], mode: 'edit', mark: -1, line: '', hint: '', earned: 0 }
  let run = null, cat = { x: 0, y: 0, pose: 'idle' }, taken = [], typed = 0, puffs = []

  /* ── 땅과 바깥 물건 굽기 ── */
  function speckle(g, world, w, h, random) {
    const { ground: [base, light, dark], speck } = WORLD_ART[world]
    const dot = (mark, x, y, dw = 1, dh = 1) => { g.fillStyle = PALETTE[mark]; g.fillRect(Math.floor(x), Math.floor(y), dw, dh) }
    dot(base, 0, 0, w, h)
    if (speck === 'brick') { for (let y = 0; y < h; y += 8) { dot(dark, 0, y + 7, w, 1); for (let x = (y / 8) % 2 ? 0 : 8; x < w; x += 16) dot(dark, x, y, 1, 8) } }
    for (let i = 0; i < (w * h) / 90; i++) {
      const x = random() * w, y = random() * h, mark = random() < 0.5 ? light : dark
      if (speck === 'grass') { dot(mark, x, y, 1, 2); dot(mark, x + 2, y - 1, 1, 3) }
      else if (speck === 'dune') { dot(mark, x, y, 4, 1); dot(mark, x + 4, y - 1, 3, 1) }
      else if (speck === 'crack') { dot(mark, x, y, 5, 1); dot(mark, x + 5, y + 1, 1, 3) }
      else if (speck === 'star') { dot(random() < 0.7 ? 'w' : 'p', x, y); if (random() < 0.12) { dot('y', x - 1, y, 3, 1); dot('y', x, y - 1, 1, 3) } }
      else if (random() < 0.4) dot(light, x, y, 2, 1)
    }
  }
  function board(level) {
    const x = Math.floor((shape.field.w - level.cols * T) / 2), y = Math.floor((shape.field.h - level.rows * T) / 2) - 1
    return { x: shape.field.x + x, y: shape.field.y + y, w: level.cols * T, h: level.rows * T }
  }
  function bakeField(level) {
    const { field } = shape, b = board(level), random = seeded(level.index * 97 + 11), [lightTile, darkTile, side, edge] = WORLD_ART[level.world].tile
    ground = canvasOf(field.w, field.h)
    const g = ground.getContext('2d'), bx = b.x - field.x, by = b.y - field.y
    speckle(g, level.world, field.w, field.h, random)
    g.fillStyle = PALETTE[edge]; g.fillRect(bx - 2, by - 2, b.w + 4, b.h + 8)
    g.fillStyle = PALETTE[side]; g.fillRect(bx - 1, by + b.h, b.w + 2, 5)
    for (let row = 0; row < level.rows; row++) for (let col = 0; col < level.cols; col++) {
      const tx = bx + col * T, ty = by + row * T, dark = (row + col) % 2
      g.fillStyle = PALETTE[dark ? darkTile : lightTile]; g.fillRect(tx, ty, T, T)
      g.fillStyle = PALETTE[dark ? lightTile : darkTile]
      for (let i = 0; i < 3; i++) g.fillRect(tx + 2 + Math.floor(random() * 12), ty + 2 + Math.floor(random() * 12), 2, 1)
    }
    // 바깥 물건: 판을 가리지 않는 칸에만 놓고, 위에서부터 그려 앞뒤가 맞게 한다.
    props = []
    const scenery = art.worlds[level.world].scenery
    for (let y = -4; y < field.h + 10; y += 17) for (let x = -7; x < field.w; x += 18) {
      if (random() < 0.3) continue
      const kind = Math.floor(random() * scenery.length), image = scenery[kind][0]
      const px = x + Math.floor(random() * 4), foot = y + 14 + Math.floor(random() * 3), top = foot - image.height
      if (px + image.width > bx - 4 && px < bx + b.w + 4 && foot > by - 3 && top < by + b.h + 7) continue
      if (props.some((other) => Math.abs(other.x - px) < 15 && Math.abs(other.foot - foot) < 12)) continue
      props.push({ x: px, foot, kind })
    }
    props.sort((a, b2) => a.foot - b2.foot)
  }

  /* ── 놀이판 ── */
  function drawField() {
    const { level } = view, { field } = shape, key = `${level.index}/${shape.w}`
    if (groundKey !== key) { bakeField(level); groundKey = key }
    const b = board(level), world = art.worlds[level.world], beat = Math.floor(time * 3), shake = run?.jolt > 0 ? (Math.floor(run.jolt * 40) % 2 ? 2 : -2) : 0
    ctx.save(); ctx.beginPath(); ctx.rect(field.x, field.y, field.w, field.h); ctx.clip(); ctx.translate(shake, 0)
    ctx.drawImage(ground, field.x, field.y)
    for (const prop of props) { const frames = world.scenery[prop.kind], image = frames[beat % frames.length]; ctx.drawImage(image, field.x + prop.x, field.y + prop.foot - image.height) }
    // 지나온 길에는 발자국이 남아 프로그램이 한 일을 눈으로 되짚을 수 있다.
    ctx.fillStyle = PALETTE.O
    for (const spot of run?.trail ?? []) { ctx.fillRect(b.x + spot.x * T + 6, b.y + spot.y * T + 7, 2, 2); ctx.fillRect(b.x + spot.x * T + 9, b.y + spot.y * T + 9, 2, 2) }
    const catRow = Math.round(cat.y)
    for (let row = 0; row < level.rows; row++) {
      for (const wall of level.walls) if (wall.y === row) ctx.drawImage(world.wall[beat % world.wall.length], b.x + wall.x * T, b.y + row * T)
      level.gems.forEach((gem, i) => { if (gem.y === row && !taken.includes(i)) ctx.drawImage(art.gem, b.x + gem.x * T, b.y + row * T + (Math.floor(time * 2 + i) % 2)) })
      if (level.star.y === row && view.mode !== 'clear') ctx.drawImage(art.star, b.x + level.star.x * T, b.y + row * T + [0, -1, -2, -1][Math.floor(time * 5) % 4])
      if (catRow === row) drawCat(b.x + cat.x * T, b.y + cat.y * T)
    }
    for (const puff of puffs) { ctx.fillStyle = PALETTE[puff.ink]; ctx.fillRect(Math.round(b.x + puff.x), Math.round(b.y + puff.y), puff.size, puff.size) }
    ctx.restore()
  }
  function drawCat(x, y) {
    x = Math.round(x); y = Math.round(y)
    ctx.fillStyle = PALETTE.k; ctx.fillRect(x + 3, y + 13, 10, 2)
    let pose = cat.pose, lift = 1
    if (pose === 'idle' && Math.floor(time * 4) % 14 === 0) pose = 'blink'
    if (pose === 'happy') lift = 1 + [0, 3, 5, 3][Math.floor(time * 8) % 4]
    ctx.drawImage(art.cat[pose], x, y - lift)
    if (cat.pose === 'happy') ctx.drawImage(art.star, x, y - 15 - lift)
    if (cat.pose === 'dizzy') for (let i = 0; i < 3; i++) {
      const turn = Math.floor(time * 8) / 8 * 4 + i * 2.1
      ctx.fillStyle = PALETTE.y; ctx.fillRect(Math.round(x + 7 + Math.cos(turn) * 8), Math.round(y - 1 + Math.sin(turn) * 3), 2, 2)
    }
    if (view.mode === 'short' && cat.pose === 'idle') { ctx.fillStyle = PALETTE.k; ctx.fillRect(x + 11, y - 13, 9, 13); ctx.fillStyle = PALETTE.w; ctx.fillRect(x + 12, y - 12, 7, 11); letters.draw(ctx, '?', x + 13, y - 13, { ink: 'r' }) }
  }
  function drawStatus() {
    const { level } = view
    ctx.fillStyle = PALETTE.k; ctx.fillRect(0, 0, shape.w, 14)
    letters.draw(ctx, `${level.world + 1}-${(level.index % LEVELS_PER_WORLD) + 1}`, 3, 0, { ink: 'y' })
    letters.draw(ctx, level.name, 26, 0)
    if (level.gems.length) {
      letters.draw(ctx, `${taken.length}/${level.gems.length}`, shape.w - 3, 0, { align: 'right', ink: taken.length === level.gems.length ? 'y' : 'w' })
      ctx.drawImage(art.gem, 2, 2, 12, 10, shape.w - 34, 2, 12, 10)
    }
  }

  /* ── 명령 줄과 대화창 ── */
  function frameBox(x, y, w, h, fill = 'n') {
    ctx.fillStyle = PALETTE.k; ctx.fillRect(x, y, w, h)
    ctx.fillStyle = PALETTE.w; ctx.fillRect(x + 2, y + 1, w - 4, h - 2); ctx.fillRect(x + 1, y + 2, w - 2, h - 4)
    ctx.fillStyle = PALETTE[fill]; ctx.fillRect(x + 3, y + 2, w - 6, h - 4); ctx.fillRect(x + 2, y + 3, w - 4, h - 6)
  }
  function drawCommand(command, x, y, look) {
    ctx.fillStyle = PALETTE[look === 'wrong' ? 'r' : look === 'now' ? 'y' : look === 'later' ? 'u' : DIR_INK[command.dir]]
    ctx.fillRect(x + 1, y, 10, 12); ctx.fillRect(x, y + 1, 12, 10)
    ctx.fillStyle = PALETTE[look === 'now' ? 'k' : 'w']
    const rows = ARROWS[command.dir], many = command.times > 1, ox = x + Math.floor((12 - rows[0].length) / 2) - (many ? 1 : 0), oy = y + Math.floor((12 - rows.length) / 2) - (many ? 1 : 0)
    rows.forEach((row, j) => [...row].forEach((mark, i) => { if (mark === 'w') ctx.fillRect(ox + i, oy + j, 1, 1) }))
    if (!many) return
    ctx.fillStyle = PALETTE.k; ctx.fillRect(x + 7, y + 5, 5, 7)
    ctx.fillStyle = PALETTE.y
    TINY[command.times].forEach((row, j) => [...row].forEach((mark, i) => { if (mark === 'w') ctx.fillRect(x + 8 + i, y + 6 + j, 1, 1) }))
  }
  function drawPanel() {
    const { panel } = shape, { level, program, mode, mark } = view, pad = 6, wide = panel.w - pad * 2
    frameBox(panel.x, panel.y, panel.w, panel.h)
    const x = panel.x + pad, blinkOn = Math.floor(time * 5) % 2 === 0
    if (mode === 'clear') { drawClear(x, wide); return }
    const tall = panel.h > 80, slots = Math.ceil(level.limit / panel.perRow) * 13
    if (program.length === 0) {
      letters.wrap(view.hint, wide).slice(0, tall ? 6 : 3).reduce((left, line, i) => { letters.draw(ctx, line.slice(0, Math.max(0, left)), x, panel.y + 4 + i * LINE); return left - line.length }, Math.floor(typed))
      if (tall) { drawSlots(x, panel.y + panel.h - 22 - slots + 2, []); drawCount(x, panel.y + panel.h - 19, wide) }
      return
    }
    const top = tall ? panel.y + panel.h - 22 - slots + 2 : panel.y + 6
    if (tall) letters.wrap(view.line || view.hint, wide).slice(0, 4).forEach((line, i) => letters.draw(ctx, line, x, panel.y + 4 + i * LINE, { ink: mode === 'bump' ? 'c' : 'w' }))
    drawSlots(x, top, program)
    program.forEach((command, i) => {
      const cx = x + (i % panel.perRow) * 13 + 1, cy = top + Math.floor(i / panel.perRow) * 13
      const look = mode === 'bump' && i === mark ? (blinkOn ? 'wrong' : 'plain') : mode === 'run' && i === mark ? 'now' : (mode === 'run' || mode === 'bump') && i > mark ? 'later' : 'plain'
      drawCommand(command, cx, cy - (mode === 'run' && i === mark ? 1 : 0), look)
    })
    const lineY = panel.y + panel.h - 19
    if (tall || mode === 'edit' || mode === 'run') drawCount(x, lineY, wide)
    else letters.draw(ctx, view.line, x, lineY, { ink: 'c' })
  }
  function drawSlots(x, top, program) {
    ctx.fillStyle = PALETTE.B
    for (let i = program.length; i < view.level.limit; i++) ctx.fillRect(x + (i % shape.panel.perRow) * 13 + 5, top + Math.floor(i / shape.panel.perRow) * 13 + 4, 4, 4)
  }
  function drawCount(x, y, wide) {
    letters.draw(ctx, localize('명령', 'Commands'), x, y, { ink: 'i' })
    letters.draw(ctx, `${view.program.length}/${view.level.limit}`, x + wide, y, { ink: view.program.length === view.level.limit ? 'y' : 'w', align: 'right' })
  }
  function drawClear(x, wide) {
    const { panel } = shape, tall = panel.h > 80, y = panel.y + (tall ? 8 : 5), shown = Math.min(view.earned, Math.floor((time - run.endAt) / 0.28))
    for (let i = 0; i < 3; i++) ctx.drawImage(i < shown ? art.small : art.smallOff, x + i * 24, y, 18, 16)
    const lines = letters.wrap(view.line, wide).slice(0, tall ? 5 : 1)
    lines.forEach((line, i) => letters.draw(ctx, line, x, y + (tall ? 24 : 18) + i * (tall ? LINE : 13), { ink: 'w' }))
    if (Math.floor(time * 2) % 3) letters.draw(ctx, view.level.index < LEVELS.length - 1 ? localize('A 다음 판', 'A Next') : localize('A 마지막 이야기', 'A Ending'), panel.x + panel.w - 6, panel.y + panel.h - 18, { align: 'right', ink: 'y' })
  }

  /* ── 월드 고르기 ── */
  function drawPanorama({ x, y, w, h }, world) {
    const { scenery } = art.worlds[world], tile = WORLD_ART[world].tile, key = `card${world}/${w}`
    if (groundKey !== key) { ground = canvasOf(w * 2, h); const g = ground.getContext('2d'); speckle(g, world, w, h, seeded(world + 5)); g.drawImage(ground, 0, 0, w, h, w, 0, w, h); groundKey = key }
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
    const walked = prefersCalm() ? 0 : Math.floor(time * 18)
    ctx.drawImage(ground, x - (walked % w), y)
    for (let i = Math.floor(walked / 30) - 1; i * 30 - walked < w; i++) {
      const frames = scenery[((i % scenery.length) + scenery.length) % scenery.length], image = frames[Math.floor(time * 3) % frames.length]
      ctx.drawImage(image, x + i * 30 - walked, y + h - 20 - image.height)
    }
    ctx.fillStyle = PALETTE[tile[3]]; ctx.fillRect(x, y + h - 20, w, 20)
    for (let i = Math.floor(walked / T); i * T - walked < w; i++) { ctx.fillStyle = PALETTE[tile[i % 2]]; ctx.fillRect(x + i * T - walked, y + h - 19, T, 14) }
    ctx.fillStyle = PALETTE[tile[2]]; ctx.fillRect(x, y + h - 5, w, 5)
    const cx = x + Math.floor(w / 2) - 8
    ctx.fillStyle = PALETTE.k; ctx.fillRect(cx + 3, y + h - 8, 10, 2)
    ctx.drawImage(art.cat[Math.floor(time * 6) % 2 ? 'rightB' : 'rightA'], cx, y + h - 21)
    ctx.restore()
  }
  function drawMenu() {
    const { menu, w, h } = shape, { world, cursor, stars } = view, narrow = w < 200
    ctx.fillStyle = PALETTE.n; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = PALETTE.B
    for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) ctx.fillRect(x, y, 1, 1)
    const title = localize('코딩 어드벤처', 'Code Adventure'), lines = narrow ? [title] : title.split(' ')
    lines.forEach((line, i) => {
      const at = menu.title, y = at.y + i * 28
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 4], [-2, 4], [0, 5]]) letters.draw(ctx, line, at.x + dx, y + dy, { ink: 'k', align: 'center', scale: 2 })
      letters.draw(ctx, line, at.x, y + 2, { ink: 'O', align: 'center', scale: 2 }); letters.draw(ctx, line, at.x, y, { ink: 'y', align: 'center', scale: 2 })
    })
    if (!narrow) letters.draw(ctx, localize('고양이를 별까지!', 'Cat to the star!'), menu.title.x, 72, { align: 'center', ink: 'i' })
    const { card } = menu
    ctx.fillStyle = PALETTE.w; ctx.fillRect(card.x, card.y - 1, card.w, card.h + 2); ctx.fillRect(card.x - 1, card.y, card.w + 2, card.h)
    drawPanorama({ x: card.x + 1, y: card.y + 1, w: card.w - 2, h: card.h - 2 }, world)
    ctx.fillStyle = PALETTE.k; ctx.fillRect(card.x + 1, card.y + 1, card.w - 2, 14)
    letters.draw(ctx, `${world + 1} ${WORLDS[world]}`, card.x + card.w / 2, card.y + 1, { align: 'center', ink: 'w' })
    ctx.fillStyle = PALETTE.y
    for (let i = 0; i < 4; i++) { if (world > 0) ctx.fillRect(card.x + 6 + i, card.y + 8 - i, 1, i * 2 + 1); if (world < WORLDS.length - 1) ctx.fillRect(card.x + card.w - 7 - i, card.y + 8 - i, 1, i * 2 + 1) }
    const { node } = menu, cy = node.y + 11
    ctx.fillStyle = PALETTE.w
    for (let x = node.x + node.w / 2; x < node.x + node.w * 4.5; x += 4) ctx.fillRect(x, cy, 2, 2)
    for (let i = 0; i < LEVELS_PER_WORLD; i++) {
      const index = world * LEVELS_PER_WORLD + i, cx = Math.floor(node.x + node.w * (i + 0.5)), chosen = index === cursor, won = stars[index] || 0, lift = chosen && Math.floor(time * 4) % 2 ? 1 : 0
      ctx.fillStyle = PALETTE.k; ctx.fillRect(cx - 9, node.y + 3 - lift, 18, 18); ctx.fillRect(cx - 8, node.y + 2 - lift, 16, 20)
      ctx.fillStyle = PALETTE[chosen ? 'y' : won ? 'G' : 'E']; ctx.fillRect(cx - 8, node.y + 4 - lift, 16, 16); ctx.fillRect(cx - 7, node.y + 3 - lift, 14, 18)
      letters.draw(ctx, String(i + 1), cx + 1, node.y + 5 - lift, { align: 'center', ink: chosen ? 'k' : 'w' })
      for (let s = 0; s < 3; s++) { ctx.fillStyle = PALETTE[s < won ? 'y' : 'u']; ctx.fillRect(cx - 7 + s * 5, node.y + 26, 4, 2); ctx.fillRect(cx - 6 + s * 5, node.y + 25, 2, 4) }
    }
    letters.draw(ctx, LEVELS[cursor].name, menu.info.x, menu.info.y, { align: 'center', ink: 'w' })
    const { start } = menu, press = Math.floor(time * 2.4) % 2
    ctx.fillStyle = PALETTE.k; ctx.fillRect(start.x, start.y + 2, start.w, start.h - 2)
    ctx.fillStyle = PALETTE.R; ctx.fillRect(start.x + 1, start.y + start.h - 5, start.w - 2, 4)
    ctx.fillStyle = PALETTE.r; ctx.fillRect(start.x + 1, start.y + 1, start.w - 2, start.h - 6)
    ctx.fillStyle = PALETTE.m; ctx.fillRect(start.x + 2, start.y + 1, start.w - 4, 1)
    const word = localize('시작하기', 'Start'), half = letters.measure(word) / 2, mid = start.x + start.w / 2, ty = start.y + Math.floor((start.h - 14) / 2)
    letters.draw(ctx, word, mid + 4, ty, { align: 'center', shadow: 'R' })
    ctx.fillStyle = PALETTE.y; for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(mid - half - 8 + i + press), ty + 3 + i, 1, 7 - i * 2)
  }
  function drawEnding() {
    const { w, h } = shape
    ctx.fillStyle = PALETTE.k; ctx.fillRect(0, 0, w, h)
    const random = seeded(3)
    for (let i = 0; i < 60; i++) { ctx.fillStyle = PALETTE[['w', 'E', 'p'][i % 3]]; ctx.fillRect(Math.floor((random() * w - time * (4 + (i % 3) * 6) + w * 40) % w), Math.floor(random() * h), 1 + (i % 7 === 0), 1) }
    const [planet, rocket] = art.worlds[5].scenery, total = view.stars.reduce((sum, value) => sum + value, 0), y = Math.floor(h * 0.42)
    ctx.drawImage(planet[0], Math.floor(w * 0.72), Math.floor(h * 0.2)); ctx.drawImage(rocket[0], Math.floor(w * 0.14), Math.floor(h * 0.24) + (Math.floor(time * 2) % 2))
    letters.draw(ctx, localize('코딩 마스터!', 'Coding master!'), w / 2, 10, { align: 'center', ink: 'y', scale: w < 200 ? 1 : 2, shadow: 'O' })
    const jump = [0, 3, 5, 3][Math.floor(time * 6) % 4]
    ctx.drawImage(art.cat.happy, w / 2 - 16, y - jump, 32, 32); ctx.drawImage(art.star, w / 2 - 16, y - 32 - jump, 32, 32)
    letters.wrap(view.line, w - 20).slice(0, 3).forEach((line, i) => letters.draw(ctx, line, w / 2, y + 36 + i * LINE, { align: 'center' }))
    letters.draw(ctx, `${total} / ${LEVELS.length * 3}`, w / 2 + 8, h - 18, { align: 'center', ink: 'y' }); ctx.drawImage(art.small, w / 2 - 32, h - 15)
  }

  /* ── 전원 켜기와 화면 바꾸기 ── */
  function drawBoot() {
    const { w, h } = shape, fall = Math.min(1, boot / 1), y = Math.round(-14 + (h / 2 + 6) * (1 - (1 - fall) ** 2))
    ctx.fillStyle = PALETTE.l; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = PALETTE.d
    letters.draw(ctx, 'IAN POCKET', w / 2, y, { align: 'center', ink: 'd', scale: 2 })
    if (boot > 1.05) letters.draw(ctx, localize('고양이를 별까지 데려가 줘', 'Lead the cat to the star'), w / 2, h / 2 + 24, { align: 'center', ink: 'G' })
  }
  function drawWipe() {
    const { w, h } = shape, progress = wipe / WIPE_TIME, size = 16, cols = Math.ceil(w / size), rows = Math.ceil(h / size)
    ctx.fillStyle = PALETTE.k
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const wide = Math.round(size * Math.min(1, Math.max(0, (1 - progress) * 2.2 - (col + row) / (cols + rows) * 1.1)))
      if (wide > 0) ctx.fillRect(col * size + Math.floor((size - wide) / 2), row * size + Math.floor((size - wide) / 2), wide, wide)
    }
  }
  function draw() {
    ctx.imageSmoothingEnabled = false
    if (boot < BOOT_TIME) { drawBoot(); return }
    if (view.screen === 'menu') drawMenu()
    else if (view.screen === 'ending') drawEnding()
    else { drawField(); drawStatus(); drawPanel() }
    if (wipe !== null) drawWipe()
  }

  /* ── 시간 ── */
  const burst = (x, y, inks, many = 10) => { for (let i = 0; i < many; i++) { const a = (i / many) * Math.PI * 2; puffs.push({ x: x * T + 8, y: y * T + 8, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34, life: 0.45, size: 1 + (i % 2), ink: inks[i % inks.length] }) } }
  function advance(dt) {
    const { steps, outcome, at } = run.result, step = steps[run.next]
    run.clock += dt
    if (!step) { if (run.clock > 0.15) finish(outcome, at); return }
    const part = Math.min(1, run.clock / WALK_TIME), dir = step.dir, frameB = Math.floor(run.clock / 0.09) % 2
    if (run.told !== run.next) { run.told = run.next; emit({ type: 'step', index: step.index, kind: step.type }) }
    cat.pose = dir === 'right' ? (frameB ? 'rightB' : 'rightA') : dir === 'left' ? (frameB ? 'rightB~' : 'rightA~') : dir === 'up' ? (frameB ? 'up~' : 'up') : (frameB ? 'down~' : 'down')
    if (step.type === 'bump') {
      const reach = part < 0.5 ? part * 0.8 : (1 - part) * 0.8
      cat.x = step.from.x + (step.to.x - step.from.x) * reach; cat.y = step.from.y + (step.to.y - step.from.y) * reach
      if (part >= 0.5 && !run.hit) { run.hit = true; run.jolt = prefersCalm() ? 0 : 0.25; emit({ type: 'bump' }); burst((step.from.x + step.to.x) / 2, (step.from.y + step.to.y) / 2, ['w', 'y', 'o']) }
      if (part >= 0.5) cat.pose = 'dizzy'
      if (run.clock >= STEP_TIME) finish(outcome, at)
      return
    }
    cat.x = step.from.x + (step.to.x - step.from.x) * part; cat.y = step.from.y + (step.to.y - step.from.y) * part
    if (part < 1 || run.clock < STEP_TIME) return
    run.trail.push(step.from); run.next++; run.clock = 0
    if (step.type === 'gem') { taken = [...taken, step.gem]; emit({ type: 'gem', count: taken.length }); burst(step.to.x, step.to.y, ['m', 'w', 'r']) }
    if (step.type === 'star') { burst(step.to.x, step.to.y, ['y', 'w', 'o'], 16); finish(outcome, at) }
  }
  function finish(outcome, at) {
    run.done = true; run.endAt = time
    cat.pose = outcome === 'clear' ? 'happy' : outcome === 'bump' ? 'dizzy' : 'idle'
    emit({ type: 'end', outcome, at })
  }
  let beatClock = 0, beat = 0
  function tick(now) {
    frame = gameClock.requestAnimationFrame(tick)
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000)
    last = now; time += dt
    if (boot < BOOT_TIME) boot += dt
    if (wipe !== null && (wipe += dt) >= WIPE_TIME) wipe = null
    if (run?.jolt > 0) run.jolt -= dt
    if (run && !run.done) advance(dt)
    if (typed < 200) typed += dt * 34
    puffs = puffs.filter((puff) => (puff.life -= dt) > 0)
    for (const puff of puffs) { puff.x += puff.vx * dt; puff.y += puff.vy * dt }
    beatClock += dt
    while (beatClock >= 0.13) { beatClock -= 0.13; if (boot >= BOOT_TIME) emit({ type: 'beat', beat: beat++, world: view.screen === 'play' ? view.level.world : view.world }) }
    draw()
  }

  const rebake = () => { letters.forget(); draw() }
  document.fonts?.addEventListener('loadingdone', rebake)
  document.fonts?.load(...FONT_REQUEST).catch(() => {})
  frame = gameClock.requestAnimationFrame(tick)

  return {
    /** 액정을 세로형/가로형으로 바꾼다. */
    reshape(name) { shape = SCREENS[name]; canvas.width = shape.w; canvas.height = shape.h; groundKey = ''; draw() },
    show(patch) {
      if (patch.hint !== undefined && (patch.hint !== view.hint || patch.level !== view.level)) typed = prefersCalm() ? 999 : 0
      view = { ...view, ...patch }
      draw()
    },
    skipBoot() { boot = BOOT_TIME },
    wipe() { wipe = prefersCalm() ? null : 0 },
    /** 고양이를 출발 칸에 되돌린다. */
    home(level) { run = null; taken = []; puffs = []; cat = { ...level.start, pose: 'idle' } },
    run(level, result) {
      this.home(level)
      run = { result, next: 0, clock: 0, told: -1, trail: [], hit: false, jolt: 0, done: false, endAt: 0 }
    },
    dispose() { document.fonts?.removeEventListener('loadingdone', rebake); gameClock.cancelAnimationFrame(frame) },
  }
}
