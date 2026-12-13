import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { gameClock } from '../lib/gameClock'
import { CAST, MODES, WORLDS, makeRounds, roundReducer, startRound, summarize } from '../lib/whoIsThere'
import { createWhoIsThereAudio } from '../lib/whoIsThereAudio'
import './WhoIsThere.css'

const art = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/who-is-there/*.webp', { eager: true, import: 'default' }))
    .map(([path, url]) => [path.split('/').at(-1).replace('.webp', ''), url]),
)
const adventure = { id: 'all', icon: '✦', name: '네 곳 모험', shortName: '모험' }
const seconds = (ms) => (ms / 1000).toFixed(2)
const bestKey = (mode, world) => `ian-who-is-there-best-${mode}-${world}`

function readBest(mode, world) {
  try {
    return Math.max(0, Number(localStorage.getItem(bestKey(mode, world))) || 0)
  } catch {
    return 0
  }
}

function SoundButton({ muted, onToggle }) {
  return (
    <button className="wit-sound" type="button" onClick={onToggle} aria-pressed={!muted} aria-label="게임 소리">
      <span aria-hidden="true">{muted ? '♪̸' : '♪'}</span><span>소리 {muted ? '끔' : '켬'}</span>
    </button>
  )
}

function Intro({ mode, setMode, worldId, setWorldId, onStart, ready, sound }) {
  const scene = WORLDS.find((world) => world.id === worldId) ?? WORLDS[2]
  return (
    <div className="wit-intro" style={{ '--wit-accent': scene.color }}>
      <div className="wit-intro-copy">
        <div className="wit-intro-head"><span className="wit-eyebrow">이안의 숨바꼭질</span>{sound}</div>
        <h1>넌 <em>누구냐<span>?</span></em></h1>
        <p className="wit-intro-lead">뿔 없는 친구가 오면 기다려요.<br />{' '}뿔투성이가 나타나면 둘을 숨겨 줘!</p>
        <div className="wit-menu-options">
          <div>
            <h2 id="wit-mode-title">누가 놀아요?</h2>
            <div className="wit-mode-group" role="group" aria-labelledby="wit-mode-title">
              {Object.entries(MODES).map(([id, rule]) => (
                <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
                  <strong>{rule.label}</strong><span>{rule.time / 1000}초</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <h2 id="wit-world-title">어디로 갈까요?</h2>
            <div className="wit-world-group" role="group" aria-labelledby="wit-world-title">
              {[adventure, ...WORLDS].map((world) => (
                <button type="button" key={world.id} aria-pressed={worldId === world.id} onClick={() => setWorldId(world.id)}
                  title={world.name} aria-label={world.name} style={{ '--wit-world-color': world.color }}>
                  <span aria-hidden="true">{world.icon}</span>{world.shortName}
                </button>
              ))}
            </div>
          </div>
        </div>
        <button type="button" className="wit-primary wit-start" disabled={!ready} onClick={onStart}>
          {ready ? (worldId === 'all' ? '모험 시작!' : '이곳에서 연습!') : '무대 준비 중…'} <span aria-hidden="true">→</span>
        </button>
      </div>
      <div className="wit-poster" style={{ '--wit-background': `url("${art[scene.id]}")` }}>
        <div className="wit-poster-top"><span aria-hidden="true">{scene.icon}</span> {scene.name}</div>
        <div className="wit-poster-cast">
          {['moongchi', 'villain', 'bori'].map((id) => (
            <div key={id} className={`wit-poster-${id}`}>
              <img src={art[id]} alt="" />
              <span>{CAST[id].label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Clock({ deadline, initial, limit, active }) {
  const [remaining, setRemaining] = useState(initial)
  useEffect(() => {
    if (!active) return
    const interval = gameClock.setInterval(() => setRemaining(Math.max(0, deadline - gameClock.now())), 36)
    return () => gameClock.clearInterval(interval)
  }, [active, deadline])

  return (
    <div className={`wit-clock${active ? ' is-running' : ''}${active && remaining <= 1000 ? ' is-urgent' : ''}`}
      role="timer" aria-label={active ? `남은 시간 ${Math.ceil(remaining / 1000)}초` : `${deadline ? '남은' : '제한'} 시간 ${Math.ceil(remaining / 1000)}초`}>
      <span aria-hidden="true" className="wit-clock-icon">◷</span>
      <b aria-hidden="true">{Math.ceil(remaining / 1000)}초</b>
      <span aria-hidden="true" className="wit-clock-track"><span style={{ width: `${remaining / limit * 100}%` }} /></span>
    </div>
  )
}

function Atmosphere({ world, extra }) {
  return (
    <div className={`wit-atmosphere${extra ? ' is-active' : ''}`} aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <i key={index} style={{
          '--wit-x': `${(index * 29 + 7) % 100}%`,
          '--wit-y': `${(index * 23 + 5) % 84}%`,
          '--wit-delay': `${-index * .67}s`,
          '--wit-duration': `${4 + (index % 5) * 1.25}s`,
        }}>{world === 'wood' ? '❧' : world === 'ice' && index % 3 === 0 ? '✦' : '•'}</i>
      ))}
    </div>
  )
}

function Actor({ id, className = '', style }) {
  return (
    <div className={`wit-actor wit-actor-${id} ${className}`} style={style} aria-hidden="true">
      <div className="wit-actor-shadow" />
      <img src={art[id]} alt="" />
    </div>
  )
}

function Cover({ choice, index, enabled, result, onChoose }) {
  const selected = result?.slot === index
  const uncovered = result && result.kind !== 'early' && choice.safe
  const feedback = selected && result.kind === 'success' ? '✓' : selected ? '!' : uncovered ? '✓' : ''
  return (
    <div className={`wit-cover wit-cover-${choice.art} ${choice.effect ? `wit-effect-${choice.effect}` : ''}${selected ? ' is-chosen' : ''}${uncovered ? ' is-safe' : ''}`}>
      <button type="button" className="wit-target" onClick={() => onChoose(index)}
        aria-disabled={!enabled} tabIndex={enabled ? undefined : -1} aria-label={`${index + 1}번 ${choice.label}`}>
        <span className="wit-cover-shadow" aria-hidden="true" />
        <img className="wit-cover-art" src={art[choice.art]} alt="" />
        {choice.effect === 'blocked'
          ? <img className="wit-cover-effect wit-blockade" src={art[choice.art === 'log' ? 'bush' : 'pebbles']} alt="" />
          : choice.effect && <span className="wit-cover-effect" aria-hidden="true" />}
        <span className="wit-target-label"><kbd>{index + 1}</kbd><span>{choice.label}</span></span>
      </button>
      {feedback && <span className="wit-target-feedback" aria-hidden="true">{feedback}</span>}
    </div>
  )
}

const resultTitle = {
  success: '쏙! 둘 다 숨었다!',
  miss: '앗, 여기선 들켜요!',
  early: '앗, 친구가 왔어요!',
  timeout: '시간이 다 됐어요!',
}

function Stage({ board, round, onChoose, limit }) {
  const { world, covers, visitors, variant } = board
  const { phase, result } = round
  const visitor = visitors[round.visitorIndex]
  const active = phase === 'hide' || phase === 'friend'
  const selected = covers[result?.slot]
  const clockInitial = result?.kind === 'timeout' ? 0 : limit - (result?.elapsed ?? 0)
  const running = result?.kind === 'success' || result?.kind === 'miss'
  const move = running ? ['-33.333%', '0%', '33.333%'][result.slot] : '0%'
  const action = {
    inspect: '어디에 숨을까?',
    listen: '쉿… 누가 오고 있어요',
    friend: `뿔 없는 ${CAST[visitor]?.label}! 기다려요`,
    hide: '뿔투성이야! 얼른 숨어!',
    result: resultTitle[result?.kind],
  }[phase]

  return (
    <div className={`wit-stage wit-world-${world.id} wit-phase-${phase}${result ? ` wit-result-${result.kind}` : ''}`}
      style={{ '--wit-background': `url("${art[world.id]}")`, '--wit-accent': world.color }}>
      <Atmosphere world={world.id} extra={variant === 1} />
      <div className="wit-stage-top">
        <div className="wit-weather"><span aria-hidden="true">{world.icon}</span><span>{board.weather}</span></div>
        <Clock key={result ? 'stopped' : (round.deadline ?? 'ready')} deadline={round.deadline}
          initial={clockInitial} limit={limit} active={phase === 'hide'} />
      </div>
      <div className="wit-stage-prompt" role="status" aria-live="polite" aria-atomic="true">
        <span>{action}</span>
      </div>
      <div className={`wit-cast-lane${running ? ` is-running wit-run-${result.kind} wit-run-${selected.effect || 'plain'}` : ''}`}
        style={{ '--wit-destination': move }}>
        <Actor id="moongchi" className="wit-runner wit-runner-left" />
        <Actor id="bori" className="wit-runner wit-runner-right" />
      </div>
      {visitor && <Actor key={`${round.visitorIndex}-${visitor}`} id={visitor}
        className={`wit-visitor${result?.kind === 'success' ? ' is-fooled' : ''}`} />}
      <div className="wit-targets" role="group" aria-label="숨을 곳">
        {covers.map((choice, index) => (
          <Cover key={choice.art} choice={choice} index={index} enabled={active} result={result} onChoose={onChoose} />
        ))}
      </div>
      {result?.kind === 'success' && (
        <div className="wit-burst" aria-hidden="true" style={{ '--wit-destination': move }}>
          {['✦', '✧', '✦', '★', '✧'].map((mark, index) => <span key={index} style={{ '--wit-ray': index }}>{mark}</span>)}
        </div>
      )}
    </div>
  )
}

function RoundFooter({ board, round, onReady, onNext, last }) {
  const { phase, result } = round
  const action = useRef(null)
  useEffect(() => {
    if (phase === 'result' || phase === 'inspect') action.current?.focus({ preventScroll: true })
  }, [phase])
  if (result) {
    const clue = result.kind === 'timeout' ? '다음에는 숨을 곳을 먼저 살펴봐요!'
      : result.kind === 'early' ? '뿔 없는 친구예요. 뿔이 보일 때까지 기다려요!'
        : board.covers[result.slot].clue
    return (
      <div className="wit-round-footer wit-feedback-footer">
        <p>{clue}{result.kind === 'success' && <b> {seconds(result.elapsed)}초 만에 성공!</b>}</p>
        <button type="button" className="wit-primary" ref={action} onClick={onNext}>{last ? '결과 보기' : '다음 판'} <span aria-hidden="true">→</span></button>
      </div>
    )
  }
  return (
    <div className="wit-round-footer">
      <p>{phase === 'inspect' ? board.world.tip : '숨을 곳을 누르거나 키보드 1 · 2 · 3'}</p>
      {phase === 'inspect' && <button type="button" className="wit-primary" ref={action} onClick={onReady}>준비됐어! <span aria-hidden="true">→</span></button>}
    </div>
  )
}

function Results({ rounds, results, previous, retry, menu }) {
  const { stars, longest, fastest } = summarize(results)
  return (
    <div className="wit-finale" style={{ '--wit-background': `url("${art[rounds.at(-1).world.id]}")` }}>
      <div className="wit-finale-card">
        <div className="wit-finale-friends" aria-hidden="true"><img src={art.moongchi} alt="" /><span>✦</span><img src={art.bori} alt="" /></div>
        <h1>{stars === rounds.length ? '숨바꼭질 대장!' : '숨바꼭질 완료!'}</h1>
        <p>{stars > previous ? '별 기록을 새로 세웠어요!' : stars > 0 ? '두 친구와 함께 또 놀아요!' : '숨을 곳을 살펴보고 다시 도전해요!'}</p>
        <dl>
          <div><dt>모은 별</dt><dd>{stars} / {rounds.length}</dd></div>
          <div><dt>연속 성공</dt><dd>{longest}번</dd></div>
          <div><dt>가장 빠른 숨기</dt><dd>{fastest === null ? '–' : `${seconds(fastest)}초`}</dd></div>
        </dl>
        <div className="wit-finale-actions">
          <button type="button" className="wit-secondary" onClick={menu}>다른 모험</button>
          <button type="button" className="wit-primary" onClick={retry}>다시 하기 <span aria-hidden="true">↻</span></button>
        </div>
      </div>
    </div>
  )
}

export default function WhoIsThere() {
  const [mode, setMode] = useState('child')
  const [worldId, setWorldId] = useState('all')
  const [rounds, setRounds] = useState([])
  const [results, setResults] = useState([])
  const [previous, setPrevious] = useState(0)
  const [assetsReady, setAssetsReady] = useState(false)
  const [muted, setMuted] = useState(false)
  const [audio] = useState(createWhoIsThereAudio)
  const [round, dispatch] = useReducer(roundReducer, undefined, startRound)
  const board = rounds[results.length]
  const limit = MODES[mode].time

  useEffect(() => {
    let current = true
    Promise.allSettled(Object.values(art).map((url) => {
      const asset = new Image()
      asset.src = url
      return asset.decode()
    })).then(() => { if (current) setAssetsReady(true) })
    return () => { current = false }
  }, [])

  useEffect(() => () => audio.close(), [audio])

  useEffect(() => {
    if (!board) return
    const { phase, deadline } = round
    const timers = {
      listen: () => gameClock.setTimeout(() => dispatch({ type: 'visitor', now: gameClock.now(), limit, visitors: board.visitors }), board.wait),
      friend: () => gameClock.setTimeout(() => dispatch({ type: 'leave' }), 1150),
      hide: () => gameClock.setTimeout(() => dispatch({ type: 'timeout', now: deadline }), Math.max(1, deadline - gameClock.now())),
    }
    const timer = timers[phase]?.()
    return () => gameClock.clearTimeout(timer)
  }, [board, limit, round])

  useEffect(() => {
    if (muted || !board) return
    if (round.phase === 'friend') audio.play('friend')
    if (round.phase === 'hide') audio.play('villain')
    if (round.result) {
      const effect = board.covers[round.result.slot]?.effect
      audio.play(round.result.kind === 'success' ? 'success' : round.result.kind === 'miss' && effect ? effect : 'miss')
    }
  }, [audio, board, muted, round])

  const choose = useCallback((slot) => {
    if (!board || gameClock.isPaused()) return
    dispatch({ type: 'choose', slot, cover: board.covers[slot], limit, now: gameClock.now() })
  }, [board, limit])

  useEffect(() => {
    if (round.phase !== 'friend' && round.phase !== 'hide') return
    const keyDown = (event) => {
      if (event.repeat || event.altKey || event.metaKey || event.ctrlKey || event.target.closest?.('.session-toolbar, .session-pause')) return
      const slot = ['1', '2', '3'].indexOf(event.key)
      if (slot === -1) return
      event.preventDefault()
      choose(slot)
    }
    window.addEventListener('keydown', keyDown)
    return () => window.removeEventListener('keydown', keyDown)
  }, [choose, round.phase])

  const start = () => {
    if (!muted) void audio.unlock()
    setPrevious(readBest(mode, worldId))
    setRounds(makeRounds(worldId))
    setResults([])
    dispatch({ type: 'reset' })
  }

  const ready = () => {
    if (!muted) {
      void audio.unlock()
      audio.play('ready')
    }
    dispatch({ type: 'ready' })
  }

  const next = () => {
    const nextResults = [...results, round.result]
    if (nextResults.length === rounds.length) {
      const { stars } = summarize(nextResults)
      if (stars > previous) {
        try { localStorage.setItem(bestKey(mode, worldId), String(stars)) } catch { /* A record is optional. */ }
      }
      if (!muted) audio.play('finish')
    }
    setResults(nextResults)
    dispatch({ type: 'reset' })
  }

  const sound = <SoundButton muted={muted} onToggle={() => {
    if (muted) void audio.unlock()
    setMuted(!muted)
  }} />

  if (!rounds.length) {
    return (
      <main className="wit-container">
        <Intro mode={mode} setMode={setMode} worldId={worldId} setWorldId={setWorldId}
          onStart={start} ready={assetsReady} sound={sound} />
      </main>
    )
  }

  if (!board) {
    return (
      <main className="wit-container">
        <Results rounds={rounds} results={results} previous={previous} retry={start} menu={() => setRounds([])} />
      </main>
    )
  }

  return (
    <main className="wit-container">
      <section className="wit-play" aria-label="넌 누구냐 게임" style={{ '--wit-accent': board.world.color }}>
        <header className="wit-play-header">
          <div className="wit-play-world">
            <span aria-hidden="true">{board.world.icon}</span>
            <h1>{board.world.name}</h1>
          </div>
          <div className="wit-play-stats">
            <span className="wit-progress" aria-label={`전체 ${rounds.length}판 중 ${results.length + 1}번째`}>{results.length + 1} / {rounds.length}</span>
            <span className="wit-stars"><span aria-hidden="true">★</span> <b>{summarize(results).stars + (round.result?.kind === 'success' ? 1 : 0)}</b><span className="wit-sr-only">개 별</span></span>
          </div>
          {sound}
        </header>
        <Stage key={results.length} board={board} round={round} onChoose={choose} limit={limit} />
        <RoundFooter board={board} round={round} onReady={ready} onNext={next} last={results.length === rounds.length - 1} />
      </section>
    </main>
  )
}
