/** 두더지 발굴단 규칙: 지층(벽돌)을 모두 깨면 뒤에 묻힌 화석이 드러난다. */
import { localize } from './locale.js'

export const COLS = 10
export const LIVES = 3
export const BALL_R = 8
export const PLANK_H = 12
export const FIELDS = { tall: { W: 400, H: 600, brickH: 25, top: 30 }, wide: { W: 660, H: 470, brickH: 21, top: 24 } }

/** 1·2·3은 두드려야 하는 횟수, a는 아이템이 든 호박, t는 옆 칸까지 터지는 폭약, 점은 빈칸. */
export const DIGS = [
  { fossil: 'ammonite', name: localize('암모나이트', 'Ammonite'), fact: localize('소용돌이 껍데기를 가진 옛날 바다 동물이에요. 오징어의 먼 친척이지요.', 'A sea animal with a spiral shell. It is a distant cousin of the squid.'),
    wall: ['..111111..', '.111aa111.', '1111111111', '11a1111a11', '.11111111.', '..111111..'] },
  { fossil: 'trilobite', name: localize('삼엽충', 'Trilobite'), fact: localize('몸이 세 갈래로 나뉘어 보여서 삼엽충이에요. 공룡보다 훨씬 먼저 살았어요.', 'Its body has three lobes. It lived long before the dinosaurs.'),
    wall: ['1.111111.1', '1111111111', '11a2222a11', '1122222211', '111a22a111', '.11111111.', '..1.11.1..'] },
  { fossil: 'fish', name: localize('옛날 물고기', 'Ancient Fish'), fact: localize('바닥에 가라앉아 진흙에 덮이면 가시까지 고스란히 남아요.', 'When a fish sinks into mud, even its tiny bones can be kept.'),
    wall: ['11......11', '111.11.111', '1121111211', '11a1tt1a11', '1121111211', '111.11.111', '11......11'] },
  { fossil: 'fern', name: localize('고사리 잎', 'Fern Leaf'), fact: localize('식물도 화석이 돼요. 이런 숲이 땅에 묻혀 석탄이 되었답니다.', 'Plants become fossils too. Forests like this turned into coal.'),
    wall: ['2.2.2.2.2.', '.2.2.2.2.2', '1a11111a11', '1111tt1111', '1a11111a11', '.2.2.2.2.2', '2.2.2.2.2.'] },
  { fossil: 'dragonfly', name: localize('메가네우라', 'Meganeura'), fact: localize('날개를 펴면 70센티미터나 되는 거대한 잠자리예요.', 'A giant dragonfly. Its wings were 70 centimetres across.'),
    wall: ['33..11..33', '1111111111', '.12a22a21.', '..122221..', '.12a22a21.', '1111tt1111', '33..11..33'] },
  { fossil: 'triceratops', name: localize('트리케라톱스', 'Triceratops'), fact: localize('뿔이 세 개! 목 뒤의 넓은 방패는 뼈로 되어 있어요.', 'Three horns! The big shield behind its neck is solid bone.'),
    wall: ['1111111111', '2211aa1122', '22t1111t22', '1133333311', '11a3..3a11', '1133333311', '1111111111', '.1.1..1.1.'] },
  { fossil: 'pteranodon', name: localize('프테라노돈', 'Pteranodon'), fact: localize('하늘을 난 파충류예요. 공룡과 같은 때 살았지만 공룡은 아니에요.', 'A flying reptile. It lived with dinosaurs, but it is not one.'),
    wall: ['3........3', '23......32', '123.aa.321', '11232t2311', '1112332111', 't11122111t', '1a111111a1', '.11.22.11.'] },
  { fossil: 'stegosaurus', name: localize('스테고사우루스', 'Stegosaurus'), fact: localize('등에 뼈 판이 줄지어 있고, 뇌는 호두만큼 작았어요.', 'It had bony plates on its back and a brain the size of a walnut.'),
    wall: ['...1331...', '..133331..', '.13a33a31.', '1332222331', '222t22t222', '2a222222a2', '1133113311', '11.1..1.11'] },
  { fossil: 'mammoth', name: localize('매머드', 'Mammoth'), fact: localize('추운 땅에 살던 털북숭이 코끼리예요. 엄니가 둥글게 휘어 있어요.', 'A hairy elephant from icy lands, with long curved tusks.'),
    wall: ['3333333333', '3a222222a3', '32t1111t23', '3211aa1123', '3211aa1123', '32t1111t23', '3a222222a3', '3333333333'] },
  { fossil: 'tyrannosaurus', name: localize('티라노사우루스', 'Tyrannosaurus'), fact: localize('이빨 하나가 바나나만 해요. 앞발은 아주 작지요.', 'One tooth is as big as a banana, but its arms are tiny.'),
    wall: ['33t3333t33', '3232332323', '2a222222a2', '33t3333t33', '2222aa2222', '3132332313', '1a3t11t3a1', '3333333333', '1.1.11.1.1'] },
]
export const ITEMS = ['wide', 'multi', 'drill', 'slow', 'life']
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

export function createDig(stage, { shape = 'tall', random = Math.random, wall = DIGS[stage].wall } = {}) {
  let nextId = 1
  const game = {
    stage, shape, ...FIELDS[shape], time: 0, score: 0, combo: 0, bestCombo: 0, lives: LIVES, retries: 0,
    phase: 'ready', plank: { x: 0, vx: 0 }, balls: [], items: [], effects: { wide: 0, drill: 0, slow: 0 }, lastHit: 0, helpAt: 0,
    bricks: wall.flatMap((line, row) => [...line].flatMap((mark, col) => mark === '.' ? [] : [{ id: row * COLS + col, row, col, kind: mark === 'a' ? 'amber' : mark === 't' ? 'tnt' : 'rock', hp: Number(mark) || 1, max: Number(mark) || 1 }])),
  }
  game.rows = wall.length
  game.total = game.bricks.length
  const baseSpeed = () => (285 + stage * 11) * (game.shape === 'wide' ? 1.08 : 1)
  game.plankY = () => game.H - 66
  game.plankWidth = () => (game.time < game.effects.wide ? 1.5 : 1) * (game.shape === 'wide' ? 122 : 92)
  game.rect = ({ row, col }) => { const w = (game.W - 28) / COLS; return { x: 14 + col * w, y: game.top + row * game.brickH, w: w - 2, h: game.brickH - 2 } }
  const holdBall = () => { game.balls = [{ id: nextId++, x: game.plank.x, y: game.plankY() - BALL_R, vx: 0, vy: 0, speed: baseSpeed() }]; game.phase = 'ready' }
  game.plank.x = game.W / 2
  holdBall()

  /** 화면을 돌리면 모든 것을 새 비율로 옮긴다. */
  game.reshape = (next) => {
    if (next === game.shape) return
    const from = FIELDS[game.shape], to = FIELDS[next], kx = to.W / from.W, ky = to.H / from.H
    game.shape = next; Object.assign(game, to)
    game.plank.x *= kx
    game.balls = game.balls.map((ball) => ({ ...ball, x: ball.x * kx, y: ball.y * ky }))
    game.items = game.items.map((item) => ({ ...item, x: item.x * kx, y: item.y * ky }))
    if (game.phase === 'ready') holdBall()
  }

  game.launch = () => {
    if (game.phase !== 'ready') return false
    const angle = -Math.PI / 2 + clamp(game.plank.vx / 900, -0.5, 0.5) + (random() - 0.5) * 0.3
    game.balls = game.balls.map((ball) => ({ ...ball, vx: Math.cos(angle) * ball.speed, vy: Math.sin(angle) * ball.speed }))
    game.phase = 'play'; game.lastHit = game.time
    return true
  }
  /** 공을 다 쓴 뒤 남은 벽을 그대로 두고 다시 판다. */
  game.retry = () => { game.lives = LIVES; game.retries++; game.items = []; game.effects = { wide: 0, drill: 0, slow: 0 }; game.combo = 0; holdBall() }

  function smash(brick, events, force = 1) {
    if (!game.bricks.includes(brick)) return
    const hp = brick.hp - force, { x, y, w, h } = game.rect(brick), spot = { x: x + w / 2, y: y + h / 2, row: brick.row, kind: brick.kind }
    game.lastHit = game.time
    if (hp > 0) { game.bricks = game.bricks.map((other) => (other === brick ? { ...other, hp } : other)); events.push({ type: 'crack', ...spot }); return }
    game.bricks = game.bricks.filter((other) => other !== brick)
    game.combo++; game.bestCombo = Math.max(game.bestCombo, game.combo)
    const points = 10 * brick.max + 2 * Math.min(20, game.combo - 1)
    game.score += points
    events.push({ type: 'break', ...spot, points, combo: game.combo })
    if (brick.kind === 'amber') {
      const pool = ITEMS.filter((kind) => kind !== 'life' || game.lives < LIVES)
      const kind = pool[Math.floor(random() * pool.length)]
      game.items = [...game.items, { id: nextId++, kind, x: spot.x, y: spot.y }]
    }
    if (brick.kind === 'tnt') {
      events.push({ type: 'blast', ...spot })
      for (const near of game.bricks.filter((other) => Math.abs(other.row - brick.row) <= 1 && Math.abs(other.col - brick.col) <= 1)) smash(near, events, 3)
    }
  }

  function moveBall(ball, dt, events) {
    ball.x += ball.vx * dt; ball.y += ball.vy * dt
    if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); events.push({ type: 'wall' }) }
    if (ball.x > game.W - BALL_R) { ball.x = game.W - BALL_R; ball.vx = -Math.abs(ball.vx); events.push({ type: 'wall' }) }
    if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); events.push({ type: 'wall' }) }

    const half = game.plankWidth() / 2, top = game.plankY()
    if (ball.vy > 0 && ball.y + BALL_R >= top && ball.y < top + PLANK_H + 6 && Math.abs(ball.x - game.plank.x) < half + BALL_R * 0.8) {
      const spot = clamp((ball.x - game.plank.x) / half, -1, 1), angle = spot * 1.05 + clamp(game.plank.vx / 2600, -0.16, 0.16)
      ball.speed = Math.min(baseSpeed() * 1.4, ball.speed * 1.012)
      ball.vx = Math.sin(angle) * ball.speed; ball.vy = -Math.cos(angle) * ball.speed; ball.y = top - BALL_R
      game.combo = 0
      events.push({ type: 'plank', x: ball.x })
    }

    // 가장 깊이 겹친 벽돌 하나만 처리한다. 두 벽돌 사이에서 두 번 튕겨 그대로 뚫고 가는 일을 막는다.
    let deepest = null, depth = 0
    for (const brick of game.bricks) {
      const { x, y, w, h } = game.rect(brick)
      if (ball.y + BALL_R < y || ball.y - BALL_R > y + h || ball.x + BALL_R < x || ball.x - BALL_R > x + w) continue
      const nx = ball.x - clamp(ball.x, x, x + w), ny = ball.y - clamp(ball.y, y, y + h), gap = Math.hypot(nx, ny)
      if (gap < BALL_R && BALL_R - gap > depth) { depth = BALL_R - gap; deepest = { brick, nx, ny, gap, rect: { x, y, w, h } } }
    }
    if (!deepest) return
    const { brick, rect } = deepest
    if (game.time < game.effects.drill) { smash(brick, events, 3); return }
    let { nx, ny, gap } = deepest
    if (gap < 0.001) { // 한가운데까지 들어왔으면 가까운 변으로 밀어낸다.
      const sides = [[-1, 0, ball.x - rect.x], [1, 0, rect.x + rect.w - ball.x], [0, -1, ball.y - rect.y], [0, 1, rect.y + rect.h - ball.y]].sort((a, b) => a[2] - b[2]);
      [nx, ny] = sides[0]; gap = 1
    }
    nx /= gap; ny /= gap
    ball.x = clamp(ball.x + nx * depth, BALL_R, game.W - BALL_R); ball.y += ny * depth
    const into = ball.vx * nx + ball.vy * ny
    if (into < 0) { ball.vx -= 2 * into * nx; ball.vy -= 2 * into * ny }
    smash(brick, events)
  }

  /** 옆으로만 오가는 공은 지루하다. 늘 조금은 위아래로 움직이게 한다. */
  function straighten(ball) {
    const least = ball.speed * 0.24
    if (Math.abs(ball.vy) < least) ball.vy = (ball.vy < 0 ? -1 : 1) * least
    const now = Math.hypot(ball.vx, ball.vy) || 1
    ball.vx *= ball.speed / now; ball.vy *= ball.speed / now
  }

  function collect(item, events) {
    if (item.kind === 'life') game.lives = Math.min(LIVES, game.lives + 1)
    else if (item.kind === 'multi') {
      game.balls = game.balls.flatMap((ball) => [0, -0.42, 0.42].map((turn, i) => ({ ...ball, id: i ? nextId++ : ball.id, vx: ball.vx * Math.cos(turn) - ball.vy * Math.sin(turn), vy: ball.vx * Math.sin(turn) + ball.vy * Math.cos(turn) }))).slice(0, 9)
    } else game.effects = { ...game.effects, [item.kind]: game.time + { wide: 12, drill: 5, slow: 8 }[item.kind] }
    events.push({ type: 'item', kind: item.kind, x: item.x, y: item.y })
  }

  /** input: { direction, target } */
  game.step = (dt, input = { direction: 0, target: null }) => {
    if (game.phase === 'clear' || game.phase === 'empty') return []
    const events = [], { plank } = game, half = game.plankWidth() / 2, before = plank.x
    game.time += dt
    if (input.target !== null && input.target !== undefined) plank.x += clamp(input.target - plank.x, -1500 * dt, 1500 * dt)
    else plank.x += input.direction * 520 * dt
    plank.x = clamp(plank.x, half, game.W - half)
    plank.vx += ((plank.x - before) / dt - plank.vx) * Math.min(1, dt * 22)
    if (game.phase === 'ready') { game.balls = game.balls.map((ball) => ({ ...ball, x: plank.x, y: game.plankY() - BALL_R })); return events }

    const pace = game.time < game.effects.slow ? 0.62 : 1
    for (const ball of game.balls) { moveBall(ball, dt * pace, events); straighten(ball) }
    game.balls = game.balls.filter((ball) => ball.y < game.H + 30)
    game.items = game.items.filter((item) => {
      item.y += 125 * dt
      if (item.y > game.plankY() - 14 && item.y < game.plankY() + 26 && Math.abs(item.x - plank.x) < half + 14) { collect(item, events); return false }
      return item.y < game.H + 30
    })
    // 몇 개 안 남은 벽돌을 오래 못 맞히면 두더지가 거든다.
    if (game.bricks.length && game.bricks.length <= 5 && game.time - game.lastHit > 11 && game.time > game.helpAt) { game.helpAt = game.time + 1; events.push({ type: 'help' }); const { lastHit } = game; smash(game.bricks[0], events, 1); game.lastHit = lastHit }
    if (!game.bricks.length) { game.phase = 'clear'; game.score += 100 + game.lives * 50; events.push({ type: 'clear' }) } else if (!game.balls.length) {
      game.lives--; game.combo = 0; game.items = []
      if (game.lives > 0) { holdBall(); events.push({ type: 'lost' }) } else { game.phase = 'empty'; events.push({ type: 'empty' }) }
    }
    return events
  }
  return game
}
