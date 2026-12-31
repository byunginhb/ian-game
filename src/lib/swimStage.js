/** 경기와 중계 화면을 잇는 무대. 언제 어느 카메라로 보여 줄지, 결승 터치를 언제 다시 보여 줄지 정한다. */
import { prefersCalm } from './arcadeStage.js'
import { clock, createRace, PLAYER, POOL, SWIMMERS } from './swimRules.js'
import { createSwimScene } from './swimScene.js'

const FILM = 1 / 60, BEFORE = 1.35, AFTER = 0.55, SLOW = 0.36, LINGER = 1.5
const SCENIC = 6.5, INTRO = 2.3, AHEAD = [-1.9, -0.7, 0, -1.1, -2.4, -0.4]
/** 첫 화면의 중계: 여섯 선수가 물살을 가르는 모습을 세 카메라로 되풀이해 보여 준다. */
const cruise = (at) => { const t = at % SCENIC; return SWIMMERS.map((one, lane) => ({ lane, mode: 'swim', t: at, d: 7 + t * 1.75 + AHEAD[lane] + Math.sin(at * 0.7 + lane) * 0.12, v: 2.2, phase: (at / (0.6 + (lane === PLAYER ? 0 : 0.03 * (lane % 3 - 1))) + lane * 0.37) * Math.PI, split: null, finish: null, spurting: false })) }
const line = () => SWIMMERS.map((one, lane) => ({ lane, mode: 'stand', t: 0, d: 0, v: 0, phase: 0, split: null, finish: null, spurting: false }))
const copy = ({ lane, mode, t, d, v, phase, split, finish, spurting, span }) => ({ lane, mode, t, d, v, phase, split, finish, spurting, span })
/** 필름 두 장 사이를 채운다. 느린 화면이 뚝뚝 끊기지 않는다. */
const between = (a, b, k) => (a.mode === b.mode && b.t >= a.t ? { ...b, t: a.t + (b.t - a.t) * k, d: a.d + (b.d - a.d) * k, v: a.v + (b.v - a.v) * k, phase: a.phase + (b.phase - a.phase) * k } : a)

export function createSwimStage() {
  const calm = prefersCalm()
  let scene = null, race = null, phase = 'menu', timer = 0, film = [], filmDebt = 0, hud = '', board = '', boardAt = 0, name = '', since = 0, owed = 0, order = SWIMMERS.map((_, lane) => lane), podium = null, winner = null, show = 0, reel = 0, behind = null, sewAt = 1, skipped = 0
  try { scene = createSwimScene({ calm }) } catch { /* WebGL이 없으면 화면에서 안내한다. */ }

  function snapshot() {
    if (!race) return { type: 'hud', phase }
    const action = race.action()
    return { type: 'hud', phase, action, ready: race.actionReady(), energy: Math.round(race.energy * 20) / 20, spent: race.spurtUsed, spurting: race.spurt > 0, side: race.lastSide, strokes: race.strokes, canStroke: phase === 'race' && ['swim', 'block'].includes(race.me.mode), swimming: race.me.mode === 'swim', combo: Math.min(race.combo, 10) }
  }
  function table() {
    const list = race.ranking(), head = list[0]
    order = list.map((one) => one.lane)
    return { type: 'board', place: order.indexOf(PLAYER) + 1, rows: list.map((one) => ({ lane: one.lane, gap: one === head ? null : one.finish !== null && head.finish !== null ? `+${(one.finish - head.finish).toFixed(2)}` : head.d - one.d > 0.05 && head.d > 3 ? `+${((head.d - one.d) / 2.1).toFixed(1)}` : null })) }
  }
  /** 헤엄치는 동안에는 늘 등 뒤 카메라. 손이 쉬는 다이빙·턴·터치에서만 자리를 바꾼다. */
  function pickShot() {
    if (phase === 'menu') return `menu${Math.floor(show / SCENIC) % 3}`
    if (phase === 'intro') return 'intro'
    if (phase === 'podium') return 'podium'
    if (phase === 'replay' || phase === 'result') return phase
    const { me } = race
    if (me.mode === 'done') return 'wall'
    if (me.mode === 'block' || me.mode === 'flight' || (me.mode === 'under' && me.split === null && me.t < 0.45)) return 'set'
    if (me.mode === 'turn' || (me.mode === 'under' && me.split !== null && me.t < 0.4)) return 'turn'
    return 'chase'
  }
  const enter = (next) => { phase = next; timer = 0 }
  function finish(events) {
    const rows = race.results()
    order = rows.map((row) => row.lane); winner = order[0]
    if (race.round === 2 && race.place <= 3) { podium = order; enter('podium') } else enter('result')
    events.push({ type: 'over', rows, place: race.place })
  }

  return {
    element: scene?.element ?? null, fonts: [['40px "Black Han Sans"', 'IAN 0123456789 이안코랄웨이브샤크터틀로켓']],
    get race() { return race }, get phase() { return phase },
    snapshot, stats: () => scene?.stats(), flags: () => scene?.flagUrls() ?? {},
    clock: () => (race ? clock(race.me.finish ?? race.time) : '0.00'),
    /** 반대쪽 팔을 젓기 좋은 때까지 얼마나 찼는지(0~1) */
    beat: () => (race?.lastSide && !race.fresh ? Math.min(1, race.since / (race.rule.tempo * (race.rule.perfect[0] + 0.12))) : 1),
    layout(view) { scene?.frame(view); scene?.rewrite(); owed = 0 },
    start({ intro = false, ...options }) { race = createRace(options); scene?.record(options.record); podium = null; winner = null; film = []; filmDebt = 0; behind = null; hud = ''; board = ''; order = SWIMMERS.map((_, lane) => lane); enter(intro ? 'intro' : 'set') },
    menu() { race = null; podium = null; winner = null; show = 0; hud = ''; enter('menu') },
    /** 선수 소개를 넘기고 바로 출발대로 */
    ready() { if (phase === 'intro') enter('set') },
    stroke: (side) => (race && ['set', 'race'].includes(phase) ? race.stroke(side) : false),
    act: () => (race && ['set', 'race'].includes(phase) ? race.act() : false),
    skip() { if (phase === 'replay') timer = 99; else if (phase === 'touch') timer = 99 },

    step(dt) {
      const events = []
      timer += dt
      if (phase === 'intro' && timer > INTRO) enter('set')
      if (race && ['set', 'race', 'touch'].includes(phase)) {
        for (const event of race.step(dt)) {
          events.push(event)
          if (event.type === 'go') enter('race')
          if (event.type === 'split' && event.player) { let at = 0; while (race.recordAt(at) < POOL) at += 0.01; behind = race.me.split - at; events.push({ type: 'delta', value: behind }) }
          if (event.type === 'touch' && event.player) { winner = race.place === 1 ? PLAYER : race.ranking()[0].lane; enter('touch'); events.push({ type: 'finished', place: race.place, time: race.me.finish }) }
        }
        filmDebt += dt
        if (filmDebt >= FILM) { filmDebt -= FILM; film.push(race.racers.map(copy)); if (film.length > (BEFORE + LINGER) / FILM) film.shift() }
        if (race.time - boardAt > 0.25 || race.time < boardAt || events.length) { boardAt = race.time; const next = table(), id = JSON.stringify(next); if (id !== board) { board = id; events.push(next) } }
      }
      if (phase === 'touch' && timer > LINGER) { reel = 0; const at = film.findIndex((shot) => shot[PLAYER].mode === 'done'); film = film.slice(Math.max(0, at - Math.round(BEFORE / FILM)), at + Math.round(AFTER / FILM)); if (timer > 50 || film.length < 10) finish(events); else { enter('replay'); events.push({ type: 'replay' }) } } else if (phase === 'replay') { reel += (dt * SLOW) / FILM; if (reel >= film.length - 1 || timer > 50) finish(events) }
      const next = snapshot(), id = JSON.stringify(next)
      if (id !== hud) { hud = id; events.push(next) }
      return events
    },
    animate(dt) { owed += dt; if (phase === 'menu') { show += dt; if (show > sewAt) sewAt = scene?.prepare() ? show + 0.3 : Infinity } },
    draw() {
      if (!scene) return
      // GPU 없이 CPU로 그리는 기기에서는 세 번에 한 번만 그려 게임 시계를 지킨다.
      if (scene.software && owed > 0 && ++skipped % 3) return
      const next = pickShot(), slow = phase === 'replay' ? SLOW : 1
      if (next !== name) { name = next; since = 0 } else since += owed
      let racers = phase === 'menu' ? cruise(show) : phase === 'intro' ? line() : race.racers
      if (phase === 'replay') { const i = Math.min(film.length - 2, Math.floor(reel)); racers = film[i].map((one, lane) => between(one, film[i + 1][lane], Math.min(1, reel - i))) }
      scene.shoot({ racers, dt: owed * slow, name, k: since, recordAt: race && phase !== 'replay' && race.time > 0 && !podium ? race.recordAt(race.time) : null, live: phase === 'race', order, podium, winner: phase === 'touch' || phase === 'result' ? (winner === PLAYER || phase === 'result' ? winner : null) : null })
      owed = 0
    },
    dispose() { scene?.dispose(); scene = null },
  }
}
