/** 해파리의 헤엄: 갓을 오므리며 밀고, 펴며 미끄러진다. 둥근 창 안에 머물고 서로 글자를 가리지 않는다. */
const TAU = Math.PI * 2
export const PULSE = 2.3 // 한 번 오므렸다 펴는 데 걸리는 초

/** view: { x, y, r, bell } — 창의 가운데와 반지름, 갓의 반지름 */
export function placeJellies(values, view, random = Math.random) {
  const turn = random() * TAU, ring = Math.max(view.bell * 1.3, (view.r - view.bell) * 0.66)
  return values.map((value, i) => {
    const angle = turn + (i * TAU) / values.length
    return {
      value, x: view.x + Math.cos(angle) * ring, y: view.y + Math.sin(angle) * ring * 0.9, vx: 0, vy: 0,
      heading: random() * TAU, phase: random(), lean: 0, state: 'swim', age: 0,
    }
  })
}

/** 글자가 있는 갓은 넓고 납작하다. 세로로는 조금 더 가까워도 된다. */
export const GAP_X = 2.12, GAP_Y = 1.7

export function swim(jellies, view, speed, dt, random = Math.random) {
  const moved = jellies.map((jelly) => {
    const phase = (jelly.phase + dt / PULSE) % 1
    if (jelly.state !== 'swim') return { ...jelly, phase, age: jelly.age + dt }
    const push = phase < 0.3 ? Math.sin((phase / 0.3) * Math.PI) : 0
    const heading = jelly.heading + (random() - 0.5) * 2.4 * dt
    const drag = Math.exp(-1.1 * dt), force = push * speed * view.r * 0.9
    const vx = jelly.vx * drag + Math.cos(heading) * force * dt
    const vy = jelly.vy * drag + Math.sin(heading) * force * dt * 0.8
    const lean = jelly.lean + (Math.max(-0.2, Math.min(0.2, (vx / view.r) * 1.1)) - jelly.lean) * Math.min(1, dt * 2)
    return { ...jelly, phase, heading, vx, vy, lean, age: jelly.age + dt, x: jelly.x + vx * dt, y: jelly.y + vy * dt }
  })
  settle(moved, view)
  return moved
}

/** 방금 만든 복사본만 고친다. */
function settle(jellies, view) {
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < jellies.length; i++) for (let j = i + 1; j < jellies.length; j++) {
      const a = jellies[i], b = jellies[j]
      if (a.state !== 'swim' || b.state !== 'swim') continue
      const dx = (b.x - a.x) / (view.bell * GAP_X), dy = (b.y - a.y) / (view.bell * GAP_Y), distance = Math.hypot(dx, dy)
      if (distance >= 1) continue
      const nx = distance > 0.001 ? dx / distance : 1, ny = distance > 0.001 ? dy / distance : 0, push = (1 - distance) / 2
      a.x -= nx * push * view.bell * GAP_X; b.x += nx * push * view.bell * GAP_X
      a.y -= ny * push * view.bell * GAP_Y; b.y += ny * push * view.bell * GAP_Y
      a.heading = Math.atan2(-ny, -nx); b.heading = Math.atan2(ny, nx)
    }
    for (const jelly of jellies) {
      if (jelly.state !== 'swim') continue
      const dx = jelly.x - view.x, dy = jelly.y - view.y, distance = Math.hypot(dx, dy), limit = view.r - view.bell * 1.06
      if (distance <= limit) continue
      jelly.x = view.x + (dx / distance) * limit; jelly.y = view.y + (dy / distance) * limit
      jelly.heading = Math.atan2(-dy, -dx) + 0.5
      const out = (jelly.vx * dx + jelly.vy * dy) / distance
      if (out > 0) { jelly.vx -= (out * dx) / distance; jelly.vy -= (out * dy) / distance }
    }
  }
}

export function jellyAt(jellies, view, x, y) {
  let best = null, nearest = Infinity
  for (const jelly of jellies) {
    if (jelly.state !== 'swim') continue
    const distance = Math.hypot((x - jelly.x) / (view.bell * 1.15), (y - jelly.y) / (view.bell * 1.05))
    if (distance < 1 && distance < nearest) { nearest = distance; best = jelly }
  }
  return best
}
