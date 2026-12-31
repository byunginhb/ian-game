import { localize } from '../lib/locale.js'
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gameClock } from '../lib/gameClock'
import { createRhythmAudio } from '../lib/rhythmAudio'
import { SONGS, MODES, CHARACTERS, LANE_KEYS, LANE_LABELS, RECORD_KEY, buildChart, findHit, nextOpenNote, HOLD_GRACE, POINTS, judge, scoreFor, starsFor } from '../lib/rhythm'
import { SHOWS, attendance, buildShow, litRows, placeVenue, runway } from '../lib/rhythmShow'
import { createVenue } from '../lib/rhythmVenue'
import { mountStage } from '../lib/arcadeStage'
import RhythmCharacter from '../components/RhythmCharacter'
import RhythmVideo from '../components/RhythmVideo'
import './RhythmParty.css'

const LANE_COLORS = ['#ff4d4d', '#ffb020', '#2fd36b', '#3f97ff', '#b48aff']
const GRADE_TEXT = { perfect: localize('최고!', 'Perfect!'), good: localize('좋아!', 'Good!'), late: localize('잘했어!', 'Nice!'), miss: localize('놓쳤어', 'Miss'), stray: localize('헛손!', 'Oops!'), hold: localize('끝까지!', 'Hold!'), cut: localize('더 길게!', 'Longer!') }
const LOOKAHEAD = 90
// 이 줄 수에 처음 닿으면 관객이 환호한다.
const CHEER_ROWS = [4, 7, 10]
const MODE_KEY = 'ian-rhythm-mode-v1'

const TACO_DROPS = Array.from({ length: 10 }, (_, index) => ({
  '--x': `${7 + (index * 31) % 85}%`,
  '--speed': `${3.6 + (index % 4) * .65}s`,
  '--delay': `${-index * .62}s`,
}))

function TacoRain() {
  return ['left', 'right'].map((side) => (
    <div key={side} className={`rp-taco-rain is-${side}`} aria-hidden="true">
      {TACO_DROPS.map((style) => <svg key={style['--delay']} style={style} viewBox="0 0 48 32"><path d="M4 27C4 11 13 3 24 3s20 8 20 24z" fill="#8a5a1d" /><path d="M5 21q3-6 6-2t6-6 7 1 7-1 6 6 6 2l1 6H4z" fill="#5fae3a" /><path d="M2 29C2 14 12 7 23 7s20 8 20 22z" fill="#f2b93f" /><path d="M14 19h2m7-5h2m5 9h2m-13 3h2" stroke="#b97a1c" strokeWidth="2.4" strokeLinecap="round" /></svg>)}
    </div>
  ))
}

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

// 한 곡의 기록이 깨져 있어도 메뉴가 열리게, 온전한 기록만 남긴다.
function readRecords() {
  const raw = readStorage(RECORD_KEY, {})
  return Object.fromEntries(Object.entries(typeof raw === 'object' ? raw : {}).filter(([, best]) => Number.isFinite(best?.score) && best.score >= 0 && [0, 1, 2, 3].includes(best.stars)))
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Records are optional. */ }
}

const Stars = ({ count }) => <span className="rp-stars" aria-label={localize(`별 ${count}개`, `Stars ${count}`)}>{[0, 1, 2].map((i) => <span key={i} className={i < count ? 'on' : ''}>★</span>)}</span>

/** Stop the browser from turning fast taps into zoom, text selection, drags or long-press menus. */
function useNoGestures(rootRef, padRef, screen) {
  useEffect(() => {
    const root = rootRef.current
    const prevent = (event) => event.preventDefault()
    const rootEvents = ['dblclick', 'contextmenu', 'selectstart', 'dragstart']
    rootEvents.forEach((type) => root.addEventListener(type, prevent))
    document.addEventListener('gesturestart', prevent)
    return () => {
      rootEvents.forEach((type) => root.removeEventListener(type, prevent))
      document.removeEventListener('gesturestart', prevent)
    }
  }, [rootRef])
  useEffect(() => {
    const pad = padRef.current
    if (!pad) return
    const prevent = (event) => { if (event.cancelable) event.preventDefault() }
    pad.addEventListener('touchstart', prevent, { passive: false })
    pad.addEventListener('touchmove', prevent, { passive: false })
    pad.addEventListener('touchend', prevent, { passive: false })
    return () => ['touchstart', 'touchmove', 'touchend'].forEach((type) => pad.removeEventListener(type, prevent))
  }, [padRef, screen])
}

export default function RhythmParty() {
  const [screen, setScreen] = useState('menu')
  const [modeId, setModeId] = useState(() => (readStorage(MODE_KEY, 'kid') === 'adult' ? 'adult' : 'kid'))
  const [records, setRecords] = useState(readRecords)
  const [song, setSong] = useState(SONGS[0])
  const [time, setTime] = useState(0)
  const [pressed, setPressed] = useState([false, false, false, false, false])
  const [feedback, setFeedback] = useState(null)
  const [result, setResult] = useState(null)
  const rootRef = useRef(null)
  const padRef = useRef(null)
  const playRef = useRef(null)
  const audioRef = useRef(null)
  const videoRef = useRef(null)
  const venueHostRef = useRef(null)
  const venueCanvasRef = useRef(null)
  const venueRef = useRef(null)
  const trackRef = useRef(null)
  const padsRef = useRef(null)
  const fingers = useRef(new Map())
  const liveRef = useRef(null)
  const mode = MODES[modeId]
  const waits = mode.waits && !song.videoId

  useNoGestures(rootRef, padRef, screen)
  useEffect(() => () => { audioRef.current?.close(); audioRef.current = null }, [])
  useEffect(() => gameClock.subscribe(() => audioRef.current?.setPaused(gameClock.isPaused())), [])

  // 공연장은 화면이 바뀌어도 하나를 계속 쓴다. 매 프레임 여기서 지금 상태를 읽어 간다.
  useEffect(() => { liveRef.current = { screen, song, stars: result?.stars ?? 0 }; venueRef.current?.refresh() }, [screen, song, result])
  useEffect(() => {
    const host = venueHostRef.current, state = {}
    const venue = createVenue({
      read() {
        const { screen: now = 'menu', stars = 0 } = liveRef.current ?? {}, play = now === 'play' ? playRef.current : null
        state.idle = !play; state.show = play?.show ?? null; state.time = play?.time ?? 0
        state.rows = play ? litRows(play.combo) : now === 'result' ? stars * 3.4 : 2
        state.attendance = play ? attendance(play.hits, play.openIndex) : now === 'result' ? 0.6 + stars * 0.14 : 0.8
        return state
      },
      scene(width, height) {
        const { song: now = SONGS[0], screen: at = 'menu' } = liveRef.current ?? {}, box = trackRef.current?.getBoundingClientRect(), base = host.getBoundingClientRect()
        const show = SHOWS[now.id]
        if (at !== 'play' || !box) return { ...show, place: placeVenue({ width, height, floor: height * (height < 460 ? 0.5 : 0.34) }) }
        const top = box.top - base.top, geometry = trackRef.current.geometry
        // 원곡 영상은 무대 화면 자리에 걸린다. 철골과 조명은 그 위에서 내려온다.
        const video = rootRef.current.querySelector('.rp-video')?.getBoundingClientRect()
        return { ...show, place: placeVenue({ width, height, top: video && video.bottom <= box.top + 2 ? video.top - base.top - 14 : top, floor: top + geometry.horizon, track: { left: box.left - base.left, width: box.width, hit: top + geometry.hit } }) }
      },
    })
    venueRef.current = venue
    const unmount = mountStage({ host, canvas: venueCanvasRef.current, stage: venue, emit() {} })
    return () => { unmount(); venueRef.current = null }
  }, [])

  // 런웨이의 길이와 기울기를 화면에 맞춘다. 판정선에서 배율이 1이라 건반과 줄이 어긋나지 않는다.
  useLayoutEffect(() => {
    const track = trackRef.current
    if (screen !== 'play' || !track) return
    const fit = () => {
      const { clientWidth: width, clientHeight: height } = track
      if (!width || !height) return
      const horizon = song.videoId ? Math.min(26, height * 0.1) : Math.min(300, height * (height < 300 ? 0.36 : 0.39)), hit = height - (height < 300 ? 20 : 32)
      const lane = runway(hit - horizon, height - hit)
      track.geometry = { horizon, hit }
      const { led } = placeVenue({ width: venueHostRef.current.clientWidth, height: venueHostRef.current.clientHeight, floor: horizon, track: { left: 0, width, hit } })
      const px = { horizon, hit, run: lane.length, below: lane.below, deep: lane.perspective, 'led-top': led.y, 'led-h': led.h, 'led-w': led.w }
      for (const [name, value] of Object.entries(px)) track.style.setProperty(`--${name}`, `${value.toFixed(1)}px`)
      venueRef.current?.refresh()
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(track)
    return () => observer.disconnect()
  }, [screen, song])

  const audio = () => (audioRef.current ??= createRhythmAudio())

  const startSong = (next) => {
    if (!next.videoId) audio().unlock()
    const chart = buildChart(next, mode)
    playRef.current = {
      chart, time: -mode.travel - 800, lastClock: gameClock.now(), results: {}, score: 0, combo: 0, maxCombo: 0,
      backingIndex: 0, openIndex: 0, waiting: null, holds: {}, held: 0,
      show: buildShow(chart, next.meter), hits: 0, first: 0, cheered: 0, stamp: 0,
    }
    fingers.current.clear()
    setSong(next)
    setTime(-mode.travel - 800)
    setPressed([false, false, false, false, false])
    setFeedback(null)
    setScreen('play')
  }

  const finish = useCallback(() => {
    const play = playRef.current
    const grades = Object.values(play.results)
    const count = (grade) => grades.filter((g) => g === grade).length
    const stars = starsFor(play.results, play.chart.notes.length)
    const key = `${modeId}:${song.id}`
    const best = records[key]
    const isBest = !best || play.score > best.score
    if (isBest) {
      const next = { ...records, [key]: { score: play.score, stars: Math.max(stars, best?.stars ?? 0) } }
      setRecords(next)
      writeStorage(RECORD_KEY, next)
    }
    const holdTotal = play.chart.notes.filter((note) => note.hold).length
    setResult({ score: play.score, stars, isBest, maxCombo: play.maxCombo, perfect: count('perfect'), good: count('good'), late: count('late'), miss: count('miss'), held: play.held, holdTotal })
    if (stars) { audio().fanfare(); audio().cheer(.6 + stars * .4) }
    setScreen('result')
  }, [modeId, song, records])

  const endHold = useCallback((lane, finished) => {
    const play = playRef.current
    const hold = play?.holds[lane]
    if (!hold) return
    play.holds = Object.fromEntries(Object.entries(play.holds).filter(([key]) => Number(key) !== lane))
    if (finished || play.time >= hold.end - HOLD_GRACE) {
      play.held += 1
      play.score += POINTS.hold
      setFeedback({ grade: 'hold', id: `hold-${hold.id}`, lane })
      return
    }
    hold.sound?.stop()
    if (!waits) play.combo = 0
    setFeedback({ grade: 'cut', id: `cut-${hold.id}`, lane })
  }, [waits])

  useEffect(() => {
    if (screen !== 'play') return
    let frame
    const loop = () => {
      const play = playRef.current
      const clock = gameClock.now()
      if (song.videoId) {
        const player = videoRef.current
        if (player) play.time = player.getCurrentTime() * 1000
      } else if (!play.waiting) play.time += clock - play.lastClock
      play.lastClock = clock
      play.stamp = performance.now()
      Object.entries(play.holds).forEach(([lane, hold]) => { if (play.time >= hold.end) endHold(Number(lane), true) })
      const { backing, notes, duration } = play.chart
      play.openIndex = nextOpenNote(notes, play.results, play.openIndex)
      const open = notes[play.openIndex]
      if (waits && open && !play.waiting && play.time >= open.time) {
        // Hold the song with the note sitting on the line until its pad is pressed.
        play.time = open.time
        play.waiting = { id: open.id, lane: open.lane, since: clock }
      }
      while (!waits && play.openIndex < notes.length && notes[play.openIndex].time < play.time - mode.good) {
        const note = notes[play.openIndex]
        play.results = { ...play.results, [note.id]: 'miss' }
        play.combo = 0
        play.openIndex = nextOpenNote(notes, play.results, play.openIndex)
        setFeedback({ grade: 'miss', id: note.id, lane: note.lane })
      }
      while (play.backingIndex < backing.length && backing[play.backingIndex].time <= play.time + LOOKAHEAD) {
        const event = backing[play.backingIndex++]
        // Skip stale beats after a slow frame instead of playing them in a burst.
        if (play.time - event.time < 120) audio().backing(event, Math.max(0, event.time - play.time) / 1000)
      }
      setTime(play.time)
      const ended = song.videoId ? videoRef.current?.getPlayerState() === 0 : play.time > duration + 1200
      if (ended) finish()
      else frame = gameClock.requestAnimationFrame(loop)
    }
    frame = gameClock.requestAnimationFrame(loop)
    return () => gameClock.cancelAnimationFrame(frame)
  }, [screen, mode, waits, finish, endHold, song.videoId])

  const press = useCallback((lane, stamp) => {
    const play = playRef.current
    if (screen !== 'play' || !play || (song.videoId && videoRef.current?.getPlayerState() !== 1)) return
    let note
    let grade
    if (play.waiting) {
      if (lane !== play.waiting.lane) { audio().tap(); return }
      note = play.chart.notes[play.waiting.id]
      grade = judge(gameClock.now() - play.waiting.since, mode) ?? 'late'
      play.waiting = null
    } else {
      // 마지막 프레임이 아니라 손가락이 실제로 닿은 순간으로 판정한다.
      const drift = song.videoId || !stamp ? 0 : stamp - play.stamp
      const at = play.time + (Math.abs(drift) <= 60 ? drift : 0)
      note = findHit(play.chart.notes, play.results, lane, at, mode.good)
      grade = note && judge(at - note.time, mode)
    }
    if (!grade) {
      if (!song.videoId) audio().tap()
      if (!waits && play.combo) { play.combo = 0; setFeedback({ grade: 'stray', id: `stray-${gameClock.now()}`, lane }) }
      return
    }
    play.combo = grade === 'late' ? 0 : play.combo + 1
    play.maxCombo = Math.max(play.maxCombo, play.combo)
    play.score += scoreFor(grade, play.combo)
    play.results = { ...play.results, [note.id]: grade }
    play.hits += 1
    venueRef.current?.flare(lane)
    const rows = litRows(play.combo)
    if (!song.videoId && CHEER_ROWS.includes(rows) && rows > play.cheered) { play.cheered = rows; audio().cheer(.5 + rows * .05) }
    const sound = song.videoId ? null : audio().melody(note.midi, note.length)
    if (note.hold) play.holds = { ...play.holds, [lane]: { id: note.id, end: note.time + note.length, sound } }
    setFeedback({ grade, id: note.id, lane })
  }, [screen, mode, waits, song.videoId])

  const release = useCallback((lane) => {
    setPressed((old) => old.map((value, i) => (i === lane ? false : value)))
    endHold(lane, false)
  }, [endHold])

  const setLane = (lane, down) => setPressed((old) => old.map((value, i) => (i === lane ? down : value)))

  useEffect(() => {
    if (screen !== 'play') return
    const onKey = (event) => {
      const lane = LANE_KEYS.indexOf(event.code)
      if (lane < 0 || event.ctrlKey || event.metaKey || event.altKey) return
      event.preventDefault()
      if (event.type === 'keyup') { release(lane); return }
      if (event.repeat) return
      setLane(lane, true)
      press(lane, event.timeStamp)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey) }
  }, [screen, press, release])

  // 손가락마다 누른 줄을 기억한다. 건반 사이 틈이나 판정선 바로 위를 짚어도 그 줄로 친다.
  const laneAt = (event) => {
    const pad = event.target.closest?.('.rp-pad')
    if (pad) return Number(pad.dataset.lane)
    const box = padsRef.current.getBoundingClientRect()
    if (event.clientY < box.top - 90 || event.clientX < box.left || event.clientX > box.right) return -1
    return Math.min(4, Math.floor((event.clientX - box.left) / box.width * 5))
  }
  const lift = useCallback((pointerId) => {
    const lane = fingers.current.get(pointerId)
    if (lane === undefined) return
    fingers.current.delete(pointerId)
    if (![...fingers.current.values()].includes(lane)) release(lane)
  }, [release])
  const touch = (event) => {
    if (event.button > 0) return
    const lane = laneAt(event)
    if (lane < 0) return
    event.preventDefault()
    lift(event.pointerId)
    fingers.current.set(event.pointerId, lane)
    setLane(lane, true)
    press(lane, event.timeStamp)
  }
  useEffect(() => {
    if (screen !== 'play') return
    const up = (event) => { audioRef.current?.wake(); lift(event.pointerId) }
    const drop = () => { for (const id of [...fingers.current.keys()]) lift(id) }
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('blur', drop)
    return () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('blur', drop) }
  }, [screen, lift])

  const chooseMode = (id) => { setModeId(id); writeStorage(MODE_KEY, id) }
  const play = playRef.current
  const host = CHARACTERS[song.host]
  const waitLane = play?.waiting?.lane
  const tacoPlay = screen === 'play' && song.videoId
  const show = SHOWS[song.id]

  const visible = []
  if (screen === 'play' && play) {
    const { notes } = play.chart
    while (play.first < notes.length && notes[play.first].time + notes[play.first].length < time - 400) play.first++
    for (let i = play.first; i < notes.length && notes[i].time - time <= mode.travel; i++) {
      const note = notes[i], holding = play.holds[note.lane]?.id === note.id, graded = play.results[note.id]
      if (holding || (note.time - time >= -260 && (!graded || graded === 'miss'))) visible.push({ note, holding, missed: graded === 'miss' })
    }
  }
  const beat = play ? time / play.chart.beatMs : 0
  // 캐릭터도 CSS 시간이 아니라 노래 박자에 맞춰 뛴다.
  const dance = play && { transform: `translateY(${(-Math.abs(Math.sin(beat * Math.PI)) * (play.combo >= 10 ? 13 : 7)).toFixed(1)}%) rotate(${(Math.sin(beat * Math.PI) * (play.combo >= 10 ? 9 : 4)).toFixed(1)}deg)` }

  return (
    <div ref={rootRef} className={`rp-container is-${screen}${tacoPlay ? ' is-taco' : ''}`} style={{ '--host': host.color, '--a': show.colors[0], '--b': show.colors[1] }}>
      <div ref={venueHostRef} className="rp-venue" aria-hidden="true"><canvas ref={venueCanvasRef} /></div>
      {screen === 'menu' && (
        <div className="rp-menu">
          <header className="rp-menu-head">
            <h1>{localize('리듬 파티', 'Rhythm Party')}</h1>
            <p>{localize('음표가 선에 닿을 때 건반을 눌러요. 잘 치면 관객석에 응원봉이 켜져요!', 'Hit the keys as notes reach the line. Play well and the crowd lights up!')}</p>
            <p className="rp-how"><span><b>PC</b> <kbd>C</kbd><kbd>V</kbd><kbd>B</kbd><kbd>N</kbd><kbd>M</kbd></span><span><b>{localize('모바일', 'Touch')}</b> {localize('아래 건반 터치', 'Tap the pads')}</span><span>{localize('꼬리 달린 음표는 끝까지 꾹', 'Hold long notes to the end')}</span></p>
            <div className="rp-modes" role="group" aria-label={localize("난이도", "Difficulty")}>
              {Object.entries(MODES).map(([id, item]) => <button key={id} aria-pressed={modeId === id} onClick={() => chooseMode(id)}><strong>{item.label}</strong> <span>{item.hint}</span></button>)}
            </div>
          </header>
          <ul className="rp-songs">
            {SONGS.map((item, index) => {
              const best = records[`${modeId}:${item.id}`], { colors } = SHOWS[item.id]
              return (
                <li key={item.id}>
                  <button className="rp-song" style={{ '--a': colors[0], '--b': colors[1] }} onClick={() => startSong(item)}>
                    <span className="rp-song-number" aria-hidden="true">{index + 1}</span>
                    <RhythmCharacter id={item.host} />
                    <span className="rp-song-text"><strong>{item.title}</strong><span>{localize(`${item.ko} · `, '')}{CHARACTERS[item.host].name}</span></span>
                    <span className="rp-song-best">{best ? <><Stars count={best.stars} /><small>{best.score.toLocaleString()}</small></> : <small>{localize('새 노래', 'New')}</small>}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {screen === 'play' && play && (
        <>
          {tacoPlay && <TacoRain />}
          <div className="rp-hud">
            {tacoPlay && <RhythmCharacter id={song.host} />}
            <div className="rp-hud-song"><strong>{song.title}</strong><span>{mode.label} {localize('모드', 'mode')}{tacoPlay ? localize(' · 연속 재생', ' · Loop') : ''}</span></div>
            <div className="rp-hud-score"><strong>{play.score.toLocaleString()}</strong><span>{play.combo > 1 ? localize(`${play.combo} 콤보`, `${play.combo} Combo`) : ' '}</span></div>
            <button className="rp-quit" onClick={() => setScreen('menu')}>{localize('그만', 'Exit')}</button>
          </div>
          {tacoPlay && <div className="rp-lyrics">It&apos;s raining tacos!</div>}
          {tacoPlay && <RhythmVideo videoId={song.videoId} playerRef={videoRef} />}
          <div ref={padRef} className={`rp-stage${waitLane !== undefined ? ' is-waiting' : ''}`} onPointerDown={touch}>
            <div className="rp-highway">
              <div ref={trackRef} className="rp-track">
                {!tacoPlay && <div className="rp-led">
                  <RhythmCharacter id={song.host} style={dance} />
                  {play.combo > 1 && <div className="rp-led-combo" aria-hidden="true"><b>{play.combo}</b><span>{localize('콤보', 'COMBO')}</span></div>}
                </div>}
                <div className="rp-runway">
                  {LANE_COLORS.map((color, lane) => <div key={lane} className={`rp-lane${pressed[lane] ? ' is-down' : ''}${waitLane === lane ? ' is-target' : ''}`} style={{ '--lane': color }} />)}
                  <div className="rp-beats" style={{ '--gap': `calc(var(--run) * ${(play.chart.beatMs / mode.travel).toFixed(4)})`, transform: `translateY(calc(var(--gap) * ${(((beat % 1) + 1) % 1).toFixed(4)}))` }} />
                  <div className="rp-hit-line" />
                  {visible.map(({ note, holding, missed }) => {
                    const y = holding ? 1 : 1 - (note.time - time) / mode.travel
                    const tail = note.hold && Math.max(0, 1 - (note.time + note.length - time) / mode.travel)
                    const style = { left: `${note.lane * 20}%`, '--lane': LANE_COLORS[note.lane] }, state = `${holding ? ' is-holding' : ''}${missed ? ' is-miss' : ''}`
                    return (
                      <Fragment key={note.id}>
                        {note.hold && <div className={`rp-tail${state}`} style={{ ...style, height: `calc(var(--run) * ${Math.max(0, y - tail).toFixed(4)})`, transform: `translateY(calc(var(--run) * ${tail.toFixed(4)}))` }} />}
                        <div className={`rp-note${note.hold ? ' is-hold' : ''}${state}`} style={{ ...style, transform: `translateY(calc(var(--run) * ${y.toFixed(4)}))` }} />
                      </Fragment>
                    )
                  })}
                </div>
                {waitLane !== undefined && <div className="rp-wait" style={{ left: `clamp(64px, ${waitLane * 20 + 10}%, calc(100% - 64px))` }}>{localize('여기를 눌러요!', 'Tap here!')}</div>}
                {time < 0 && <div className="rp-count">{Math.ceil(-time / 1000) > 3 ? localize('준비!', 'Ready!') : Math.ceil(-time / 1000) || localize('시작!', 'Go!')}</div>}
                {feedback && <div key={feedback.id} className={`rp-feedback is-${feedback.grade}`} style={{ left: `clamp(38px, ${feedback.lane * 20 + 10}%, calc(100% - 38px))` }}>{GRADE_TEXT[feedback.grade]}</div>}
              </div>
            </div>
            <div ref={padsRef} className="rp-pads">
              {LANE_LABELS.map((label, lane) => (
                <button key={label} data-lane={lane} className={`rp-pad${pressed[lane] ? ' is-down' : ''}${waitLane === lane ? ' is-target' : ''}`} style={{ '--lane': LANE_COLORS[lane] }} aria-label={localize(`${lane + 1}번 건반 (${label})`, `Key ${lane + 1} (${label})`)}
                  onClick={(event) => { if (event.detail === 0) { press(lane); endHold(lane, false) } }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {screen === 'result' && result && (
        <div className="rp-result">
          <div className="rp-result-screen" role="status">
            <RhythmCharacter id={song.host} className="rp-dance" />
            <h2>{result.stars === 3 ? localize('완벽한 무대!', 'Flawless!') : result.stars ? localize('멋진 연주!', 'Great show!') : localize('다시 해 볼까?', 'Try again?')}</h2>
            <p className="rp-result-song">{song.title} · {mode.label} {localize('모드', 'mode')}</p>
            <Stars count={result.stars} />
            <p className="rp-result-score">{result.score.toLocaleString()}{localize('점', ' pts')}{result.isBest && <em>{localize('최고 기록!', 'New best!')}</em>}</p>
            <dl className="rp-result-grid">
              <div><dt>{localize('최고', 'Perfect')}</dt><dd>{result.perfect}</dd></div>
              <div><dt>{localize('좋아', 'Good')}</dt><dd>{result.good}</dd></div>
              {modeId === 'kid' ? <div><dt>{localize('기다림', 'Waits')}</dt><dd>{result.late}</dd></div> : <div><dt>{localize('놓침', 'Miss')}</dt><dd>{result.miss}</dd></div>}
              {result.holdTotal > 0 && <div><dt>{localize('길게', 'Holds')}</dt><dd>{result.held}/{result.holdTotal}</dd></div>}
              <div><dt>{localize('콤보', 'Combo')}</dt><dd>{result.maxCombo}</dd></div>
            </dl>
          </div>
          <div className="rp-result-actions">
            <button onClick={() => startSong(song)}>{localize('한 번 더', 'Again')}</button>
            <button onClick={() => setScreen('menu')}>{localize('다른 노래', 'Songs')}</button>
          </div>
        </div>
      )}
    </div>
  )
}
