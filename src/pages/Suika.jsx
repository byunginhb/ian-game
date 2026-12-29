import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FRUITS, PUNCH_POINTS, WATERMELON, createSuika, mergePoints, readSnapshot } from '../lib/suika'
import { createSuikaAudio } from '../lib/suikaAudio'
import { drawFruitIcon } from '../lib/suikaFruits'
import { createSuikaStage } from '../lib/suikaStage'
import { gameClock } from '../lib/gameClock'
import { language, localize } from '../lib/locale.js'
import { useTouchLock } from '../hooks/useTouchLock'
import './Suika.css'

const SAVE_KEY = 'ian-suika-v2'
const OLD_BEST_KEY = 'suika-best'
const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowDown', ' ', 's', 'S', 'ㄴ']

function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY)) ?? {}
    const best = [raw.best, Number(localStorage.getItem(OLD_BEST_KEY))].filter((value) => Number.isInteger(value) && value > 0)
    return { best: Math.max(0, ...best), muted: raw.muted === true, played: raw.played === true, snapshot: readSnapshot(raw.snapshot) }
  } catch { return { best: 0, muted: false, played: false, snapshot: null } }
}

function writeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)) } catch { /* 저장 없이도 놀 수 있다. */ }
}

function FruitIcon({ level, size, face }) {
  const ref = useRef(null)
  useEffect(() => { drawFruitIcon(ref.current, level, { face }) }, [level, size, face])
  return <canvas ref={ref} className="sk-icon" width={size * 2} height={size * 2} style={{ width: size, height: size }} aria-hidden="true" />
}

function SpeakerIcon({ muted }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      {muted ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
    </svg>
  )
}

function Receipt({ result, onRestart }) {
  const ref = useRef(null)
  // 버튼이 아니라 종이에 초점을 둔다. 스페이스를 연타하던 손이 바로 다시 시작을 누르지 않게.
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  const rows = result.made.map((count, level) => ({ level, count })).filter(({ count, level }) => count > 0 && level > 0).reverse().slice(0, 4)
  const rest = result.score - rows.reduce((sum, { level, count }) => sum + count * mergePoints(level), 0)
  return (
    <div className="sk-overlay is-result">
      <section ref={ref} tabIndex={-1} className="sk-receipt" role="dialog" aria-labelledby="sk-receipt-title">
        <h2 id="sk-receipt-title">{localize('과일 영수증', 'Fruit receipt')}</h2>
        <table>
          <caption className="sk-sr">{localize('이번 판에 만든 과일', 'Fruit made this round')}</caption>
          <tbody>
            {rows.map(({ level, count }) => (
              <tr key={level}>
                <th scope="row"><FruitIcon level={level} size={34} face={false} />{FRUITS[level].name}</th>
                <td>{localize(`${count}${FRUITS[level].unit}`, `× ${count}`)}</td>
                <td>{(count * mergePoints(level)).toLocaleString()}</td>
              </tr>
            ))}
            {rest > 0 && <tr><th scope="row" colSpan="2">{localize('작은 과일과 연속 보너스', 'Small fruit and combos')}</th><td>{rest.toLocaleString()}</td></tr>}
          </tbody>
        </table>
        <p className="sk-total"><span>{localize('합계', 'Total')}</span><strong>{result.score.toLocaleString()}</strong></p>
        {result.isRecord
          ? <p className="sk-stamp">{localize('최고 기록!', 'New best!')}</p>
          : <p className="sk-best-line">{localize('최고 기록', 'Best')} {result.best.toLocaleString()}</p>}
        <div className="sk-actions">
          <button className="sk-button is-primary" onClick={onRestart}>{localize('다시 시작', 'Play again')}</button>
          <Link className="sk-button" to="/">{localize('그만하기', 'Quit')}</Link>
        </div>
      </section>
    </div>
  )
}

export default function Suika() {
  const [save, setSave] = useState(loadSave)
  const [phase, setPhase] = useState('menu')
  const [hud, setHud] = useState({ score: 0, next: 0, shakes: 2, hasFruits: false })
  const [layout, setLayout] = useState(null)
  const [banner, setBanner] = useState(null)
  const [result, setResult] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const [showHint, setShowHint] = useState(false)

  const containerRef = useRef(null)
  const hostRef = useRef(null)
  const canvasRef = useRef(null)
  const stageRef = useRef(null)
  const gameRef = useRef(null)
  const audioRef = useRef(null)
  const saveRef = useRef(save)
  const phaseRef = useRef('menu')
  const heldKeys = useRef(new Set())
  const queuedDrop = useRef(false)
  const activePointer = useRef(null)
  const bannerTimer = useRef(null)
  useTouchLock(containerRef)

  const keep = useCallback((patch) => {
    saveRef.current = { ...saveRef.current, ...patch }
    writeSave(saveRef.current)
    setSave(saveRef.current)
  }, [])

  const syncHud = useCallback(() => {
    const game = gameRef.current
    setHud({ score: game.score, next: game.next, shakes: game.shakes, hasFruits: game.fruits.length > 0 })
  }, [])

  const showBanner = useCallback((text) => {
    gameClock.clearTimeout(bannerTimer.current)
    setBanner({ text, id: gameClock.now() })
    bannerTimer.current = gameClock.setTimeout(() => setBanner(null), 2100)
  }, [])

  const handleEvent = useCallback((event) => {
    const audio = audioRef.current, game = gameRef.current
    if (event.type === 'hit') { audio.play('thud', event); return }
    if (event.type === 'warn') { audio.play('warn'); return }
    if (event.type === 'reward') { audio.play('reward'); syncHud(); return }
    if (event.type === 'merge') {
      audio.play('merge', event)
      const { name, english } = FRUITS[event.level]
      setAnnouncement(localize(`${name}! ${game.score}점`, `${name}! ${game.score} points`))
      if (event.level > 4 && game.made[event.level] === 1) showBanner(event.level === WATERMELON ? localize('수박이다!', 'Watermelon!') : localize(`${name} ${english}`, `${name}!`))
      if (event.level === WATERMELON) audio.play('watermelon')
      if (event.level > 5) navigator.vibrate?.(event.level * 5)
      syncHud()
    }
    if (event.type === 'punch') {
      audio.play('punch'); navigator.vibrate?.([40, 40, 90])
      showBanner(localize(`시원한 수박화채! +${PUNCH_POINTS}`, `Watermelon punch! +${PUNCH_POINTS}`))
      syncHud()
    }
    if (event.type === 'over') {
      audio.play('over')
      const { best } = saveRef.current
      const isRecord = game.score > best
      keep({ best: Math.max(best, game.score), snapshot: null })
      phaseRef.current = 'ending'
      setPhase('ending')
      setBanner(null)
      setAnnouncement(localize(`게임 끝, ${game.score}점`, `Game over, ${game.score} points`))
      gameClock.setTimeout(() => {
        setResult({ score: game.score, made: game.made, best: Math.max(best, game.score), isRecord })
        phaseRef.current = 'result'
        setPhase('result')
      }, 1300)
    }
  }, [keep, showBanner, syncHud])

  useEffect(() => {
    const audio = createSuikaAudio()
    audio.setEnabled(!saveRef.current.muted)
    audioRef.current = audio
    const stage = createSuikaStage({ host: hostRef.current, canvas: canvasRef.current, onEvent: handleEvent, onLayout: setLayout })
    stageRef.current = stage
    gameRef.current = createSuika()
    stage.play(gameRef.current, { asDemo: true })
    return () => { stage.dispose(); audio.dispose() }
  }, [handleEvent])

  // 화면을 떠날 때 하던 판을 접어 둔다. 모바일에서 앱을 바꿀 때 믿을 수 있는 신호는 visibilitychange뿐이다.
  useEffect(() => {
    const stash = () => {
      const game = gameRef.current
      if (phaseRef.current !== 'playing' || !(game.fruits.length || game.score)) return
      saveRef.current = { ...saveRef.current, snapshot: game.snapshot() }
      writeSave(saveRef.current)
    }
    const onVisibility = () => { if (document.hidden) stash() }
    window.addEventListener('pagehide', stash)
    window.addEventListener('blur', stash)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stash()
      window.removeEventListener('pagehide', stash)
      window.removeEventListener('blur', stash)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const begin = useCallback((snapshot) => {
    gameClock.clearTimeouts()
    queuedDrop.current = false
    activePointer.current = null
    audioRef.current.unlock()
    gameRef.current = createSuika({ snapshot })
    stageRef.current.play(gameRef.current)
    phaseRef.current = 'playing'
    setPhase('playing')
    setBanner(null)
    setResult(null)
    setShowHint(!saveRef.current.played)
    // 이어받은 판은 다음 저장 때까지 남겨 두고, 버리는 판이 신기록이었다면 기록은 챙긴다.
    const abandoned = snapshot ? 0 : saveRef.current.snapshot?.score ?? 0
    keep({ snapshot, best: Math.max(saveRef.current.best, abandoned) })
    syncHud()
  }, [keep, syncHud])

  const drop = useCallback(function release() {
    const game = gameRef.current
    if (phaseRef.current !== 'playing' || gameClock.isPaused()) return
    if (!game.isReady()) {
      // 조금 일찍 누른 손가락을 무시하지 않고, 까치가 다음 과일을 들고 오자마자 놓는다.
      const wait = game.readyAt - game.time
      if (wait < 0 || wait > 0.3 || queuedDrop.current) return
      queuedDrop.current = true
      gameClock.setTimeout(() => { queuedDrop.current = false; release() }, wait * 1000 + 20)
      return
    }
    game.drop(stageRef.current.aim())
    audioRef.current.play('drop')
    setShowHint(false)
    if (!saveRef.current.played) keep({ played: true })
    syncHud()
  }, [keep, syncHud])

  const shake = useCallback(() => {
    if (phaseRef.current !== 'playing' || !gameRef.current.shake()) return
    audioRef.current.play('shake')
    navigator.vibrate?.([30, 50, 30, 50, 30])
    syncHud()
  }, [syncHud])

  const toggleSound = () => {
    const muted = !save.muted
    audioRef.current.unlock()
    audioRef.current.setEnabled(!muted)
    keep({ muted })
  }

  useEffect(() => {
    const keys = heldKeys.current
    const onDown = (event) => {
      if (phaseRef.current !== 'playing' || !KEYS.includes(event.key) || event.metaKey || event.ctrlKey) return
      event.preventDefault()
      if (event.repeat) return
      audioRef.current.unlock()
      if (event.key === ' ' || event.key === 'ArrowDown') drop()
      else if (event.key.startsWith('Arrow')) keys.add(event.key)
      else shake()
    }
    const onUp = (event) => keys.delete(event.key)
    // 짧게 누르면 조금, 길게 누르면 빠르게 움직인다.
    let heldFor = 0
    const move = gameClock.setInterval(() => {
      const direction = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))
      heldFor = direction ? heldFor + 1 : 0
      if (direction) stageRef.current?.nudge(direction * Math.min(7.5, 2.4 + heldFor * 0.35))
    }, 16)
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      keys.clear()
      gameClock.clearInterval(move)
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [drop, shake])

  const aim = (event) => stageRef.current?.aimAt(event.clientX, event.clientY)
  const playing = phase === 'playing' || phase === 'ending'
  const frame = layout && {
    '--sk-left': `${layout.left}px`, '--sk-top': `${layout.top}px`, '--sk-scale': layout.scale,
  }

  return (
    <div ref={containerRef} className={`sk-container${layout?.wide ? ' is-wide' : ''}${language === 'en' ? ' is-english' : ''}`} style={frame} data-phase={phase}>
      <div ref={hostRef} className="sk-scenery" aria-hidden="true" />
      <div
        className="sk-playfield"
        onPointerDown={(event) => {
          if (event.button !== 0) return
          audioRef.current.unlock() // iOS는 화면을 잠갔다 켜면 소리를 멈춰 둔다.
          activePointer.current = event.pointerId // 손바닥이 닿아 있어도 마지막에 누른 손가락을 따른다.
          event.currentTarget.setPointerCapture(event.pointerId)
          aim(event)
        }}
        onPointerMove={(event) => { if (event.pointerId === activePointer.current || (event.pointerType === 'mouse' && activePointer.current === null)) aim(event) }}
        onPointerCancel={(event) => { if (event.pointerId === activePointer.current) activePointer.current = null }}
        onPointerUp={(event) => {
          if (event.pointerId !== activePointer.current) return
          activePointer.current = null
          aim(event)
          drop()
        }}
      >
        <canvas ref={canvasRef} className="sk-canvas" />
      </div>

      {playing && (
        <>
          <div className="sk-sign sk-sign-score">
            <span>{localize('점수', 'Score')}</span>
            <strong>{hud.score.toLocaleString()}</strong>
            {save.best > 0 && <small>{localize('최고', 'Best')} {Math.max(save.best, hud.score).toLocaleString()}</small>}
          </div>
          <div className="sk-sign sk-sign-next" role="img" aria-label={localize(`다음 과일 ${FRUITS[hud.next].name}`, `Next fruit ${FRUITS[hud.next].name}`)}>
            <span>{localize('다음', 'Next')}</span>
            <FruitIcon level={hud.next} size={64} />
          </div>
          <div className="sk-tools">
            <button className="sk-button sk-shake" onClick={shake} disabled={hud.shakes < 1 || !hud.hasFruits} aria-label={localize(`상자 흔들기, ${hud.shakes}번 남음`, `Shake the crate, ${hud.shakes} left`)}>
              {localize('상자 흔들기', 'Shake crate')}
              <span className="sk-tally" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i < hud.shakes ? 'is-left' : ''} />)}</span>
            </button>
            <button className="sk-button sk-sound" onClick={toggleSound} aria-pressed={!save.muted} aria-label={localize('소리', 'Sound')}><SpeakerIcon muted={save.muted} /></button>
          </div>
          {showHint && <p className="sk-guide-note">{localize('좌우로 움직이고, 손을 떼면 떨어져요', 'Slide to aim, let go to drop')}</p>}
          {banner && <p key={banner.id} className="sk-banner">{banner.text}</p>}
        </>
      )}

      {phase === 'menu' && (
        <div className="sk-overlay">
          <section className="sk-board" aria-labelledby="sk-title">
            <h1 id="sk-title">{localize('수박 게임', 'Watermelon Merge')}</h1>
            <p>{localize('같은 과일끼리 만나면 더 큰 과일이 돼요. 까치가 물어다 주는 과일로 커다란 수박을 만들어 보세요.', 'Two of the same fruit become a bigger one. Use the fruit the magpie brings to grow a giant watermelon.')}</p>
            <div className="sk-actions">
              {save.snapshot && <button className="sk-button is-primary" onClick={() => begin(save.snapshot)}>{localize('이어서 하기', 'Continue')} <small>{localize(`${save.snapshot.score.toLocaleString()}점`, `${save.snapshot.score.toLocaleString()} pts`)}</small></button>}
              <button className={`sk-button${save.snapshot ? '' : ' is-primary'}`} onClick={() => begin(null)}>{save.snapshot ? localize('새로 게임 시작', 'New game') : localize('게임 시작', 'Start game')}</button>
              <button className="sk-button sk-sound" onClick={toggleSound} aria-pressed={!save.muted} aria-label={localize('소리', 'Sound')}><SpeakerIcon muted={save.muted} /></button>
            </div>
            {save.best > 0 && <p className="sk-best-line">{localize('최고 기록', 'Best')} {save.best.toLocaleString()}</p>}
            <p className="sk-keys">{localize('방향키로 움직이고 스페이스로 놓기, S로 흔들기', 'Arrow keys to aim, Space to drop, S to shake')}</p>
          </section>
        </div>
      )}
      {phase === 'result' && result && <Receipt result={result} onRestart={() => begin(null)} />}
      <p className="sk-sr" role="status">{announcement}</p>
    </div>
  )
}
