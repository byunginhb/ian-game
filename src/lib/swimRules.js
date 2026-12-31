/** 50m 자유형 경주의 규칙. 25m 풀을 한 번 돌아온다. 그림과 소리는 모른다. */
import { localize } from './locale.js'

export const POOL = 25, RACE = 50, LANES = 6
export const TYPES = {
  child: {
    label: localize('어린이', 'Kids'), about: localize('박자가 느긋해요', 'Gentle rhythm'),
    tempo: 0.5, perfect: [0.74, 1.5], good: [0.52, 2.1], early: 0.62, okay: 0.84, power: 1.75, slip: 0.9, spurt: 4, turn: [0.6, 3.2],
    rivals: [30, 27.4, 25.4], spread: 1, mercy: 0.93, record: 22.4, fill: 10,
  },
  adult: {
    label: localize('어른', 'Adults'), about: localize('박자도 상대도 빨라요', 'Fast rhythm, fast rivals'),
    tempo: 0.42, perfect: [0.82, 1.26], good: [0.62, 1.7], early: 0.4, okay: 0.8, power: 2.05, slip: 0.72, spurt: 3, turn: [0.7, 2.1],
    rivals: [25.4, 24.1, 23], spread: 0.7, mercy: 1, record: 20.6, fill: 14,
  },
}
export const ROUNDS = [localize('예선', 'Heat'), localize('준결승', 'Semifinal'), localize('결승', 'Final')]
export const QUALIFY = 3
/** pace는 가장 빠른 상대보다 몇 초 늦는지. */
export const SWIMMERS = [
  { id: 'coral', name: localize('코랄', 'Coral'), code: 'COR', pace: 2.3 },
  { id: 'wave', name: localize('웨이브', 'Wave'), code: 'WAV', pace: 0.9 },
  { id: 'ian', name: localize('이안', 'Ian'), code: 'IAN', player: true },
  { id: 'shark', name: localize('샤크', 'Shark'), code: 'SHK', pace: 0 },
  { id: 'turtle', name: localize('터틀', 'Turtle'), code: 'TUR', pace: 1.7 },
  { id: 'rocket', name: localize('로켓', 'Rocket'), code: 'ROK', pace: 0.4 },
]
export const PLAYER = SWIMMERS.findIndex((one) => one.player)

const DRAG = 1.2, KICK = 0.62, FLIGHT = 0.5, AUTO_DIVE = 1.3, TURN_AT = POOL - 0.9
const SURFACE = [6.6, POOL + 5.4]
const DIVES = { perfect: 1.08, good: 1, late: 0.9 }, TURNS = { perfect: [0.7, 3.5], good: [0.88, 3.1], missed: [1.08, 2.75] }
export const TURN_CUE = 4.6

const seconds = (value) => (Number.isFinite(value) && value > 15 && value < 200 ? value : null)
export function parseSave(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  return {
    wins: Number.isInteger(source.wins) && source.wins > 0 ? source.wins : 0,
    best: Object.fromEntries(Object.keys(TYPES).map((type) => [type, seconds(source.best?.[type])])),
    type: Object.hasOwn(TYPES, source.type) ? source.type : null,
  }
}
export const recordOf = (type, best) => (best && best < TYPES[type].record ? { time: best, mine: true } : { time: TYPES[type].record, mine: false })
export const clock = (time) => (time >= 60 ? `${Math.floor(time / 60)}:${(time % 60).toFixed(2).padStart(5, '0')}` : time.toFixed(2))

const newSwimmer = (info, lane) => ({ lane, id: info.id, player: Boolean(info.player), mode: 'block', t: 0, d: 0, v: 0, phase: 0, react: null, split: null, finish: null, spurting: false })

/** 다이빙, 잠영, 턴, 터치는 누구에게나 똑같다. swim은 물 위에서 헤엄치는 동안만 부른다. */
function advance(one, dt, time, dive, turnGrade, swim, emit) {
  one.t += dt
  if (one.mode === 'flight') {
    one.d += one.v * dt
    if (one.t >= FLIGHT) { one.mode = 'under'; one.t = 0; one.v = 3.5 * dive; emit('splash', one) }
  } else if (one.mode === 'under') {
    one.v += (1.95 - one.v) * Math.min(1, 0.85 * dt); one.d += one.v * dt
    if (one.d >= SURFACE[one.split === null ? 0 : 1]) { one.mode = 'swim'; one.t = 0; emit('surface', one) }
  } else if (one.mode === 'swim') {
    swim(); one.d += one.v * dt
    if (one.split === null && one.d >= TURN_AT) { one.mode = 'turn'; one.t = 0; one.turn = turnGrade(); one.span = TURNS[one.turn][0]; one.from = one.d; emit('turn', one) } else if (one.d >= RACE) { one.d = RACE; one.mode = 'done'; one.t = 0; one.finish = time; one.v = 0; emit('touch', one) }
  } else if (one.mode === 'turn') {
    const [length, push] = TURNS[one.turn], k = Math.min(1, one.t / length)
    one.d = one.from + (POOL - one.from) * k; one.v = 0
    if (k >= 1) { one.d = POOL; one.split = time; one.mode = 'under'; one.t = 0; one.v = push; emit('split', one) }
  }
}

/** 목표 기록에 맞춰 헤엄치는 상대. cruise는 물 위에서의 평균 빠르기. */
function rivalSwim(one, dt, cruise, wobble) {
  const finishing = one.d > RACE - 9 ? 1.07 : 1
  const want = cruise * finishing * wobble
  one.v += (want - one.v) * Math.min(1, 2.4 * dt)
  one.phase += (Math.PI / (one.d > RACE - 9 ? 0.43 : 0.5)) * dt
}
function timeFor(cruise, react) {
  const one = newSwimmer({}, 0); let time = 0
  while (one.finish === null && time < 90) {
    time += 1 / 60
    if (one.mode === 'block') { if (time >= react) { one.mode = 'flight'; one.t = 0; one.v = 5.1 } continue }
    advance(one, 1 / 60, time, 1, () => 'good', () => rivalSwim(one, 1 / 60, cruise, 1), () => {})
  }
  return one.finish ?? 90
}
export function cruiseFor(target, react = 0.22) {
  let low = 0.8, high = 4
  for (let i = 0; i < 16; i++) { const mid = (low + high) / 2; if (timeFor(mid, react) > target) low = mid; else high = mid }
  return (low + high) / 2
}
/** 세계기록 선: 기록과 똑같은 시간에 들어오는 유령 선수의 자리를 미리 적어 둔다. */
function recordTrack(target) {
  const one = newSwimmer({}, 0), cruise = cruiseFor(target), track = [0]; let time = 0
  while (one.finish === null && time < 90) {
    time += 1 / 60
    if (one.mode === 'block') { if (time >= 0.22) { one.mode = 'flight'; one.t = 0; one.v = 5.1 } } else advance(one, 1 / 60, time, 1, () => 'good', () => rivalSwim(one, 1 / 60, cruise, 1), () => {})
    track.push(one.d)
  }
  return (at) => (at <= 0 ? 0 : track[Math.min(track.length - 1, Math.round(at * 60))])
}

export function createRace({ type = 'child', round = 0, record = TYPES[type].record, random = Math.random } = {}) {
  const rule = TYPES[type]
  const racers = SWIMMERS.map(newSwimmer), me = racers[PLAYER]
  const plans = SWIMMERS.map((one) => {
    if (one.player) return null
    const react = 0.17 + random() * 0.12
    return { react, cruise: cruiseFor(rule.rivals[round] + one.pace * rule.spread + (random() - 0.5) * 0.4, react), swing: random() * 6, lag: one.pace * 0.8 }
  })
  const recordAt = recordTrack(record)
  const game = { status: 'set', wait: 1.25 + random() * 1.1, time: 0, racers, me, energy: 0, spurt: 0, spurtUsed: false, combo: 0, lastSide: null, since: 9, strokes: 0, perfects: 0, early: false, turnPress: null, dive: 'good' }
  let pull = 0, quality = 0, events = [], armGoal = 0
  const emit = (name, one, extra) => events.push({ type: name, swimmer: one, player: one?.player, ...extra })

  const ranking = () => [...racers].sort((a, b) => (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.d - a.d)
  const rank = () => ranking().indexOf(me) + 1

  function leave(one, react, dive) { one.mode = 'flight'; one.t = 0; one.v = 5.1 * dive; one.react = react; emit('dive', one, { react, grade: one.player ? game.dive : 'good', early: one.player && game.early }) }
  function diveNow() {
    if (me.mode !== 'block') return false
    if (game.status === 'set') { // 너무 일찍 누르면 탈락 대신 출발이 조금 늦어진다.
      if (game.early) return false
      game.early = true; emit('early', me)
      return true
    }
    const react = game.time
    if (react < 0.05) return false
    game.dive = game.early ? 'late' : react <= 0.32 ? 'perfect' : react <= 0.62 ? 'good' : 'late'
    leave(me, react, DIVES[game.dive])
    return true
  }
  function stroke(side) {
    if (me.mode === 'block') return diveNow()
    if (me.mode !== 'swim' || game.status !== 'racing') return false
    if (game.lastSide === side) {
      if (game.since < 0.13) return false // 손가락이 떨려 두 번 눌린 것은 봐준다
      me.v *= rule.slip; game.combo = 0; quality *= 0.5
      emit('slip', me, { side })
      return true
    }
    const beat = game.since / rule.tempo, first = game.fresh
    const inside = ([from, to]) => beat >= from && beat <= to
    const grade = first || inside(rule.perfect) ? 'perfect' : inside(rule.good) ? 'good' : beat < rule.good[0] ? 'early' : 'late'
    game.fresh = false
    quality = { perfect: 1, good: rule.okay, late: rule.okay, early: rule.early }[grade]
    game.combo = grade === 'perfect' ? game.combo + 1 : grade === 'early' ? 0 : game.combo
    game.lastSide = side; game.since = 0; game.strokes++; if (grade === 'perfect') game.perfects++
    pull = rule.tempo * 0.95
    // 왼팔은 짝수, 오른팔은 홀수 반 바퀴. 첫 팔이 어느 쪽이든 그 팔이 움직인다.
    armGoal = Math.max(armGoal, me.phase / Math.PI) + 1
    if ((Math.round(armGoal) % 2 === 0) !== (side === 'right')) armGoal = Math.round(armGoal) + 1; else armGoal = Math.round(armGoal)
    if (!game.spurtUsed && grade !== 'early') {
      const before = game.energy
      game.energy = Math.min(1, before + 1 / rule.fill)
      if (game.energy > 0.999 && before <= 0.999) { game.energy = 1; emit('spurtReady', me) }
    }
    emit('stroke', me, { side, grade, combo: game.combo })
    return true
  }
  /** 가운데 단추가 지금 하는 일. 하나로 출발, 턴, 스퍼트를 모두 한다. */
  function action() {
    if (me.mode === 'block') return 'dive'
    if (me.mode === 'swim' && me.split === null && POOL - me.d < TURN_CUE && !game.turnPress) return 'turn'
    return 'spurt'
  }
  const actionReady = () => { const now = action(); return now === 'dive' || now === 'turn' || (me.mode === 'swim' && game.energy >= 1 && !game.spurtUsed) }
  function act() {
    const now = action()
    if (now === 'dive') return diveNow()
    if (now === 'turn') {
      const left = POOL - me.d
      game.turnPress = left >= rule.turn[0] && left <= rule.turn[1] ? 'perfect' : 'good'
      emit('turnPress', me, { grade: game.turnPress })
      return true
    }
    if (!actionReady()) return false
    game.spurtUsed = true; game.energy = 0; game.spurt = rule.spurt; me.spurting = true
    emit('spurt', me)
    return true
  }

  function swimPlayer(dt) {
    game.since += dt; pull = Math.max(0, pull - dt)
    const rhythm = 1 + Math.min(game.combo, 10) * 0.008
    const force = pull > 0 ? rule.power * quality * rhythm * (game.spurt > 0 ? 1.24 : game.spurtUsed ? 0.95 : 1) : 0
    me.v += (force + KICK * DRAG - DRAG * me.v) * dt
    if (game.spurt > 0) { game.spurt -= dt; if (game.spurt <= 0) { game.spurt = 0; me.spurting = false } }
    const goal = armGoal * Math.PI
    me.phase += Math.max(0, Math.min(goal - me.phase, (Math.PI / rule.tempo) * dt * Math.max(1, (goal - me.phase) / Math.PI)))
  }

  return Object.assign(game, {
    type, round, record, recordAt, rule, ranking, rank, stroke, act, action, actionReady,
    step(dt) {
      if (game.status === 'set') {
        game.wait -= dt
        for (const one of racers) one.t += dt
        if (game.wait <= 0) { game.status = 'racing'; emit('go') }
      } else if (game.status === 'racing' || game.status === 'touched') {
        game.time += dt
        racers.forEach((one, i) => {
          if (one.mode === 'done') { one.t += dt; return }
          const plan = plans[i], was = one.mode
          if (one.mode === 'block') {
            if (plan ? game.time >= plan.react : game.early ? game.time >= 0.7 : game.time >= AUTO_DIVE) {
              if (plan) leave(one, plan.react, 1); else { game.dive = 'late'; leave(one, game.time, DIVES.late) }
            }
            return
          }
          // 뒤처진 상대는 힘을 내 따라붙지만 앞지를 만큼은 아니다. 잘하는 아이도 끝까지 바로 뒤에 상대가 있다.
          const behind = me.d - one.d, push = 1 + Math.max(0, Math.min(0.45, (behind - 0.9 - plan?.lag) * 0.2))
          const wobble = plan ? (1 + 0.035 * Math.sin(game.time * 0.9 + plan.swing)) * (behind < -4 ? rule.mercy : push) : 1
          advance(one, dt, game.time, plan ? 1 : DIVES[game.dive], () => (plan ? 'good' : game.turnPress ?? 'missed'), () => (plan ? rivalSwim(one, dt, plan.cruise, wobble) : swimPlayer(dt)), emit)
          if (one.player && was !== 'swim' && one.mode === 'swim') { game.fresh = true; game.lastSide = null; game.since = 0; pull = 0; quality = 0 } // 물 위로 나온 뒤 첫 팔은 어느 쪽이든 좋다
        })
        if (game.status === 'racing' && me.finish !== null) { game.status = 'touched'; game.place = rank() }
      }
      const out = events; events = []
      return out
    },
    /** 남은 선수가 모두 들어올 때까지 경기를 마저 돌린 순위표 */
    results() {
      for (let i = 0; i < 12000 && racers.some((one) => one.finish === null); i++) game.step(1 / 120)
      return ranking().map((one) => ({ id: one.id, lane: one.lane, player: one.player, time: one.finish ?? 99, split: one.split, react: one.react }))
    },
  })
}

/** 경기가 끝난 뒤 다음에 무엇을 하는지 */
export function verdict(round, place) {
  if (round === ROUNDS.length - 1) return place === 1 ? 'champion' : place <= 3 ? 'medal' : 'out'
  return place <= QUALIFY ? 'advance' : 'out'
}
