// 색종이 용사단 레이스의 계산 부분(화면 없이 돌아간다). 그리기는 PaperRace.jsx.
// 능력치가 하는 일: 스피드=최고 속도, 공격력=가속·부스터·공격 세기, 방어력=맞았을 때 버티기,
// 기술=굽은 길에서 덜 느려짐, 체력=막판 지구력, 행운=좋은 아이템.

const CONTROL = [[0, 0], [60, -6], [105, 10], [118, 48], [92, 78], [52, 66], [30, 92], [-8, 104], [-44, 84], [-50, 40], [-34, 8]]
export const HALF_WIDTH = 7 // 길 폭의 절반
const LANE_MAX = 5
const SAMPLES = 220
const BOXES = [0.16, 0.38, 0.6, 0.8] // 아이템 상자가 놓인 곳(한 바퀴 중 비율)
const V0 = 21.3 // 기준 최고 속도. 1등이 약 25초에 들어오도록 맞춘 값(tests/paper-army.test.js가 확인)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// 닫힌 곡선을 같은 간격의 점들로 바꾼다. 각 점: 위치(x,z), 진행 방향(tx,tz), 굽은 정도(curv 0~1)
export function makeTrack() {
  const n = CONTROL.length, dense = []
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((k) => CONTROL[(i + k + n) % n])
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t
      dense.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)))
    }
  }
  const cum = [0]
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i], b = dense[(i + 1) % dense.length]
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  const L = cum[dense.length], pts = []
  for (let i = 0, j = 0; i < SAMPLES; i++) {
    const d = (i / SAMPLES) * L
    while (cum[j + 1] < d) j++
    const a = dense[j], b = dense[(j + 1) % dense.length], k = (d - cum[j]) / (cum[j + 1] - cum[j])
    pts.push({ x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k })
  }
  pts.forEach((p, i) => {
    const a = pts[(i - 1 + SAMPLES) % SAMPLES], b = pts[(i + 1) % SAMPLES], len = Math.hypot(b.x - a.x, b.z - a.z)
    p.tx = (b.x - a.x) / len
    p.tz = (b.z - a.z) / len
  })
  const raw = pts.map((p, i) => {
    const a = pts[(i - 2 + SAMPLES) % SAMPLES], b = pts[(i + 2) % SAMPLES]
    return Math.abs(Math.asin(clamp(a.tx * b.tz - a.tz * b.tx, -1, 1))) / (4 * L / SAMPLES)
  })
  pts.forEach((p, i) => {
    let sum = 0
    for (let k = -3; k <= 3; k++) sum += raw[(i + k + SAMPLES) % SAMPLES]
    p.curv = clamp(sum / 7 / 0.055, 0, 1)
  })
  return { pts, L, step: L / SAMPLES, boxes: BOXES.map((f) => f * L) }
}

// 길을 따라 s만큼 간 곳에서 옆으로 lat만큼 벗어난 자리
export function at(track, s, lat = 0) {
  const f = (((s % track.L) + track.L) % track.L) / track.step, i = Math.floor(f) % SAMPLES, k = f - Math.floor(f)
  const a = track.pts[i], b = track.pts[(i + 1) % SAMPLES]
  const tx = a.tx + (b.tx - a.tx) * k, tz = a.tz + (b.tz - a.tz) * k
  return { x: a.x + (b.x - a.x) * k - tz * lat, z: a.z + (b.z - a.z) * k + tx * lat, tx, tz, curv: a.curv + (b.curv - a.curv) * k }
}

const norm = (v) => clamp(((Number(v) || 60) - 40) / 60, 0, 1)

export function createRace(track, soldiers, rng = Math.random) {
  return {
    track, rng, t: 0, finished: 0, done: false, winTime: null, shots: [],
    racers: soldiers.map((s, i) => ({
      i, s: -3 - Math.floor(i / 2) * 3.4, lat: i % 2 ? 2.6 : -2.6, home: (i % 2 ? 1 : -1) * (1 + (i % 3)), v: 0,
      boost: 0, stun: 0, shield: 0, item: null, itemT: 0, box: 0, bumpT: 0, place: 0, time: null,
      n: { speed: norm(s.speed), power: norm(s.power), defense: norm(s.defense), skill: norm(s.skill), energy: norm(s.energy), luck: norm(s.luck) },
    })),
  }
}

// 지금 순위대로 늘어놓은 선수 번호
export function ranking(state) {
  return state.racers.map((r) => r.i).sort((a, b) => {
    const A = state.racers[a], B = state.racers[b]
    return (A.place || 99) - (B.place || 99) || B.s - A.s
  })
}

// dt초만큼 진행하고, 그동안 일어난 일을 돌려준다
export function stepRace(state, dt) {
  const { track, racers, rng } = state, ev = []
  if (state.done) return ev
  state.t += dt
  const order = ranking(state), lead = racers[order[0]]
  const rankOf = (r) => order.indexOf(r.i) / Math.max(1, racers.length - 1) // 0=1등, 1=꼴찌

  for (const r of racers) {
    r.bumpT -= dt
    r.shield = Math.max(0, r.shield - dt)
    if (r.place) { r.v *= 0.985; r.s += r.v * dt; continue }
    const curv = at(track, r.s + 5).curv
    let top = V0 * (0.95 + 0.1 * r.n.speed) * (1 - curv * (0.3 - 0.18 * r.n.skill))
    if (r.s > track.L * 0.7) top *= 0.96 + 0.04 * r.n.energy
    // 뒤처진 선수는 조금 더 힘을 낸다: 끝까지 순위가 엎치락뒤치락하도록
    top *= r === lead ? 0.985 : 1 + Math.min(0.09, ((lead.s - r.s) / track.L) * 1.1)
    top *= 1 + 0.025 * Math.sin(state.t * (0.7 + r.i * 0.13) + r.i * 2)
    if (r.boost > 0) top *= 1.26 + 0.2 * r.n.power
    if (r.stun > 0) top *= 0.35
    r.boost = Math.max(0, r.boost - dt)
    r.stun = Math.max(0, r.stun - dt)
    const acc = 5 * (0.6 + 0.9 * r.n.power)
    r.v += clamp(top - r.v, -acc * 2 * dt, acc * dt)
    r.s += r.v * dt

    // 앞이 막히면 옆으로 비켜서 추월한다
    let want = r.home
    for (const o of racers) {
      const ds = o.s - r.s
      if (o !== r && ds > 0 && ds < 4 && Math.abs(o.lat - r.lat) < 1.6) {
        want = o.lat + (r.lat >= o.lat ? 2.2 : -2.2)
        if (Math.abs(want) > LANE_MAX) want = o.lat - Math.sign(want) * 2.2
      }
    }
    r.lat += clamp(want - r.lat, -3.5 * dt, 3.5 * dt)

    // 아이템 상자
    if (r.box < track.boxes.length && r.s >= track.boxes[r.box]) {
      r.box++
      if (!r.item) {
        const back = rankOf(r), roll = rng() - (r.n.luck - 0.5) * 0.2
        r.item = back < 0.2 ? (roll < 0.6 ? 'shield' : 'boost') : roll < 0.45 ? 'boost' : roll < 0.85 ? 'shot' : 'shield'
        r.itemT = 0.5 + rng() * 1.2
        ev.push({ type: 'item', i: r.i, item: r.item })
      }
    }
    if (r.item && (r.itemT -= dt) <= 0) {
      let item = r.item
      r.item = null
      const target = item === 'shot' && racers.filter((o) => !o.place && o.s > r.s && o.s - r.s < 45).sort((a, b) => a.s - b.s)[0]
      if (item === 'shot' && !target) item = 'boost'
      if (item === 'boost') { r.boost = 1.3 + 0.5 * rankOf(r); ev.push({ type: 'boost', i: r.i }) }
      else if (item === 'shield') { r.shield = 7; ev.push({ type: 'shield', i: r.i }) }
      else { state.shots.push({ i: r.i, j: target.i, t: 0, dur: 0.7 }); ev.push({ type: 'shot', i: r.i, j: target.i }) }
    }

    if (r.s >= track.L) {
      r.place = ++state.finished
      r.time = state.t
      if (r.place === 1) state.winTime = state.t
      ev.push({ type: 'finish', i: r.i, place: r.place })
    }
  }

  // 몸싸움: 붙어서 달리면 공격력이 센 쪽이 밀어낸다(방어력이 높으면 덜 밀린다)
  for (const a of racers) for (const b of racers) {
    if (a.i >= b.i || a.place || b.place || a.bumpT > 0 || b.bumpT > 0) continue
    if (Math.abs(a.s - b.s) > 1.4 || Math.abs(a.lat - b.lat) > 1.4) continue
    const [win, lose] = a.n.power + rng() * 0.3 >= b.n.power + rng() * 0.3 ? [a, b] : [b, a]
    a.bumpT = b.bumpT = 1.2
    lose.v *= 0.86 + 0.1 * lose.n.defense
    lose.lat = clamp(lose.lat + (lose.lat >= win.lat ? 1.2 : -1.2), -LANE_MAX, LANE_MAX)
    ev.push({ type: 'bump', i: win.i, j: lose.i })
  }

  // 날아가던 공격이 닿았을 때
  state.shots = state.shots.filter((p) => {
    if ((p.t += dt) < p.dur) return true
    const from = racers[p.i], to = racers[p.j]
    if (to.place) return false
    if (to.shield > 0) { to.shield = 0; ev.push({ type: 'block', i: p.i, j: p.j }) }
    else if (rng() < to.n.defense * 0.45) ev.push({ type: 'guard', i: p.i, j: p.j })
    else { to.stun = 1.9 * (1 - 0.65 * to.n.defense) * (0.8 + 0.4 * from.n.power); ev.push({ type: 'hit', i: p.i, j: p.j }) }
    return false
  })

  if (state.finished === racers.length || (state.winTime !== null && state.t > state.winTime + 5)) {
    // 아직 못 들어온 선수는 지금 달린 거리 순서로 등수를 매긴다
    for (const i of ranking(state)) if (!racers[i].place) racers[i].place = ++state.finished
    state.done = true
  }
  return ev
}
