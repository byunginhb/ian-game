/** 손가락으로 섬을 고르는 판정. 작은 화면에서 조금 빗나가도 가까운 섬으로 알아듣는다. */
import { territoryAt } from './conquest.js'

export const REACH = 24 // 섬 가장자리에서 이만큼(화면 px) 벗어나도 그 섬으로 본다.
const TAP = 10 // 이만큼(화면 px)까지 흔들린 것은 끌기가 아니라 톡으로 본다.

function edgeDistance(polygon, { x, y }) {
  let best = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[j], [bx, by] = polygon[i], dx = bx - ax, dy = by - ay
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y))
  }
  return best
}

/** point 위의 섬, 없으면 reach(지도 단위) 안에서 가장 가까운 섬. */
export function landNear(world, point, reach, wanted = () => true) {
  if (!point) return null
  const exact = territoryAt(world, point)
  if (exact && wanted(exact)) return exact
  let best = null, distance = reach
  for (const land of world.territories) {
    if (!wanted(land)) continue
    const away = edgeDistance(land.polygon, point)
    if (away < distance) { best = land; distance = away }
  }
  return best
}

/** 손가락마다 따로 기억한다. 먼저 닿아 있던 손바닥이 드래그를 막지 않는다. */
export function createAim() {
  const fingers = new Map()
  return {
    down(id, world, point, reach) {
      const land = landNear(world, point, reach)
      if (!land) return false
      const own = landNear(world, point, reach, (one) => one.owner === world.player)
      for (const finger of fingers.values()) finger.alone = false
      fingers.set(id, { start: point, land: land.id, from: own?.id ?? null, moved: false, alone: fingers.size === 0 })
      return true
    },
    /** 끌고 있으면 { from, target }, 아니면 null */
    move(id, world, point, reach) {
      const finger = fingers.get(id)
      if (!finger || !point) return null
      if (Math.hypot(point.x - finger.start.x, point.y - finger.start.y) > TAP * reach / REACH) finger.moved = true
      if (!finger.moved || finger.from === null) return null
      return { from: finger.from, target: this.target(world, point, reach, finger.from) }
    },
    target(world, point, reach, from) {
      const exact = territoryAt(world, point)
      if (exact) return exact.id === from ? null : exact.id
      return landNear(world, point, reach, (land) => land.id !== from)?.id ?? null
    },
    /** 뗀 자리로 한 번 더 판단한다. { send: [from, to] } | { tap: id } | { cancel: true } | null */
    up(id, world, point, reach) {
      if (!fingers.has(id)) return null
      const drag = this.move(id, world, point, reach), finger = fingers.get(id)
      fingers.delete(id)
      if (drag) return drag.target === null ? { cancel: true } : { send: [drag.from, drag.target] }
      return finger.moved || !finger.alone ? { cancel: true } : { tap: finger.land }
    },
    drop(id) { fingers.delete(id) },
    clear() { fingers.clear() },
    get busy() { return fingers.size > 0 },
  }
}
