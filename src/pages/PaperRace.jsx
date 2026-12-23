import { localize } from '../lib/locale.js'
import { useState, useEffect, useRef } from 'react'
import { gameClock } from '../lib/gameClock'
import { EL, MOVES } from './paperElements'
import { makeTrack, at, createRace, stepRace, ranking, HALF_WIDTH } from './paperRaceSim'

// 레이스 화면: 계산은 paperRaceSim.js, 여기는 입체 그리기와 카메라 연출만 맡는다.
const NEAR = 0.4
const rnd = (a, b) => a + Math.random() * (b - a)
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const SCENERY = ['🌳', '🌲', '🌴', '🌳', '🌻', '🪨', '🎪', '🏠', '🎈', '🌵']
const ITEM_ICON = { boost: '🚀', shot: '💥', shield: '🛡️' }
const TRACK = makeTrack()
// 길 옆 풍경: 길에서 충분히 떨어뜨리고 결승선 둘레는 비워서 카메라를 가리지 않게 한다
const PROPS = TRACK.pts.flatMap((p, i) => (i % 5 || i < 12 || i > TRACK.pts.length - 16 ? [] : [1, -1].map((side) => {
  const lat = side * (HALF_WIDTH + 7 + ((i * 37 + side * 11) % 14))
  return { x: p.x - p.tz * lat, z: p.z + p.tx * lat, emoji: SCENERY[(i * 7 + side + 20) % SCENERY.length], h: 5 + ((i * 13) % 5) }
})))

// 카메라가 시간에 따라 바꿔 잡는 장면(중계 방송처럼 자른다)
const sceneAt = (t) => (t < 4.5 ? 'chase' : t < 7.5 ? 'side' : t < 12 ? 'pack' : t < 15 ? 'heli' : t < 19 ? 'front' : 'low')

function Race({ racers: S, sfx, onExit, onRematch, onWin }) {
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const [count, setCount] = useState('3')
  const [note, setNote] = useState('')
  const [order, setOrder] = useState(() => S.map((_, i) => i))
  const [result, setResult] = useState(null)

  useEffect(() => {
    const stage = stageRef.current, cv = canvasRef.current, ctx = cv.getContext('2d')
    const state = createRace(TRACK, S)
    const L = TRACK.L
    const imgs = S.map((s) => { if (!s.img) return null; const im = new Image(); im.src = s.img; return im })
    const parts = []
    const cam = { x: 0, y: 9, z: -20, lx: 0, ly: 1, lz: 0 }
    let raf = 0, last = gameClock.now(), acc = 0, W = 0, H = 0, F = 300
    let clock = -3.2 // 출발 전 카운트다운(음수) → 출발 뒤 경과 시간
    let scene = '', anchor = 0, shakeT = 0, flash = 0, tick = 0, leadWas = -1, endT = 0, shownCount = '3', sentOrder = ''
    let fwd, right, up

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = stage.clientWidth
      H = stage.clientHeight
      cv.width = W * dpr
      cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      F = Math.max(W, H) * 0.62
    }
    resize()
    window.addEventListener('resize', resize)

    const say = (text) => setNote(text)
    const spot = (r) => at(TRACK, r.s, r.lat)
    const puff = (x, y, z, color, n, power = 1) => {
      for (let k = 0; k < n; k++) parts.push({ x, y, z, vx: rnd(-1, 1) * power, vy: rnd(0.3, 1.6) * power, vz: rnd(-1, 1) * power, life: 0, max: rnd(18, 40), color, size: rnd(0.12, 0.3) })
    }

    // ── 카메라 ──
    const setCam = (px, py, pz, lx, ly, lz, snap) => {
      const k = snap ? 1 : 0.12
      cam.x += (px - cam.x) * k; cam.y += (py - cam.y) * k; cam.z += (pz - cam.z) * k
      cam.lx += (lx - cam.lx) * k; cam.ly += (ly - cam.ly) * k; cam.lz += (lz - cam.lz) * k
    }
    const chase = (r, dist, h, snap) => {
      const p = at(TRACK, r.s - dist, r.lat * 0.5), l = at(TRACK, r.s + 8, r.lat * 0.6)
      setCam(p.x, h, p.z, l.x, 1.2, l.z, snap)
    }
    const direct = () => {
      const ord = ranking(state), lead = state.racers[ord[0]]
      if (clock < 0) {
        // 출발 전: 출발선을 높은 곳에서 낮은 곳으로 빙 돌며 보여 준다
        const k = clock + 3.2, c = at(TRACK, -5), a = 2.5 + k * 0.55, rad = 16 - k * 1.3
        setCam(c.x + Math.cos(a) * rad, 8.5 - k * 1.7, c.z + Math.sin(a) * rad, c.x, 1.2, c.z, scene !== 'grid')
        scene = 'grid'
        return
      }
      const next = lead.s > L - 26 || state.winTime !== null ? 'finish' : sceneAt(clock)
      let snap = next !== scene
      if (snap && next === 'side') anchor = lead.s + 24
      if (next === 'side' && lead.s > anchor + 16) { anchor = lead.s + 24; snap = true }
      scene = next
      if (scene === 'chase') chase(lead, 13, 6.5, snap)
      else if (scene === 'low') chase(lead, 10, 4.4, snap)
      else if (scene === 'pack') chase(state.racers[ord[Math.min(2, ord.length - 1)]], 12, 6, snap) // 가운데 선수 뒤에서 선두 다툼을 본다
      else if (scene === 'side') {
        // 길가에 세워 둔 카메라: 선수들이 달려와 스쳐 지나간다
        const p = at(TRACK, anchor, HALF_WIDTH + 2.5), l = spot(lead)
        setCam(p.x, 1.8, p.z, l.x, 1.5, l.z, snap)
      } else if (scene === 'heli') {
        const p = at(TRACK, lead.s - 17), l = at(TRACK, lead.s - 4)
        setCam(p.x, 26, p.z, l.x, 0, l.z, snap)
      } else if (scene === 'front') {
        // 선두 앞에서 뒤돌아보며 쫓아오는 무리를 비춘다
        const p = at(TRACK, lead.s + 10, lead.lat + 3), l = at(TRACK, lead.s - 6, lead.lat * 0.5)
        setCam(p.x, 2.6, p.z, l.x, 1.4, l.z, snap)
      } else {
        // 결승선 옆: 1등이 들어온 뒤에는 결승선을 계속 비춘다
        const p = at(TRACK, L + 10, -(HALF_WIDTH + 1.5)), l = state.winTime === null ? spot(lead) : at(TRACK, L - 3)
        setCam(p.x, 2.6, p.z, l.x, 1.5, l.z, snap)
      }
    }
    const basis = () => {
      let fx = cam.lx - cam.x, fy = cam.ly - cam.y, fz = cam.lz - cam.z
      const n = Math.hypot(fx, fy, fz) || 1
      fx /= n; fy /= n; fz /= n
      const h = Math.hypot(fx, fz) || 1
      fwd = [fx, fy, fz]
      right = [fz / h, 0, -fx / h]
      up = [fy * right[2] - fz * right[1], fz * right[0] - fx * right[2], fx * right[1] - fy * right[0]]
    }
    const toCam = (x, y, z) => {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z
      return [dx * right[0] + dz * right[2], dx * up[0] + dy * up[1] + dz * up[2], dx * fwd[0] + dy * fwd[1] + dz * fwd[2]]
    }
    // 카메라 앞쪽 부분만 남기고(가까운 면 자르기) 화면에 칠한다
    const fillPoly = (verts, color) => {
      const out = []
      for (let i = 0; i < verts.length; i++) {
        const a = verts[i], b = verts[(i + 1) % verts.length]
        if (a[2] >= NEAR) out.push(a)
        if ((a[2] >= NEAR) !== (b[2] >= NEAR)) {
          const k = (NEAR - a[2]) / (b[2] - a[2])
          out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR])
        }
      }
      if (out.length < 3) return
      ctx.fillStyle = color
      ctx.beginPath()
      out.forEach((v, i) => { const X = W / 2 + (v[0] * F) / v[2], Y = H / 2 - (v[1] * F) / v[2]; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y) })
      ctx.fill()
    }

    const draw = () => {
      basis()
      const sx = shakeT > 0 ? rnd(-6, 6) * shakeT : 0, sy = shakeT > 0 ? rnd(-6, 6) * shakeT : 0
      ctx.save()
      ctx.translate(sx, sy)
      // 하늘과 땅
      const horizon = H / 2 + (fwd[1] / Math.hypot(fwd[0], fwd[2])) * F
      const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizon))
      sky.addColorStop(0, '#3aa0ff'); sky.addColorStop(1, '#c9f0ff')
      ctx.fillStyle = sky
      ctx.fillRect(-10, -10, W + 20, H + 20)
      // 먼 산: 카메라가 돌면 옆으로 흘러가서 방향 감각을 준다
      const yaw = Math.atan2(fwd[0], fwd[2])
      ctx.fillStyle = '#8fd0a8'
      ctx.beginPath()
      ctx.moveTo(-10, horizon + 2)
      for (let x = -10; x <= W + 10; x += 12) {
        const a = yaw + (x - W / 2) / F
        ctx.lineTo(x, horizon - 14 - 16 * Math.abs(Math.sin(a * 3.1)) - 10 * Math.abs(Math.sin(a * 7.3 + 1)))
      }
      ctx.lineTo(W + 10, horizon + 2)
      ctx.fill()
      ctx.fillStyle = '#58c26a'
      ctx.fillRect(-10, horizon, W + 20, H - horizon + 20)

      // 길: 먼 조각부터 칠한다
      const N = TRACK.pts.length
      const edge = TRACK.pts.map((p) => [-HALF_WIDTH - 0.9, -HALF_WIDTH, -0.25, 0.25, HALF_WIDTH, HALF_WIDTH + 0.9].map((lat) => toCam(p.x - p.tz * lat, 0, p.z + p.tx * lat)))
      const segs = []
      for (let i = 0; i < N; i++) {
        const a = edge[i], b = edge[(i + 1) % N], z = (a[2][2] + b[2][2]) / 2
        if (Math.max(a[0][2], a[5][2], b[0][2], b[5][2]) > NEAR && z < 260) segs.push([z, i, a, b])
      }
      segs.sort((p, q) => q[0] - p[0])
      for (const [, i, a, b] of segs) {
        const kerb = i % 2 ? '#ff5a5f' : '#ffffff'
        fillPoly([a[0], a[1], b[1], b[0]], kerb)
        fillPoly([a[4], a[5], b[5], b[4]], kerb)
        fillPoly([a[1], a[4], b[4], b[1]], i < 2 ? '#ffffff' : (i >> 1) % 2 ? '#5b5570' : '#655f7c')
        if (i >= 2 && i % 4 < 2) fillPoly([a[2], a[3], b[3], b[2]], '#ffe14d')
      }

      // 세워 그리는 것들(풍경·상자·선수·효과): 먼 것부터
      const items = []
      const stand = (x, y, z, fn) => { const c = toCam(x, y, z); if (c[2] > NEAR + 0.6 && c[2] < 240) items.push([c[2], W / 2 + (c[0] * F) / c[2], H / 2 - (c[1] * F) / c[2], F / c[2], fn]) }
      ctx.textAlign = 'center'
      for (const p of PROPS) stand(p.x, 0, p.z, (X, Y, k) => { ctx.fillStyle = '#000'; ctx.font = `${Math.min(300, p.h * k)}px serif`; ctx.textBaseline = 'bottom'; ctx.fillText(p.emoji, X, Y) })
      // 결승 아치
      for (const lat of [-HALF_WIDTH - 1.2, HALF_WIDTH + 1.2]) {
        const p = at(TRACK, 0, lat)
        stand(p.x, 0, p.z, (X, Y, k) => { ctx.fillStyle = '#2a1a4d'; ctx.fillRect(X - 0.25 * k, Y - 7.5 * k, 0.5 * k, 7.5 * k) })
      }
      const aL = at(TRACK, 0, -HALF_WIDTH - 1.2), aR = at(TRACK, 0, HALF_WIDTH + 1.2)
      const banner = [toCam(aL.x, 7.5, aL.z), toCam(aR.x, 7.5, aR.z), toCam(aR.x, 5.6, aR.z), toCam(aL.x, 5.6, aL.z)]
      items.push([(banner[0][2] + banner[1][2]) / 2, 0, 0, 0, () => {
        if (banner.some((v) => v[2] < NEAR)) return
        fillPoly(banner, '#1a0b2e')
        const X = (v) => W / 2 + (v[0] * F) / v[2], Y = (v) => H / 2 - (v[1] * F) / v[2]
        const cx = (X(banner[0]) + X(banner[1])) / 2, cy = (Y(banner[0]) + Y(banner[1]) + Y(banner[2]) + Y(banner[3])) / 4
        const size = Math.abs(Y(banner[3]) - Y(banner[0])) * 0.62
        ctx.font = `900 ${size}px sans-serif`
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#ffe14d'
        if (size > 5) ctx.fillText(localize('🏁 결승선 🏁', '🏁 Finish 🏁'), cx, cy)
      }])
      // 아이템 상자
      TRACK.boxes.forEach((s) => [-3.4, 0, 3.4].forEach((lat) => {
        const p = at(TRACK, s, lat)
        stand(p.x, 0.4 + Math.sin(tick * 0.08 + lat) * 0.25, p.z, (X, Y, k) => { ctx.fillStyle = '#000'; ctx.font = `${2 * k}px serif`; ctx.textBaseline = 'bottom'; ctx.fillText('🎁', X, Y) })
      }))
      // 선수
      const ord = ranking(state)
      for (const r of state.racers) {
        const p = spot(r), s = S[r.i], color = EL[s.element].color
        stand(p.x, 0, p.z, (X, Y, k) => {
          const h = 3 * k, bob = Math.abs(Math.sin(tick * 0.25 + r.i)) * 0.28 * k * Math.min(1, r.v / 8)
          ctx.fillStyle = 'rgba(20, 10, 40, .32)'
          ctx.beginPath(); ctx.ellipse(X, Y, 1.5 * k, 0.45 * k, 0, 0, 6.3); ctx.fill()
          ctx.save()
          ctx.translate(X, Y - bob - h / 2)
          if (r.stun > 0) ctx.rotate(tick * 0.5)
          else ctx.rotate(Math.sin(tick * 0.2 + r.i) * 0.06)
          if (r.boost > 0) { ctx.shadowColor = color; ctx.shadowBlur = 0.9 * k }
          const im = imgs[r.i]
          if (im && im.complete && im.naturalWidth) {
            const w = Math.min(h * 1.5, (h * im.naturalWidth) / im.naturalHeight), hh = (w * im.naturalHeight) / im.naturalWidth
            ctx.drawImage(im, -w / 2, -hh / 2, w, hh)
          } else {
            ctx.fillStyle = '#000'; ctx.font = `${h * 0.9}px serif`; ctx.textBaseline = 'middle'; ctx.fillText(s.emoji || EL[s.element].emoji, 0, 0)
          }
          ctx.restore()
          if (r.shield > 0) {
            ctx.strokeStyle = 'rgba(150, 230, 255, .9)'; ctx.lineWidth = Math.max(1.5, 0.14 * k); ctx.fillStyle = 'rgba(150, 230, 255, .22)'
            ctx.beginPath(); ctx.arc(X, Y - h / 2, h * 0.62, 0, 6.3); ctx.fill(); ctx.stroke()
          }
          // 머리 위 등수표(가까이 있을 때만) + 들고 있는 아이템
          if (k > 5) {
            const place = ord.indexOf(r.i) + 1, fs = Math.max(11, Math.min(20, 0.9 * k)), ty = Y - bob - h - fs * 0.9
            ctx.font = `900 ${fs}px sans-serif`; ctx.textBaseline = 'middle'
            ctx.lineWidth = 4; ctx.strokeStyle = '#1a0b2e'; ctx.fillStyle = place === 1 ? '#ffe14d' : '#ffffff'
            const label = localize(`${place}등${r.item ? ` ${ITEM_ICON[r.item]}` : ''}`, `#${place}${r.item ? ` ${ITEM_ICON[r.item]}` : ''}`)
            ctx.strokeText(label, X, ty); ctx.fillText(label, X, ty)
          }
        })
      }
      // 날아가는 공격
      for (const sh of state.shots) {
        const a = spot(state.racers[sh.i]), b = spot(state.racers[sh.j]), t = sh.t / sh.dur, el = S[sh.i].element
        const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = 1.6 + Math.sin(Math.PI * t) * 2.2
        puff(x, y, z, pick(EL[el].colors), 2, 0.4)
        stand(x, y, z, (X, Y, k) => {
          const g = ctx.createRadialGradient(X, Y, 0, X, Y, 1.1 * k)
          g.addColorStop(0, '#fff'); g.addColorStop(0.4, EL[el].color); g.addColorStop(1, 'transparent')
          ctx.fillStyle = g
          ctx.beginPath(); ctx.arc(X, Y, 1.1 * k, 0, 6.3); ctx.fill()
        })
      }
      for (const p of parts) stand(p.x, p.y, p.z, (X, Y, k, fade) => {
        ctx.globalAlpha = fade * (1 - p.life / p.max)
        ctx.fillStyle = p.color
        ctx.beginPath(); ctx.arc(X, Y, Math.max(1, p.size * k), 0, 6.3); ctx.fill()
      })
      items.sort((p, q) => q[0] - p[0])
      // 카메라 바로 앞에 온 것은 흐리게 해서 화면을 가리지 않게 한다
      for (const [z, X, Y, k, fn] of items) {
        const fade = Math.min(1, (z - 2.5) / 4)
        if (fade <= 0) continue
        ctx.globalAlpha = fade
        fn(X, Y, k, fade)
      }
      ctx.globalAlpha = 1

      // 화면에 쫓고 있는 선수가 부스터를 쓰면 속도선을 긋는다
      const focus = state.racers[ord[scene === 'pack' ? Math.min(2, ord.length - 1) : 0]]
      if (focus.boost > 0 && (scene === 'chase' || scene === 'low' || scene === 'pack')) {
        ctx.strokeStyle = 'rgba(255, 255, 255, .55)'; ctx.lineWidth = 2
        for (let k = 0; k < 14; k++) {
          const a = rnd(0, 6.3), r1 = Math.max(W, H) * rnd(0.32, 0.5), r2 = r1 + rnd(30, 90)
          ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1); ctx.lineTo(W / 2 + Math.cos(a) * r2, H / 2 + Math.sin(a) * r2); ctx.stroke()
        }
      }
      ctx.restore()
      if (flash > 0.02) { ctx.globalAlpha = Math.min(0.8, flash); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1 }
    }

    const name = (i) => S[i].name
    const onEvent = (e) => {
      const el = S[e.i].element, to = e.j === undefined ? null : spot(state.racers[e.j])
      if (e.type === 'boost') { say(localize(`🚀 ${name(e.i)} 부스터 발사!`, `🚀 ${name(e.i)} boosts!`)); sfx.whoosh() }
      else if (e.type === 'shield') say(localize(`🛡️ ${name(e.i)} 방패 준비!`, `🛡️ ${name(e.i)} Shield ready!`))
      else if (e.type === 'shot') { say(localize(`💥 ${name(e.i)}의 ${MOVES[el][0][0]}!`, `💥 ${name(e.i)} uses ${MOVES[el][0][0]}!`)); sfx.whoosh() }
      else if (e.type === 'hit') { say(localize(`😵 ${name(e.j)} 빙글빙글~`, `😵 ${name(e.j)} spins out~`)); sfx.hit(); shakeT = 1; puff(to.x, 1.6, to.z, EL[el].color, 40, 2.2) }
      else if (e.type === 'block') { say(localize(`🛡️ ${name(e.j)} 방패로 막았다!`, `🛡️ ${name(e.j)} blocked it!`)); sfx.blip(); puff(to.x, 1.6, to.z, '#9be7ff', 22, 1.6) }
      else if (e.type === 'guard') { say(localize(`💪 ${name(e.j)} 튼튼하게 버텼다!`, `💪 ${name(e.j)} stood firm!`)); sfx.blip(); puff(to.x, 1.6, to.z, '#ffffff', 16, 1.4) }
      else if (e.type === 'bump') { say(localize(`쿵! ${name(e.i)} 밀어내기!`, `Boom! ${name(e.i)} shoves!`)); sfx.hit(); shakeT = 0.5; puff(to.x, 1.2, to.z, '#ffe14d', 14, 1.4) }
      else if (e.type === 'finish' && e.place === 1) { say(localize(`🏆 ${name(e.i)} 1등으로 골인!`, `🏆 ${name(e.i)} 1st place!`)); sfx.fanfare(); flash = 0.9 }
      else if (e.type === 'finish') { say(localize(`${name(e.i)} ${e.place}등 골인!`, `${name(e.i)} finished #${e.place}!`)); sfx.blip() }
    }

    // 1/60초씩 진행
    const step = () => {
      tick++
      shakeT = Math.max(0, shakeT - 0.05)
      flash *= 0.9
      if (clock < 0) {
        clock += 1 / 60
        const c = clock < -2.2 ? '3' : clock < -1.2 ? '2' : clock < -0.2 ? '1' : localize('출발!', 'Go!')
        if (c !== shownCount) { shownCount = c; setCount(c); c === localize('출발!', 'Go!') ? sfx.summon() : sfx.blip() }
      } else if (!state.done) {
        if (shownCount && clock > 0.8) { shownCount = ''; setCount('') }
        // 1등이 결승선을 넘는 순간은 느리게 보여 준다
        const lead = state.racers[ranking(state)[0]]
        const dt = state.winTime === null && lead.s > L - 7 ? 0.35 / 60 : 1 / 60
        clock += dt
        stepRace(state, dt).forEach(onEvent)
        for (const r of state.racers) {
          if (r.boost > 0 || (tick % 3 === 0 && r.v > 6)) {
            const p = at(TRACK, r.s - 1.2, r.lat)
            puff(p.x, 0.5, p.z, r.boost > 0 ? pick(EL[S[r.i].element].colors) : 'rgba(255,255,255,.7)', r.boost > 0 ? 3 : 1, 0.5)
          }
        }
        const ord = ranking(state)
        if (leadWas >= 0 && ord[0] !== leadWas && state.winTime === null && clock > 2) say(localize(`⚡ ${name(ord[0])} 선두로!`, `⚡ ${name(ord[0])} takes the lead!`))
        leadWas = ord[0]
        if (tick % 6 === 0 && ord.join() !== sentOrder) { sentOrder = ord.join(); setOrder(ord) }
        if (state.winTime !== null && tick % 4 === 0) {
          // 결승선 위 색종이 꽃가루
          const p = at(TRACK, L + rnd(-6, 6), rnd(-HALF_WIDTH, HALF_WIDTH))
          parts.push({ x: p.x, y: 9, z: p.z, vx: rnd(-0.5, 0.5), vy: -1.5, vz: rnd(-0.5, 0.5), life: 0, max: 90, color: pick(['#ff5a5f', '#ffb400', '#00c2a8', '#3d8bff', '#ff7ac6']), size: 0.3, float: true })
        }
      } else if (++endT === 60) {
        const ord = ranking(state)
        setOrder(ord)
        setResult(ord.map((i) => ({ i, time: state.racers[i].time })))
        onWin(S[ord[0]].id)
      }
      for (let k = parts.length - 1; k >= 0; k--) {
        const p = parts[k]
        p.x += p.vx / 10; p.y += p.vy / 10; p.z += p.vz / 10
        if (!p.float) p.vy -= 0.05
        if (++p.life >= p.max || p.y < 0) parts.splice(k, 1)
      }
      direct()
    }

    const loop = (now) => {
      acc += Math.min(now - last, 100)
      last = now
      while (acc >= 16.6) { step(); acc -= 16.6 }
      draw()
      if (endT < 60) raf = gameClock.requestAnimationFrame(loop) // 결과판이 뜨면 그리기를 멈춰 배터리를 아낀다
    }
    // 공통 시계를 써서 '잠깐 쉬기' 동안 경주도 함께 멈춘다
    raf = gameClock.requestAnimationFrame(loop)
    return () => {
      gameClock.cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
    // 경주는 화면이 뜰 때 한 번만 진행한다(다시 달릴 때는 key로 새로 만든다)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="pa-battle">
      <div className="pa-stage pr-stage" ref={stageRef}>
        <canvas ref={canvasRef} className="pa-fx" />
        {note && !result && <div className="pa-note" key={note}>{note}</div>}
        {count && <div className="pr-count" key={count}>{count}</div>}
        {!result && (
          <ol className="pr-rank" aria-label={localize("지금 순위", "Standings")}>
            {order.map((i, k) => <li key={i} style={{ '--el': EL[S[i].element].color }}><b>{k + 1}</b>{S[i].name}</li>)}
          </ol>
        )}
        {result && (
          <div className="pa-result pr-result">
            <div className="pa-result-title">🏁 {S[result[0].i].name} {localize('우승!', 'wins!')}</div>
            <ol className="pr-board">
              {result.map(({ i, time }, k) => (
                <li key={i} style={{ '--el': EL[S[i].element].color }}>
                  <b>{['🥇', '🥈', '🥉'][k] || localize(`${k + 1}등`, `#${k + 1}`)}</b>
                  <span>{EL[S[i].element].emoji} {S[i].name}</span>
                  <small>{time ? localize(`${time.toFixed(1)}초`, `${time.toFixed(1)}s`) : localize('달리는 중', 'Racing')}</small>
                </li>
              ))}
            </ol>
            <div className="pa-result-btns">
              <button className="pa-btn pa-btn-main" onClick={onRematch}>{localize('한 번 더!', 'Again!')}</button>
              <button className="pa-btn" onClick={onExit}>{localize('병영으로', 'Camp')}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Race
