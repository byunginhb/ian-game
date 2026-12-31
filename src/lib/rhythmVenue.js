/** 관객석에서 바라본 공연장. 무거운 그림은 모두 미리 굽고, 매 프레임에는 붙이고 밝기만 바꾼다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { SETS } from './rhythmSets.js'
import { ROWS, readShow, spreadRows } from './rhythmShow.js'

const TAU = Math.PI * 2
const BLACK = '#07080a'
const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(',')
const mix = (a, b, t) => a + (b - a) * t

/** 화면 밖의 등에서 내려오는 빛기둥 한 줄기. 위에서 좁고 아래로 퍼지며 연기 속에서 옅어진다. */
function bakeBeam(color) {
  const w = 128, h = 320, canvas = canvasOf(w, h), c = canvas.getContext('2d'), tint = rgb(color)
  for (let i = 0; i < 26; i++) {
    const t = i / 26, spread = mix(0.5, 0.06, t), fall = c.createLinearGradient(0, 0, 0, h)
    fall.addColorStop(0, `rgba(${tint},.2)`); fall.addColorStop(0.3, `rgba(${tint},.085)`); fall.addColorStop(0.65, `rgba(${tint},.035)`); fall.addColorStop(1, `rgba(${tint},0)`)
    c.fillStyle = fall; c.beginPath()
    c.moveTo(w / 2 - 3, 0); c.lineTo(w / 2 + 3, 0); c.lineTo(w / 2 + w * spread, h); c.lineTo(w / 2 - w * spread, h); c.fill()
  }
  return canvas
}

function bakeGlow(size, color, core) {
  const canvas = canvasOf(size, size), c = canvas.getContext('2d'), r = size / 2, tint = rgb(color)
  const glow = c.createRadialGradient(r, r, 0, r, r, r)
  glow.addColorStop(0, `rgba(${tint},${core})`); glow.addColorStop(0.3, `rgba(${tint},${core * 0.35})`); glow.addColorStop(1, `rgba(${tint},0)`)
  c.fillStyle = glow; c.fillRect(0, 0, size, size)
  return canvas
}

/** 손에 든 응원봉: 손목, 봉, 번지는 빛. */
function bakeStick(color, size) {
  const canvas = canvasOf(size, size * 1.7), c = canvas.getContext('2d'), x = size / 2, top = size * 0.34
  c.drawImage(bakeGlow(Math.ceil(size), color, 0.85), 0, 0, size, size * 1.25)
  c.lineCap = 'round'
  c.strokeStyle = '#020304'; c.lineWidth = size * 0.15; c.beginPath(); c.moveTo(x, size * 1.02); c.lineTo(x, size * 1.62); c.stroke()
  c.strokeStyle = color; c.lineWidth = size * 0.17; c.beginPath(); c.moveTo(x, top); c.lineTo(x, size * 0.94); c.stroke()
  c.strokeStyle = '#fffdf4'; c.lineWidth = size * 0.08; c.beginPath(); c.moveTo(x, top); c.lineTo(x, size * 0.9); c.stroke()
  return canvas
}

/** 뒷모습 한 사람. 무대 빛이 머리와 어깨 윤곽에만 걸린다. */
function person(c, x, y, s, random, rim) {
  const lean = (random() - 0.5) * s * 0.12, head = s * (0.155 + random() * 0.025), top = y - s * (0.9 + random() * 0.16), hair = random()
  const hx = x + lean, hy = top + head, neck = hy + head * 1.05, broad = s * (0.36 + random() * 0.08)
  const body = () => {
    c.beginPath(); c.moveTo(x - broad * 1.02, y + s * 0.5)
    c.lineTo(x - broad, neck + s * 0.3)
    c.quadraticCurveTo(x - broad, neck + s * 0.1, x - broad * 0.6, neck + s * 0.07)
    c.quadraticCurveTo(hx - head * 0.6, neck + s * 0.03, hx - head * 0.55, neck - head * 0.4)
    c.lineTo(hx + head * 0.55, neck - head * 0.4)
    c.quadraticCurveTo(hx + head * 0.6, neck + s * 0.03, x + broad * 0.6, neck + s * 0.07)
    c.quadraticCurveTo(x + broad, neck + s * 0.1, x + broad, neck + s * 0.3)
    c.lineTo(x + broad * 1.02, y + s * 0.5); c.fill()
    c.beginPath(); c.ellipse(hx, hy, head * 0.88, head * 1.08, 0, 0, TAU)
    for (const side of [-1, 1]) { c.moveTo(hx + side * head * 0.88, hy); c.ellipse(hx + side * head * 0.9, hy + head * 0.1, head * 0.16, head * 0.26, 0, 0, TAU) }
    c.fill(); c.beginPath()
    if (hair < 0.18) c.arc(hx, top - head * 0.18, head * 0.42, 0, TAU) // 올림머리
    else if (hair < 0.42) c.roundRect(hx - head * 1.08, top + head * 0.1, head * 2.16, head * 2.7, head) // 긴 머리
    else if (hair < 0.54) { c.ellipse(hx - head, top + head * 0.7, head * 0.42, head * 0.62, 0.5, 0, TAU); c.moveTo(hx + head * 1.3, top + head * 0.7); c.ellipse(hx + head, top + head * 0.7, head * 0.42, head * 0.62, -0.5, 0, TAU) } // 양 갈래
    else if (hair < 0.68) { c.arc(hx, hy - head * 0.1, head * 1.02, Math.PI, 0); c.rect(hx - head * 1.02, hy - head * 0.2, head * 2.04, head * 0.26) } // 모자
    c.fill()
  }
  c.fillStyle = rim; body()
  c.save(); c.translate(0, Math.max(0.9, s * 0.045)); c.fillStyle = '#050608'; body(); c.restore()
}

/** 무대를 채운 연기. 작게 구워 크게 늘려서 부드럽게 만든다. */
function bakeHaze(colors) {
  const canvas = canvasOf(256, 96), c = canvas.getContext('2d'), random = seeded(31)
  for (let i = 0; i < 46; i++) {
    const x = random() * 256, y = 30 + random() * 60, r = 16 + random() * 34, tint = rgb(colors[i % 2])
    for (const at of [x - 256, x, x + 256]) {
      const puff = c.createRadialGradient(at, y, 0, at, y, r)
      puff.addColorStop(0, `rgba(${tint},${0.05 + random() * 0.07})`); puff.addColorStop(1, `rgba(${tint},0)`)
      c.fillStyle = puff; c.fillRect(at - r, y - r, r * 2, r * 2)
    }
  }
  return canvas
}

export function createVenue({ read, scene }) {
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)')
  const look = { lanes: [0, 0, 0, 0, 0] }, flare = [0, 0, 0, 0, 0]
  let view = null, dirty = true, art = null, rows = 0, crowd = 0.55, clock = 0

  function bakeRoom(W, H, dpr, place, colors) {
    const canvas = canvasOf(W * dpr, H * dpr), c = canvas.getContext('2d'), { cx, floor, led, wing } = place
    c.scale(dpr, dpr); c.fillStyle = BLACK; c.fillRect(0, 0, W, H)
    // 무대 뒤 어둠 속에 겨우 보이는 주름 막
    const left = cx - wing, right = cx + wing
    for (let x = left; x < right; x += 13) { c.fillStyle = `rgba(255,255,255,${0.012 + 0.016 * Math.abs(Math.sin(x * 0.31))})`; c.fillRect(x, 0, 7, floor) }
    // 무대 뒤에서 막을 비추는 빛
    c.globalCompositeOperation = 'lighter'
    for (const [i, at] of [[0, -0.62], [1, 0.62], [1, -0.2], [0, 0.2]]) {
      const x = cx + at * wing, r = Math.max(60, floor * 0.95), wash = c.createRadialGradient(x, floor, 0, x, floor, r), tint = rgb(colors[i])
      wash.addColorStop(0, `rgba(${tint},.3)`); wash.addColorStop(0.5, `rgba(${tint},.09)`); wash.addColorStop(1, `rgba(${tint},0)`)
      c.fillStyle = wash; c.fillRect(left, 0, right - left, floor)
    }
    // 무대 앞 관객 머리 위로 쏟아지는 빛
    const spill = c.createLinearGradient(0, floor, 0, floor + (H - floor) * 0.6)
    spill.addColorStop(0, `rgba(${rgb(colors[0])},.34)`); spill.addColorStop(0.35, `rgba(${rgb(colors[1])},.12)`); spill.addColorStop(1, `rgba(${rgb(colors[1])},0)`)
    c.fillStyle = spill; c.fillRect(0, floor, W, H - floor)
    c.globalCompositeOperation = 'source-over'
    // 천장 철골
    c.strokeStyle = '#30353c'; c.lineWidth = 2; c.beginPath()
    for (const y of [place.truss - 7, place.truss + 5]) { c.moveTo(left, y); c.lineTo(right, y) }
    for (let x = left; x < right; x += 14) { c.moveTo(x, place.truss - 7); c.lineTo(x + 7, place.truss + 5); c.lineTo(x + 14, place.truss - 7) }
    c.stroke()
    // 매단 스피커
    const box = Math.max(7, led.h * 0.085)
    if (led.x - left > box * 5) for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const x = cx + side * (wing - box * 1.8) - side * i * i * box * 0.035, y = place.truss + 10 + i * box * 1.08
      c.fillStyle = '#121418'; c.fillRect(x - box, y, box * 2, box); c.fillStyle = '#23272d'; c.fillRect(x - box, y, box * 2, 1.2)
      c.fillStyle = '#08090b'; c.fillRect(x - box * 0.8, y + box * 0.28, box * 1.6, box * 0.5)
    }
    // 반들거리는 무대 바닥과 앞면
    const deck = c.createLinearGradient(0, floor - place.deck, 0, floor)
    deck.addColorStop(0, '#0c0e11'); deck.addColorStop(0.7, '#2b3037'); deck.addColorStop(1, '#50575f')
    c.fillStyle = deck; c.beginPath(); c.moveTo(left + 12, floor - place.deck); c.lineTo(right - 12, floor - place.deck); c.lineTo(right, floor); c.lineTo(left, floor); c.fill()
    c.fillStyle = '#0a0b0e'; c.fillRect(left, floor, right - left, place.lip)
    c.fillStyle = `rgba(${rgb(colors[0])},.6)`; c.fillRect(left, floor + place.lip - 1.5, right - left, 1.5)
    // 큰 화면의 틀
    if (led.h > 30) { c.fillStyle = '#17191d'; c.fillRect(led.x - 5, led.y - 5, led.w + 10, led.h + 10); c.fillStyle = '#030405'; c.fillRect(led.x, led.y, led.w, led.h) }
    return canvas
  }

  /** 세트 조명 관. 번짐까지 구워 두고 밝기만 바꾼다. */
  function bakeSet(place, dpr, name, colors) {
    return ['a', 'b'].map((part, i) => {
      const w = place.wing * 2, h = place.floor - place.deck - place.setTop, canvas = canvasOf(w * dpr, (h + 20) * dpr), c = canvas.getContext('2d')
      if (h < 24) return canvas
      c.scale(dpr, dpr); c.lineCap = c.lineJoin = 'round'; c.beginPath()
      SETS[name][part](c, w, h)
      const tint = rgb(colors[i])
      for (const [width, alpha] of [[14, 0.07], [8, 0.13], [4, 0.45]]) { c.lineWidth = width; c.strokeStyle = `rgba(${tint},${alpha})`; c.stroke() }
      c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke()
      return canvas
    })
  }

  /** 화면 알갱이. 켜진 색 위에 얹어 진짜 LED처럼 점으로 갈라 보인다. */
  function bakeGrid(led, dpr) {
    const canvas = canvasOf(led.w * dpr, led.h * dpr), c = canvas.getContext('2d'), gap = Math.max(4, led.h / 34)
    c.scale(dpr, dpr); c.fillStyle = 'rgba(3,4,5,.82)'
    for (let x = 0; x < led.w; x += gap) c.fillRect(x + gap * 0.7, 0, gap * 0.3, led.h)
    for (let y = 0; y < led.h; y += gap) c.fillRect(0, y + gap * 0.7, led.w, gap * 0.3)
    return canvas
  }

  function bakeCrowd(W, H, dpr, place, colors) {
    const random = seeded(77), list = [], span = place.end - place.floor
    for (let r = 0; r < ROWS; r++) {
      const t = r / (ROWS - 1), size = mix(place.small, place.big, t ** 1.25), y = place.floor + place.lip + 5 + span * 0.96 * t ** 1.55
      const gap = size * 0.86, edge = place.aisle(y - size * 0.6) + size * 0.36, people = []
      for (let x = place.cx % gap - gap * (r % 2 ? 1.5 : 1); x < W + gap; x += gap) {
        const at = x + (random() - 0.5) * gap * 0.3
        if (Math.abs(at - place.cx) > edge) people.push({ x: at, y: y + (random() - 0.5) * size * 0.16, order: random(), sway: random(), hand: random() < 0.5 ? -1 : 1, color: random() < 0.68 ? 0 : 1 })
      }
      // 짝수·홀수가 번갈아 뛰고, 뒤의 두 묶음은 공연이 잘될수록 채워지는 자리다.
      const height = size * 1.62, strips = [0, 1, 2, 3].map(() => canvasOf(W * dpr, height * dpr))
      strips.forEach((strip, group) => {
        const c = strip.getContext('2d'); c.scale(dpr, dpr)
        people.forEach((one, i) => {
          one.group = one.order < 0.56 ? i % 2 : 2 + i % 2
          if (one.group === group) person(c, one.x, one.y - y + size * 1.12, size, random, `rgba(${rgb(colors[one.color])},${mix(0.95, 0.5, t)})`)
        })
      })
      list.push({ y, size, height, people, strips, stick: colors.map((color) => bakeStick(color, Math.max(9, size * 0.6) * dpr)) })
    }
    return list
  }

  function bake() {
    const { set, colors, place } = scene(view.width, view.height), { width: W, height: H, dpr } = view
    art = {
      place, colors, room: bakeRoom(W, H, dpr, place, colors), sets: bakeSet(place, dpr, set, colors), crowd: bakeCrowd(W, H, dpr, place, colors),
      beams: colors.map(bakeBeam), lamps: colors.map((color) => bakeGlow(64, color, 1)), haze: bakeHaze(colors), grid: place.led.h > 30 ? bakeGrid(place.led, dpr) : null,
    }
    dirty = false
  }

  function drawScreen(c, live) {
    const { led } = art.place
    if (!art.grid) return
    const cols = 25, cell = led.w / cols
    c.fillStyle = 'rgba(4,5,7,.9)'; c.fillRect(led.x, led.y, led.w, led.h)
    for (let i = 0; i < cols; i++) {
      const lane = Math.min(4, Math.floor(i / 5)), wave = 0.5 + 0.5 * Math.sin(look.beat * Math.PI / 2 + i * 0.7)
      const level = live.idle ? 0.12 + 0.12 * wave : 0.07 + 0.1 * wave + look.lanes[lane] * (0.72 - Math.abs(i % 5 - 2) * 0.13) + flare[lane] * 0.12
      const tall = Math.min(1, level) * led.h
      c.fillStyle = art.colors[(lane + look.scene) % 2]; c.globalAlpha = 0.34 + 0.4 * look.lanes[lane]
      c.fillRect(led.x + i * cell, led.y + led.h - tall, cell, tall)
    }
    c.globalAlpha = 1
    c.drawImage(art.grid, led.x, led.y, led.w, led.h)
  }

  function drawLights(c, live, calm) {
    const { place } = art, swing = calm ? 0.05 : 0.2, reach = place.reach
    const beam = (index, x, y, angle, power, width) => {
      if (power < 0.02) return
      c.save(); c.translate(x, y); c.rotate(angle); c.globalAlpha = Math.min(1, power)
      c.drawImage(art.beams[index], -width / 2, 0, width, reach); c.restore()
      c.globalAlpha = Math.min(1, power * 0.9); const s = 16 + power * 20
      c.drawImage(art.lamps[index], x - s / 2, y - s / 2, s, s)
    }
    c.globalCompositeOperation = 'lighter'
    const hold = calm ? 0.45 : 1
    // 건반 다섯 줄에 빛기둥 하나씩. 그 줄의 음이 울릴 때 정확히 켜진다.
    for (let lane = 0; lane < 5; lane++) {
      const side = lane - 2, x = place.cx + side * place.wing * 0.4, turn = Math.sin(look.beat * Math.PI / 8 + side * 0.8 + look.scene)
      const power = live.idle ? 0.55 + 0.15 * turn : 0.26 + look.lanes[lane] * 0.55 * hold + flare[lane] * 0.2
      beam((lane + look.scene) % 2, x, place.truss + 4, -side * 0.1 + turn * swing, power, 150 + place.wing * 0.16)
    }
    // 무대 양 끝에서 관객석 위를 훑는 빛
    if (look.scene % 2 || live.idle) for (const side of [-1, 1]) {
      const turn = Math.sin(look.beat * Math.PI / 16 + side)
      beam(side > 0 ? 0 : 1, place.cx + side * place.wing * 0.96, place.truss + 8, side * (0.62 + turn * swing), 0.34 + look.pulse * 0.24 * hold, 170)
    }
    // 관객석이 반쯤 켜지면 레이저가 부채꼴로 펼쳐진다.
    const laser = Math.max(0, Math.min(1, (rows - 4) / 3)) * (calm ? 0.4 : 1)
    if (laser > 0) for (const side of [-1, 1]) {
      const x = place.cx + side * place.wing * 0.86, y = place.floor - place.deck
      c.strokeStyle = art.colors[side > 0 ? 1 : 0]; c.lineWidth = 1.2; c.globalAlpha = laser * (0.34 + 0.34 * look.pulse); c.beginPath()
      for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 2 - side * (0.12 + i * 0.13 + (calm ? 0 : Math.sin(look.beat * Math.PI / 4) * 0.12))
        c.moveTo(x, y); c.lineTo(x + Math.cos(angle) * reach * 1.6, y + Math.sin(angle) * reach * 1.6)
      }
      c.stroke()
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  }

  function drawCrowd(c, calm, dpr) {
    const W = view.width, thrill = Math.min(1, rows / ROWS)
    const hop = Math.abs(Math.sin(look.beat * Math.PI / 2)), other = Math.abs(Math.cos(look.beat * Math.PI / 2))
    art.crowd.forEach((row, r) => {
      const lit = Math.max(0, Math.min(1, rows - r)), jump = calm ? 0 : row.size * (0.03 + 0.24 * thrill * lit)
      for (let group = 0; group < 4; group++) {
        const here = group < 2 ? 1 : Math.max(0, Math.min(1, (crowd - (group === 2 ? 0.6 : 0.8)) * 6))
        if (!here) continue
        c.globalAlpha = here
        c.drawImage(row.strips[group], 0, row.y - row.size * 1.12 - (group % 2 ? hop : other) * jump, W, row.height)
      }
      if (!lit) return
      c.globalCompositeOperation = 'lighter'
      const width = row.stick[0].width / dpr, height = row.stick[0].height / dpr
      for (const one of row.people) {
        if (one.group > 1 && crowd < (one.group === 2 ? 0.7 : 0.9)) continue
        // 켜지는 순간도 가운데에서 바깥으로 번진다.
        const on = Math.min(1, Math.max(0, lit * 2 - Math.abs(one.x - art.place.cx) / W))
        if (on <= 0) continue
        const wave = calm ? 0.12 : Math.sin(look.beat * Math.PI + one.sway * 0.7 - one.x * 0.006 + r * 0.35)
        const lift = calm ? 0 : (one.group % 2 ? hop : other) * jump, x = one.x + one.hand * row.size * 0.3 + wave * row.size * 0.24
        c.globalAlpha = on * (0.78 + 0.22 * one.sway)
        c.drawImage(row.stick[one.color], x - width / 2, one.y - row.size * (1.02 + one.sway * 0.14) - height * 0.86 - lift, width, height)
      }
      c.globalCompositeOperation = 'source-over'
    })
    c.globalAlpha = 1
  }

  return {
    layout(next) { view = next; dirty = true },
    step: () => [],
    refresh() { dirty = true },
    flare(lane) { flare[lane] = 1 },
    animate(dt) {
      const live = read()
      clock += dt * 1000
      rows = spreadRows(rows, live.rows, dt)
      crowd += (live.attendance - crowd) * Math.min(1, dt * 1.5)
      for (let lane = 0; lane < 5; lane++) flare[lane] *= Math.exp(-dt / 0.16)
    },
    draw(c) {
      if (dirty) bake()
      const live = read(), calm = quiet.matches
      if (live.show) readShow(live.show, live.time, look)
      else { look.beat = clock / 900; look.pulse = 0; look.scene = 0; look.lanes.fill(0) }
      const { place, room, sets } = art, W = view.width, H = view.height
      c.drawImage(room, 0, 0, W, H)
      const setTall = place.floor - place.deck - place.setTop + 20, warm = calm ? 0.25 : 0.5
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = live.idle ? 0.5 : 0.42 + look.pulse * warm; c.drawImage(sets[0], place.cx - place.wing, place.setTop, place.wing * 2, setTall)
      c.globalAlpha = live.idle ? 0.35 : 0.3 + (look.scene % 2 ? 0.45 : 0.15); c.drawImage(sets[1], place.cx - place.wing, place.setTop, place.wing * 2, setTall)
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1
      drawScreen(c, live)
      drawLights(c, live, calm)
      // 두 겹의 연기가 서로 다른 빠르기로 흐른다.
      const tall = place.floor * 0.75, wide = Math.max(W, 700)
      c.globalCompositeOperation = 'lighter'
      for (const [speed, alpha, up] of [[0.012, 0.75, 0], [-0.007, 0.5, 0.2]]) {
        const slide = calm ? 0 : ((clock * speed) % wide + wide) % wide
        c.globalAlpha = alpha * (0.75 + look.pulse * (calm ? 0.05 : 0.25))
        for (let x = -slide; x < W; x += wide) c.drawImage(art.haze, x, place.floor - tall * (0.82 + up), wide, tall)
      }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1
      drawCrowd(c, calm, view.dpr)
    },
  }
}

