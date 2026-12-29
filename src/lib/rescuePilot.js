/** 표지 화면의 시범 비행. 가야 할 곳이 진행 방향에 들어오면 손을 떼고, 아니면 단추를 붙잡고 돈다. */
import { EDGE } from './starRescue.js'

export function createPilot() {
  let since = 0, holding = false
  return (game, dt) => {
    since += dt
    const { ship } = game
    const goals = game.tail.length && (game.tail.length > 1 || !game.stars.some((star) => star.state === 'lost')) ? game.slots.filter((slot) => !slot.star) : game.stars.filter((star) => star.state === 'lost')
    const flip = (next) => { if (next !== holding) { holding = next; since = 0 } return holding }
    if (!goals.length || since < 0.12) return holding
    const speed = Math.hypot(ship.vx, ship.vy) || 1
    // 지금 손을 놓으면 어떤 목표 곁을 지나는가. 벽에 닿기 전까지만 본다.
    const lined = goals.some((goal) => {
      const dx = goal.x - ship.x, dy = goal.y - ship.y, along = (dx * ship.vx + dy * ship.vy) / speed, off = Math.abs(dx * ship.vy - dy * ship.vx) / speed
      if (along < 0 || along > 620 || off > 26) return false
      return ![...game.holes.map((hole) => [hole, 70]), ...game.moths.map((moth) => [moth, 44])].some(([danger, room]) => { const hx = danger.x - ship.x, hy = danger.y - ship.y, ahead = (hx * ship.vx + hy * ship.vy) / speed; return ahead > 0 && ahead < along && Math.abs(hx * ship.vy - hy * ship.vx) / speed < room })
    })
    if (game.rope) return flip(!(lined || since > 5))
    const nearWall = ship.x < EDGE + 40 || ship.y < EDGE + 40 || ship.x > game.W - EDGE - 40 || ship.y > game.H - EDGE - 40
    return flip(!lined && (since > 0.45 || nearWall) && !!game.target())
  }
}
