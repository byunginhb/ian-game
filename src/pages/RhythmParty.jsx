import { localize } from '../lib/locale.js'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { gameClock } from '../lib/gameClock'
import { createRhythmAudio } from '../lib/rhythmAudio'
import { SONGS, MODES, CHARACTERS, LANE_KEYS, LANE_LABELS, RECORD_KEY, buildChart, findHit, nextOpenNote, HOLD_GRACE, POINTS, judge, scoreFor, starsFor } from '../lib/rhythm'
import RhythmCharacter from '../components/RhythmCharacter'
import RhythmVideo from '../components/RhythmVideo'
import './RhythmParty.css'

const LANE_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7']
const GRADE_TEXT = { perfect: localize('최고!', 'Perfect!'), good: localize('좋아!', 'Good!'), late: localize('잘했어!', 'Nice!'), miss: localize('놓쳤어', 'Miss'), stray: localize('헛손!', 'Oops!'), hold: localize('끝까지!', 'Hold!'), cut: localize('더 길게!', 'Longer!') }
const LOOKAHEAD = 90
const HIT_LINE = .86
const MODE_KEY = 'ian-rhythm-mode-v1'

const TACO_DROPS = Array.from({ length: 10 }, (_, index) => ({
  '--x': `${7 + (index * 31) % 85}%`,
  '--speed': `${3.6 + (index % 4) * .65}s`,
  '--delay': `${-index * .62}s`,
}))

function TacoRain() {
  return ['left', 'right'].map((side) => (
    <div key={side} className={`rp-taco-rain is-${side}`} aria-hidden="true">
      {TACO_DROPS.map((style) => <span key={style['--delay']} style={style}>🌮</span>)}
    </div>
  ))
}

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Records are optional. */ }
}

const Stars = ({ count }) => <span className="rp-stars" aria-label={localize(`별 ${count}개`, `Stars ${count}`)}>{[0, 1, 2].map((i) => <span key={i} className={i < count ? 'on' : ''}>★</span>)}</span>

/** Stop the browser from turning fast taps into zoom, text selection, drags or long-press menus. */
function useNoGestures(rootRef, padRef) {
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
  })
}

export default function RhythmParty() {
  const [screen, setScreen] = useState('menu')
  const [modeId, setModeId] = useState(() => (readStorage(MODE_KEY, 'kid') === 'adult' ? 'adult' : 'kid'))
  const [records, setRecords] = useState(() => readStorage(RECORD_KEY, {}))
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
  const mode = MODES[modeId]
  const waits = mode.waits && !song.videoId

  useNoGestures(rootRef, padRef)
  useEffect(() => () => audioRef.current?.close(), [])

  const audio = () => (audioRef.current ??= createRhythmAudio())

  const startSong = (next) => {
    if (!next.videoId) audio().unlock()
    const chart = buildChart(next, mode)
    playRef.current = {
      chart, time: -mode.travel - 800, lastClock: gameClock.now(), results: {}, score: 0, combo: 0, maxCombo: 0,
      backingIndex: 0, openIndex: 0, waiting: null, holds: {}, held: 0,
    }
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
    if (stars) audio().fanfare()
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

  const press = useCallback((lane) => {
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
      note = findHit(play.chart.notes, play.results, lane, play.time, mode.good)
      grade = note && judge(play.time - note.time, mode)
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
      press(lane)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey) }
  }, [screen, press, release])

  const chooseMode = (id) => { setModeId(id); writeStorage(MODE_KEY, id) }
  const play = playRef.current
  const host = CHARACTERS[song.host]
  const waitLane = play?.waiting?.lane
  const tacoPlay = screen === 'play' && song.videoId

  return (
    <div ref={rootRef} className={`rp-container is-${screen}${tacoPlay ? ' is-taco' : ''}`} style={{ '--host': host.color }}>
      {screen === 'menu' && (
        <div className="rp-menu">
          <header className="rp-menu-head">
            <div className="rp-parade" aria-hidden="true">{['pikachu', 'mario', 'sonic', 'lloyd'].map((id) => <RhythmCharacter key={id} id={id} />)}</div>
            <h1>{localize('리듬 파티', 'Rhythm Party')}</h1>
            <p>{localize('떨어지는 음표가 선에 닿을 때 건반을 눌러요!', 'Hit the keys as notes reach the line!')} <b>PC</b> <kbd>C</kbd><kbd>V</kbd><kbd>B</kbd><kbd>N</kbd><kbd>M</kbd> · <b>{localize('모바일', 'Touch')}</b> {localize('아래 건반 터치 · 꼬리 달린 음표는 끝까지 꾹!', 'Tap the pads and hold long notes to the end!')}</p>
            <div className="rp-modes" role="group" aria-label={localize("난이도", "Difficulty")}>
              {Object.entries(MODES).map(([id, item]) => <button key={id} aria-pressed={modeId === id} onClick={() => chooseMode(id)}>{item.label} · {item.hint}</button>)}
            </div>
          </header>
          <ul className="rp-songs">
            {SONGS.map((item) => {
              const best = records[`${modeId}:${item.id}`]
              return (
                <li key={item.id}>
                  <button className="rp-song" style={{ '--host': CHARACTERS[item.host].color }} onClick={() => startSong(item)}>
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
          {tacoPlay && <>
            <TacoRain />
            <div className="rp-lyrics"><span aria-hidden="true">♫</span> It&apos;s raining tacos!</div>
          </>}
          <div className="rp-hud">
            <RhythmCharacter id={song.host} className={play.combo >= 10 ? 'rp-dance is-hype' : 'rp-dance'} />
            <div className="rp-hud-song"><strong>{song.title}</strong><span>{mode.label} {localize('모드', 'mode')}{tacoPlay ? localize(' · 연속 재생', ' · Loop') : ''}</span></div>
            <div className="rp-hud-score"><strong>{play.score.toLocaleString()}</strong><span>{play.combo > 1 ? localize(`${play.combo} 콤보`, `${play.combo} Combo`) : ' '}</span></div>
            <button className="rp-quit" onClick={() => setScreen('menu')}>{localize('그만', 'Exit')}</button>
          </div>
          {tacoPlay && <RhythmVideo videoId={song.videoId} playerRef={videoRef} />}
          <div ref={padRef} className={`rp-stage${waitLane !== undefined ? ' is-waiting' : ''}`} style={{ '--beat': `${play.chart.beatMs}ms` }}>
            <div className="rp-highway">
              {LANE_COLORS.map((color, lane) => <div key={lane} className={`rp-lane${pressed[lane] ? ' is-down' : ''}${waitLane === lane ? ' is-target' : ''}`} style={{ '--lane': color }} />)}
              <div className="rp-hit-line" style={{ top: `${HIT_LINE * 100}%` }} />
              {play.chart.notes.map((note) => {
                const ahead = note.time - time
                const holding = play.holds[note.lane]?.id === note.id
                const result = play.results[note.id]
                if (ahead > mode.travel || (!holding && (ahead < -260 || (result && result !== 'miss')))) return null
                const y = holding ? HIT_LINE : (1 - ahead / mode.travel) * HIT_LINE
                const tail = note.hold && Math.max(0, (1 - (ahead + note.length) / mode.travel) * HIT_LINE)
                const style = { left: `${note.lane * 20}%`, '--lane': LANE_COLORS[note.lane] }
                return (
                  <Fragment key={note.id}>
                    {note.hold && <div className={`rp-tail${holding ? ' is-holding' : ''}${result === 'miss' ? ' is-miss' : ''}`} style={{ ...style, top: `${tail * 100}%`, height: `${(y - tail) * 100}%` }} />}
                    <div className={`rp-note${note.hold ? ' is-hold' : ''}${holding ? ' is-holding' : ''}${result === 'miss' ? ' is-miss' : ''}`} style={{ ...style, top: `${y * 100}%` }} />
                  </Fragment>
                )
              })}
              {waitLane !== undefined && <div className="rp-wait" style={{ left: `clamp(64px, ${waitLane * 20 + 10}%, calc(100% - 64px))` }}>{localize('여기를 눌러요!', 'Tap here!')}</div>}
              {time < 0 && <div className="rp-count">{Math.ceil(-time / 1000) > 3 ? localize('준비!', 'Ready!') : Math.ceil(-time / 1000) || localize('시작!', 'Go!')}</div>}
              {feedback && <div key={feedback.id} className={`rp-feedback is-${feedback.grade}`} style={{ left: `${feedback.lane * 20 + 10}%` }}>{GRADE_TEXT[feedback.grade]}</div>}
            </div>
            <div className="rp-pads">
              {LANE_LABELS.map((label, lane) => (
                <button key={label} className={`rp-pad${pressed[lane] ? ' is-down' : ''}${waitLane === lane ? ' is-target' : ''}`} style={{ '--lane': LANE_COLORS[lane] }} aria-label={localize(`${lane + 1}번 건반 (${label})`, `Key ${lane + 1} (${label})`)}
                  onPointerDown={(event) => { event.preventDefault(); setLane(lane, true); press(lane) }}
                  onPointerUp={() => release(lane)} onPointerCancel={() => release(lane)} onPointerLeave={() => release(lane)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {screen === 'result' && result && (
        <div className="rp-result" role="status">
          <RhythmCharacter id={song.host} className="rp-dance is-hype" />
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
          <div className="rp-result-actions">
            <button onClick={() => startSong(song)}>{localize('한 번 더', 'Again')}</button>
            <button onClick={() => setScreen('menu')}>{localize('다른 노래', 'Songs')}</button>
          </div>
        </div>
      )}
    </div>
  )
}
