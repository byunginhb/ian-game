import { localize } from './locale.js'
/** 숫자 특공대 로봇 공장: 화면과 분리된 순수 규칙 (코스 만들기, 진행, 저장). */
export const STAGE_COUNT = 20
export const MAX_COUNT = 999
export const TRACK_HALF = 5
export const ROW_GAP = 26
export const FIRST_ROW_Z = 34
export const SAVE_KEY = 'ian-number-squad-v1'
const LEADER_LIMIT = TRACK_HALF - 0.8

export const WORLDS = [
  { id: 'foundry', name: localize('주물 공장', 'Foundry'), boss: localize('쇳물 거인', 'Molten Giant') },
  { id: 'paint', name: localize('도장 공장', 'Paint Shop'), boss: localize('페인트 문어', 'Paint Octopus') },
  { id: 'depot', name: localize('자동 창고', 'Auto Depot'), boss: localize('집게 대장', 'Boss Claw') },
  { id: 'launch', name: localize('로켓 발사대', 'Launch Pad'), boss: localize('멈춘 발사기', 'Stuck Launcher') },
]

/** 탄마다 손으로 짠 순서. G 문, Q 검사대, H 위험 기계, E 고철 떼, P 포장기(항상 문 바로 뒤). */
const COURSES = [
  ['첫 출근', 'First shift', 'GGQGGQG'],
  ['프레스 조심', 'Mind the press', 'GGQGHGQG'],
  ['고철 떼 출몰', 'Scrap attack', 'GQGHGEGG'],
  ['다섯씩 포장', 'Pack by five', 'GGQGPGHGPG'],
  ['용광로 점검', 'Furnace check', 'GHGQEGPGQG'],
  ['두 배 도장기', 'Double coat', 'GGQGHGPQG'],
  ['색깔 소동', 'Colour chaos', 'GQGEGGHQGG'],
  ['마르기 전에', 'Before it dries', 'GHGPQGEGQG'],
  ['얼룩 지우기', 'Spot cleaning', 'GGQHGEGPGQG'],
  ['문어를 멈춰라', 'Stop the octopus', 'GQGPHGGEQGPG'],
  ['나눗셈 창고', 'Division depot', 'GGQGPEGHQGG'],
  ['높은 선반', 'High shelves', 'GHQGEGGPQGHG'],
  ['한밤의 배송', 'Midnight delivery', 'GQGGEHGPGQGG'],
  ['열씩 포장', 'Pack by ten', 'GPGHQGEGGPQGG'],
  ['집게와 한판', 'Claw machine', 'GQGEGPHQGGEGPG'],
  ['발사 준비', 'Pre-flight', 'GGQEGHGPQGGQG'],
  ['연료 채우기', 'Fuel up', 'GHGQGPEGQHGGPG'],
  ['마지막 나사', 'The last bolt', 'GQGPHGEGGQGPHGG'],
  ['카운트다운', 'Countdown', 'GGEQGPGHQGEGGPQG'],
  ['발사!', 'Lift-off!', 'GQGHGPEQGGHGPQEGPG'],
]
export const courseName = (stage) => localize(COURSES[stage - 1][0], COURSES[stage - 1][1])

// 이름과 색만 공장에 맞췄다. id와 값은 옛 기록 그대로라 산 도장이 이어진다.
export const SKINS = [
  { id: 'basic', name: localize('하늘 도장', 'Sky blue'), cost: 0, paint: '#3d7fb5', trim: '#e9e2cf', gloss: 0.42, metal: 0.15 },
  { id: 'leaf', name: localize('숲 도장', 'Forest green'), cost: 60, paint: '#3f7a4a', trim: '#e8d9a0', gloss: 0.5, metal: 0.1 },
  { id: 'coral', name: localize('산호 도장', 'Coral'), cost: 120, paint: '#d9685c', trim: '#f1ece2', gloss: 0.34, metal: 0.1 },
  { id: 'ember', name: localize('불꽃 도장', 'Flame'), cost: 200, paint: '#c8401c', trim: '#2b2c30', gloss: 0.28, metal: 0.2 },
  { id: 'nebula', name: localize('은하 도장', 'Galaxy'), cost: 320, paint: '#4a3a86', trim: '#9fd8d2', gloss: 0.2, metal: 0.55 },
  { id: 'gold', name: localize('황금 도금', 'Gold plate'), cost: 500, paint: '#d9a025', trim: '#fff1c4', gloss: 0.22, metal: 0.95 },
]

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const int = (rng, min, max) => min + Math.floor(rng() * (max - min + 1))
const pick = (rng, list) => list[Math.floor(rng() * list.length)]
const shuffled = (rng, list) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** 로봇 수는 항상 1대(반장) 이상, MAX_COUNT 이하. 나누고 남은 로봇은 내린다. op.then이 있으면 이어서 한 번 더 계산한다. */
export function applyOp(op, count) {
  const next = clamp(op.kind === 'add' ? count + op.value
    : op.kind === 'sub' ? count - op.value
      : op.kind === 'mul' ? count * op.value
        : Math.floor(count / op.value), 1, MAX_COUNT)
  return op.then ? applyOp(op.then, next) : next
}

export const opLabel = (op) => `${{ add: '+', sub: '−', mul: '×', div: '÷' }[op.kind]}${op.value}${op.then ? ` ${opLabel(op.then)}` : ''}`
export const opIsGain = (op) => op.kind === 'add' || op.kind === 'mul'

export const packLabel = (size) => localize(`${size}대씩 포장`, `Packs of ${size}`)

/** 포장기: size대씩 묶고 남으면 내린다. 딱 떨어지면 한 상자를 더 준다. 한 상자도 안 되면 그냥 지나간다. */
export function packRobots(count, size) {
  const left = count % size, perfect = left === 0
  if (count < size) return { count, left: 0, perfect: false, boxes: 0 }
  return { count: clamp(perfect ? count + size : count - left, 1, MAX_COUNT), left, perfect, boxes: Math.floor(count / size) }
}

/** 바로 다음 기계(포장기)까지 내다본 결과. 큰 숫자가 늘 정답은 아니다. */
export const foresee = (op, count, next) => {
  const result = applyOp(op, count)
  return next?.type === 'pack' ? packRobots(result, next.size).count : result
}

export function stageConfig(stage, easy = true) {
  const s = clamp(Math.round(Number(stage) || 1), 1, STAGE_COUNT)
  return {
    stage: s,
    easy,
    world: Math.floor((s - 1) / 5),
    course: COURSES[s - 1][2],
    speed: (12 + s * 0.26) * (easy ? 0.82 : 1),
    addMax: 4 + Math.ceil(s * 0.9),
    subMax: s < 3 ? 0 : 2 + Math.floor(s * 0.7),
    mul: s < 6 ? [] : s < 11 ? [2] : [2, 3],
    div: s >= 11,
    mulLimit: s < 12 ? 2 : 3,
    chain: s >= 3,
    packs: s < 11 ? [5] : s < 14 ? [4, 5] : [5, 10],
    bossRatio: easy ? 0.55 : 0.72,
    hazardLoss: 2 + Math.floor(s / 4),
    hazardSway: s >= 7 ? 1.6 : 0,
    quizTier: Math.min(3, Math.floor((s - 1) / 5)),
    quizBonus: 4 + Math.floor(s / 2),
  }
}

const ENGLISH = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
const HANJA = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']

function mathQuiz(tier, rng) {
  if (tier === 0) {
    const a = int(rng, 1, 8), b = int(rng, 1, 9 - a)
    return { prompt: `${a} + ${b}`, answer: a + b }
  }
  if (tier === 1) {
    if (rng() < 0.5) { const a = int(rng, 4, 12), b = int(rng, 2, 8); return { prompt: `${a} + ${b}`, answer: a + b } }
    const a = int(rng, 6, 15), b = int(rng, 1, a - 1)
    return { prompt: `${a} − ${b}`, answer: a - b }
  }
  if (tier === 2 && rng() < 0.4) {
    const a = int(rng, 11, 20), b = int(rng, 3, 10)
    return rng() < 0.5 ? { prompt: `${a} + ${b}`, answer: a + b } : { prompt: `${a} − ${b}`, answer: a - b }
  }
  const a = int(rng, 2, tier === 2 ? 5 : 9), b = int(rng, 2, 9)
  if (tier === 3 && rng() < 0.3) return { prompt: `${a * b} ÷ ${a}`, answer: b }
  return { prompt: `${a} × ${b}`, answer: a * b }
}

export function makeQuiz(tier, rng) {
  const roll = rng()
  let quiz
  if (tier >= 1 && roll < 0.22) {
    const answer = int(rng, 1, tier >= 3 ? 20 : 12)
    quiz = { kind: 'english', prompt: ENGLISH[answer], answer }
  } else if (tier >= 2 && roll < 0.4) {
    const answer = int(rng, 1, 10)
    quiz = { kind: 'hanja', prompt: HANJA[answer], answer }
  } else quiz = { kind: 'math', ...mathQuiz(tier, rng) }
  const wrong = shuffled(rng, [1, -1, 2, -2, 10].map((d) => quiz.answer + d).filter((value) => value >= 0)).slice(0, 2)
  return { ...quiz, choices: shuffled(rng, [quiz.answer, ...wrong]) }
}

/** 다음이 포장기면 작은 쪽이 딱 떨어지게 만들어, 암산한 아이가 이긴다. */
function makePackGate(cfg, best, size, rng) {
  let fit = size - (best % size)
  if (fit < 2) fit += size
  const over = fit + int(rng, 1, size - 2)
  return shuffled(rng, [{ kind: 'add', value: fit }, { kind: 'add', value: over }])
}

function makeGate(cfg, best, mulUsed, allowLoss, rng) {
  const add = () => ({ kind: 'add', value: int(rng, 2, cfg.addMax) })
  const kinds = cfg.chain ? ['addadd', 'chain', 'chain'] : ['addadd']
  if (cfg.subMax) kinds.push('addsub')
  if (cfg.mul.length && mulUsed < cfg.mulLimit) kinds.push('addmul', 'addmul', 'addmul')
  if (cfg.div && allowLoss && best >= 8 && best % 2 === 0) kinds.push('subdiv')
  const kind = pick(rng, kinds)
  if (kind === 'addmul') {
    const factor = pick(rng, cfg.mul)
    if (best * factor <= MAX_COUNT) {
      // 곱하기와 더하기 결과가 비슷해지도록 만들어 직접 계산해 봐야 답이 보인다.
      const even = best * (factor - 1), spread = Math.max(2, Math.round(best * 0.4))
      let value = Math.max(1, even + int(rng, -spread, spread))
      if (value === even) value += 1
      const twist = cfg.stage >= 13 && value > 4 && rng() < 0.5 ? { then: { kind: 'sub', value: int(rng, 1, 3) } } : {}
      return shuffled(rng, [{ kind: 'mul', value: factor, ...twist }, { kind: 'add', value }])
    }
  }
  if (kind === 'subdiv') {
    const even = best / 2
    let value = clamp(even + int(rng, -3, 3), 1, best - 1)
    if (value === even) value = Math.max(1, value - 1)
    return shuffled(rng, [{ kind: 'div', value: 2 }, { kind: 'sub', value }])
  }
  if (kind === 'chain') {
    // 두 번에 나눠 더하는 기계와 한 번에 더하는 기계. 눈에 띄는 숫자와 답이 다르다.
    const a = int(rng, 2, Math.max(3, cfg.addMax - 2)), b = int(rng, 1, Math.max(2, Math.floor(cfg.addMax / 2)))
    const minus = cfg.subMax && rng() < 0.4
    const total = minus ? a + b - Math.min(b, 2) : a + b
    const long = minus ? { kind: 'add', value: a + b, then: { kind: 'sub', value: Math.min(b, 2) } } : { kind: 'add', value: a, then: { kind: 'add', value: b } }
    const other = Math.max(1, total + pick(rng, [-2, -1, 1, 2]))
    return shuffled(rng, [long, { kind: 'add', value: other }])
  }
  if (kind === 'addsub') return shuffled(rng, [add(), { kind: 'sub', value: int(rng, 1, cfg.subMax) }])
  const first = add()
  let second = add()
  if (second.value === first.value) second = { kind: 'add', value: first.value + 1 }
  return [first, second]
}

/** 모든 갈림길을 따져 본 최고 대수. */
function perfectCount(rows) {
  let reach = new Set([1])
  for (const row of rows) {
    const next = new Set()
    for (const count of reach) {
      if (row.type === 'gate') for (const op of row.options) next.add(applyOp(op, count))
      else if (row.type === 'quiz') { next.add(clamp(count + row.bonus, 1, MAX_COUNT)); next.add(Math.max(1, count - row.penalty)) } else if (row.type === 'pack') next.add(packRobots(count, row.size).count)
      else if (row.type === 'enemy') next.add(Math.max(1, count - row.value))
      else { next.add(count); next.add(Math.max(1, count - row.loss)) }
    }
    reach = next
  }
  return Math.max(...reach)
}

/** 같은 seed는 항상 같은 코스를 만든다. best는 모든 기계에서 가장 좋은 선택을 했을 때의 대수다. */
export function createStage(stage, { easy = true, seed = 1 } = {}) {
  const cfg = stageConfig(stage, easy)
  const rng = mulberry32(seed * 7919 + cfg.stage * 104729)
  const rows = [], coins = [], plan = [...cfg.course]
  let best = 1, mulUsed = 0, lossRows = 0
  plan.forEach((token, i) => {
    const z = FIRST_ROW_Z + i * ROW_GAP
    if (token === 'G') {
      const packs = plan[i + 1] === 'P', size = packs ? pick(rng, cfg.packs) : 0
      // 둘 다 줄어드는 문은 코스마다 한 번만, 마지막에는 나오지 않는다.
      const options = packs ? makePackGate(cfg, best, size, rng) : makeGate(cfg, best, mulUsed, lossRows === 0 && i < plan.length - 1, rng)
      if (options.some((op) => op.kind === 'mul')) mulUsed += 1
      if (options.every((op) => !opIsGain(op))) lossRows += 1
      rows.push({ type: 'gate', z, options })
      if (packs) rows.push({ type: 'pack', z: z + ROW_GAP, size })
      const next = packs ? rows.at(-1) : null
      best = Math.max(...options.map((op) => foresee(op, best, next)))
    } else if (token === 'Q') {
      rows.push({ type: 'quiz', z, quiz: makeQuiz(cfg.quizTier, rng), bonus: cfg.quizBonus, penalty: 2 })
      best = clamp(best + cfg.quizBonus, 1, MAX_COUNT)
    } else if (token === 'E') {
      const value = Math.max(2, Math.round(best * (0.16 + rng() * 0.12)))
      rows.push({ type: 'enemy', z, value })
      best = Math.max(1, best - value)
    } else if (token === 'H') {
      rows.push({ type: 'hazard', z, x: pick(rng, [-2.6, 0, 2.6]), half: 1.7, sway: cfg.hazardSway, phase: rng() * 6.28, loss: cfg.hazardLoss })
    }
    const risky = token === 'H' ? rows.at(-1).x : null
    const lane = risky ?? pick(rng, [-3, 0, 3])
    for (let j = 0; j < 5; j++) coins.push({ x: lane, z: z - ROW_GAP / 2 + (j - 2) * 1.7 })
  })
  const length = FIRST_ROW_Z + (plan.length - 1) * ROW_GAP + 30
  best = perfectCount(rows)
  return { cfg, seed, rows, coins, best, bossHp: Math.max(2, Math.round(best * cfg.bossRatio)), length }
}

export const hazardX = (row, time) => row.x + (row.sway ? Math.sin(time * 1.5 + row.phase) * row.sway : 0)
export const gateIndex = (x) => (x < 0 ? 0 : 1)
export const quizIndex = (x) => (x < -TRACK_HALF / 3 ? 0 : x > TRACK_HALF / 3 ? 2 : 1)
export const starsFor = (count, best) => (count >= best * 0.85 ? 3 : count >= best * 0.6 ? 2 : 1)

// 60fps 루프에서 매 프레임 호출되므로 run 객체는 이 모듈 안에서만 직접 갱신한다.
export function createRun(stage) {
  return {
    stage, time: 0, z: 0, x: 0, speedK: 0, braking: false, count: 1, coins: 0, combo: 0, fever: false, picks: 0, goodPicks: 0,
    rowIndex: 0, coinIndex: 0, taken: new Uint8Array(stage.coins.length), phase: 'run', build: 0,
    bossTime: 0, fired: 0, fireAcc: 0, toFire: 0, win: false, endWait: 0, outcome: null, result: null, events: [],
  }
}

function judge(run, good) {
  run.picks += 1
  if (good) { run.goodPicks += 1; run.combo += 1 } else run.combo = 0
  run.fever = run.combo >= 3
}

function resolveRow(run, row, index) {
  const before = run.count
  if (row.type === 'gate') {
    const next = run.stage.rows[index + 1]
    const results = row.options.map((op) => foresee(op, before, next))
    const choice = gateIndex(run.x)
    const good = results[choice] === Math.max(...results)
    run.count = applyOp(row.options[choice], before)
    judge(run, good)
    run.events.push({ type: 'gate', row: index, choice, good, before, after: run.count, label: opLabel(row.options[choice]) })
  } else if (row.type === 'quiz') {
    const choice = quizIndex(run.x)
    const good = row.quiz.choices[choice] === row.quiz.answer
    run.count = clamp(before + (good ? row.bonus : -row.penalty), 1, MAX_COUNT)
    judge(run, good)
    run.events.push({ type: 'quiz', row: index, choice, good, before, after: run.count, prompt: row.quiz.prompt, answer: row.quiz.answer })
  } else if (row.type === 'pack') {
    const packed = packRobots(before, row.size)
    run.count = packed.count
    run.events.push({ type: 'pack', row: index, before, after: run.count, size: row.size, ...packed })
  } else if (row.type === 'enemy') {
    run.count = Math.max(1, before - row.value)
    run.events.push({ type: 'enemy', row: index, before, after: run.count, value: row.value })
  } else {
    const hit = Math.abs(run.x - hazardX(row, run.time)) < row.half + 0.6
    if (hit) { run.count = Math.max(1, before - row.loss); run.combo = 0; run.fever = false }
    run.events.push({ type: 'hazard', row: index, hit, before, after: run.count })
  }
  // 새 로봇이 생기면 벨트가 잠깐 느려지고, 조립 팔이 눈앞에서 로봇을 만든다.
  if (run.count > before) run.build = BUILD_TIME
}

/** 보스 앞에 선 순간 승패가 정해진다. 나머지는 연출이다. */
function settle(run) {
  const { stage } = run
  run.win = run.count >= stage.bossHp
  const stars = run.win ? starsFor(run.count, stage.best) : 0, leftover = Math.max(0, run.count - stage.bossHp)
  const coins = run.win ? run.coins + stars * 5 + Math.min(30, leftover) : Math.floor(run.coins / 2)
  return { win: run.win, stars, coins, count: run.count, best: stage.best, bossHp: stage.bossHp, picks: run.picks, goodPicks: run.goodPicks }
}

function finish(run) {
  run.result = run.outcome
  run.phase = run.win ? 'won' : 'lost'
  run.events.push({ type: 'end', ...run.result })
}

export const BRAKE_SPEED = 0.35
export const BUILD_TIME = 1.25
const BUILD_SPEED = 0.42

/** brake를 누르고 있는 동안에는 천천히 달려 문 앞에서 계산할 시간을 번다. */
export function stepRun(run, dt, targetX, brake = false) {
  const { stage } = run
  run.time += dt
  if (run.phase === 'run') {
    run.x += (clamp(targetX, -LEADER_LIMIT, LEADER_LIMIT) - run.x) * Math.min(1, dt * 14)
    const next = stage.rows[run.rowIndex]
    const thinking = stage.cfg.easy && next && next.type !== 'enemy' && next.type !== 'pack' && next.z - run.z < 11
    run.build = Math.max(0, run.build - dt)
    run.braking = brake
    run.speedK += ((brake ? BRAKE_SPEED : run.build > 0 ? BUILD_SPEED : thinking ? 0.6 : 1) - run.speedK) * Math.min(1, dt * (brake ? 7 : 4))
    run.z += stage.cfg.speed * run.speedK * dt
    while (run.coinIndex < stage.coins.length && stage.coins[run.coinIndex].z <= run.z + 0.4) {
      const index = run.coinIndex++
      if (Math.abs(stage.coins[index].x - run.x) < 1.4) {
        run.taken[index] = 1
        run.coins += run.fever ? 2 : 1
        run.events.push({ type: 'coin', index, total: run.coins })
      }
    }
    while (run.rowIndex < stage.rows.length && stage.rows[run.rowIndex].z <= run.z) {
      resolveRow(run, stage.rows[run.rowIndex], run.rowIndex)
      run.rowIndex += 1
    }
    if (run.z >= stage.length) {
      run.z = stage.length
      run.phase = 'boss'
      run.outcome = settle(run)
      run.toFire = Math.min(run.count, stage.bossHp)
      run.events.push({ type: 'boss', hp: stage.bossHp, count: run.count, outcome: run.outcome })
    }
  } else if (run.phase === 'boss') {
    run.bossTime += dt
    if (run.bossTime < 1.3) return run
    if (run.fired < run.toFire) {
      run.fireAcc += Math.max(5, run.toFire / 3.2) * dt
      while (run.fireAcc >= 1 && run.fired < run.toFire) {
        run.fireAcc -= 1
        run.fired += 1
        run.events.push({ type: 'shot', fired: run.fired, hpLeft: stage.bossHp - run.fired, squadLeft: run.count - run.fired })
      }
    } else {
      run.endWait += dt
      if (run.endWait > 1.1) finish(run)
    }
  }
  return run
}

export const defaultProgress = () => ({ v: 1, stars: Array(STAGE_COUNT).fill(0), coins: 0, skins: ['basic'], skin: 'basic', easy: true, sound: true })

export function readProgress(storage) {
  const base = defaultProgress()
  try {
    const data = JSON.parse(storage.getItem(SAVE_KEY))
    if (!data || typeof data !== 'object') return base
    const skins = SKINS.map((skin) => skin.id).filter((id) => id === 'basic' || (Array.isArray(data.skins) && data.skins.includes(id)))
    return {
      ...base,
      stars: base.stars.map((_, i) => clamp(Math.floor(Number(data.stars?.[i]) || 0), 0, 3)),
      coins: clamp(Math.floor(Number(data.coins) || 0), 0, 999999),
      skins,
      skin: skins.includes(data.skin) ? data.skin : 'basic',
      easy: data.easy !== false,
      sound: data.sound !== false,
    }
  } catch { return base }
}

export function saveProgress(storage, progress) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(progress)) } catch { /* 저장 없이도 계속 놀 수 있다. */ }
}

export const unlockedStage = (progress) => Math.min(STAGE_COUNT, progress.stars.filter((value) => value > 0).length + 1)

export function recordResult(progress, stage, result) {
  return {
    ...progress,
    coins: progress.coins + result.coins,
    stars: progress.stars.map((value, i) => (i === stage - 1 ? Math.max(value, result.stars) : value)),
  }
}

export function buySkin(progress, id) {
  const skin = SKINS.find((item) => item.id === id)
  if (!skin) return progress
  if (progress.skins.includes(id)) return { ...progress, skin: id }
  if (progress.coins < skin.cost) return progress
  return { ...progress, coins: progress.coins - skin.cost, skins: [...progress.skins, id], skin: id }
}
