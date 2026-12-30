import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { count, useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { keyOf } from '../lib/keys'
import { localize } from '../lib/locale.js'
import { PETALS } from '../lib/tetris'
import { createTetrisAudio } from '../lib/tetrisAudio'
import { createTetrisStage } from '../lib/tetrisStage'
import './Tetris.css'

const parse = (raw) => ({ best: count(raw.best), lines: count(raw.lines) })
const SKY_NAMES = [localize('새벽빛', 'Dawn light'), localize('한낮의 빛', 'Daylight'), localize('노을빛', 'Sunset light'), localize('달빛', 'Moonlight')]
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'turn', x: 'turn', z: 'back', ' ': 'drop', c: 'hold' }
const KEY_HELP = [['← →', localize('옮기기', 'Move')], ['↑', localize('돌리기', 'Rotate')], ['↓', localize('내리기', 'Lower')], [localize('스페이스', 'Space'), localize('바로 떨어뜨리기', 'Hard drop')], ['C', localize('보관', 'Hold')]]
const FLICK = 900 // px/s. 이보다 빨리 아래로 쓸면 바로 떨어진다.

const ICONS = {
  left: 'M15 5 8 12l7 7', right: 'm9 5 7 7-7 7', down: 'm5 9 7 7 7-7',
  turn: 'M19 12a7 7 0 1 1-2.2-5.1M19 3.5V8h-4.5', drop: 'M12 3v10m-6-5 6 6 6-6M5 20h14',
}
const Icon = ({ name }) => <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>

/** 지운 줄 수를 장미창 이야기로 바꾼다. */
function tally(lines) {
  const roses = Math.floor(lines / PETALS)
  if (!lines) return localize('한 줄을 빈틈없이 채우면 유리가 깨지면서 사라져요.', 'Fill a row with no gaps and it shatters.')
  if (!roses) return localize(`${lines}줄을 깼어요. ${PETALS - lines}줄만 더 깨면 장미창이 완성돼요.`, `${lines} ${lines === 1 ? 'row' : 'rows'} broken. ${PETALS - lines} more to finish the rose window.`)
  return localize(`${lines}줄을 깨고 장미창 ${roses}개를 완성했어요.`, `${lines} rows broken, ${roses} rose ${roses === 1 ? 'window' : 'windows'} finished.`)
}

function Result({ result, onRestart }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return (
    <section ref={ref} tabIndex={-1} className="tt-result" role="dialog" aria-labelledby="tt-result-title">
      <h2 id="tt-result-title">{localize('창이 가득 찼어요', 'The window is full')}</h2>
      <p className="tt-final"><strong>{result.score.toLocaleString()}</strong>{localize('점', ' points')}</p>
      <p className="tt-tally">{tally(result.lines)}</p>
      <p className="tt-tally is-best">{result.isRecord ? localize('지금까지 가장 높은 점수예요!', 'Your highest score so far!') : localize(`최고 점수 ${result.best.toLocaleString()}점`, `Best ${result.best.toLocaleString()}`)}</p>
      <div className="tt-actions">
        <button className="tt-button is-primary" onClick={onRestart}>{localize('다시 시작', 'Play again')}</button>
        <Link className="tt-button" to="/">{localize('그만하기', 'Quit')}</Link>
      </div>
    </section>
  )
}

export default function Tetris() {
  const [phase, setPhase] = useState('menu')
  const [hud, setHud] = useState({ score: 0, level: 1, lines: 0 })
  const [notice, setNotice] = useState(null)
  const [result, setResult] = useState(null)
  const [flat, setFlat] = useState(false)
  const phaseRef = useRef('menu')
  const noticeId = useRef(0)
  const finger = useRef(null)
  const containerRef = useRef(null)
  useTouchLock(containerRef)

  const say = (text) => {
    const id = ++noticeId.current
    setNotice({ text, id })
    gameClock.setTimeout(() => setNotice((now) => (now?.id === id ? null : now)), 1500)
  }

  const onEvent = (event) => {
    const game = stageRef.current.game()
    if (event.type === 'finished') { phaseRef.current = 'result'; setPhase('result'); return }
    if (!game) return
    play(event.type, event)
    if (['soft', 'drop', 'lock', 'clear'].includes(event.type)) setHud({ score: game.score, level: game.level, lines: game.lines })
    if (event.type === 'clear') {
      play('crack')
      navigator.vibrate?.(event.count === 4 ? [30, 40, 90] : 30)
      if (event.count === 4) say(localize('네 줄 한꺼번에!', 'Four at once!'))
      else if (event.combo > 1) say(localize(`${event.combo}번 연속!`, `${event.combo} in a row!`))
    }
    if (event.type === 'dawn') say(SKY_NAMES[event.sky])
    if (event.type === 'over') {
      // 빛이 차오르는 연출 도중에 나가도 기록은 남도록 바로 저장한다.
      const isRecord = event.score > saveRef.current.best
      keep({ best: Math.max(saveRef.current.best, event.score), lines: Math.max(saveRef.current.lines, event.lines) })
      setResult({ ...event, isRecord, best: saveRef.current.best })
      finger.current = null
      phaseRef.current = 'ending'; setPhase('ending')
    }
  }
  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-tetris-v1', parse, createStage: createTetrisStage, createAudio: createTetrisAudio, onEvent,
  })

  const act = (name, value) => {
    if (phaseRef.current !== 'playing' || gameClock.isPaused()) return
    stageRef.current.act(name, value).forEach(onEvent)
  }
  const press = (key) => {
    unlock()
    if (key === 'left') act('push', -1)
    if (key === 'right') act('push', 1)
    if (key === 'down') act('setSoft', true)
    if (key === 'turn') act('turn', 1)
    if (key === 'back') act('turn', -1)
    if (key === 'drop') act('drop')
    if (key === 'hold') act('hold')
  }
  const letGo = (key) => {
    if (key === 'left') act('stopPush', -1)
    if (key === 'right') act('stopPush', 1)
    if (key === 'down') act('setSoft', false)
  }

  const start = () => {
    gameClock.clearTimeouts()
    unlock()
    finger.current = null
    stageRef.current.start()
    setHud({ score: 0, level: 1, lines: 0 }); setNotice(null); setResult(null)
    phaseRef.current = 'playing'; setPhase('playing')
  }

  // 글씨와 보관 버튼은 캔버스에 그린 창의 자리를 따라간다.
  useEffect(() => {
    stageRef.current.watchLayout((plan) => {
      const style = containerRef.current?.style
      if (!style) return
      for (const [name, box] of [['board', plan.board], ['hold', plan.hold], ['next', plan.next]]) for (const side of ['x', 'y', 'w', 'h']) style.setProperty(`--${name}-${side}`, `${box[side]}px`)
      style.setProperty('--cell', `${plan.cell}px`); style.setProperty('--floor', `${plan.floor}px`)
      setFlat(plan.flat)
    })
  }, [stageRef])

  const keyRef = useRef({})
  useEffect(() => { keyRef.current = { press, letGo } })
  useEffect(() => {
    const onDown = (event) => {
      const key = KEYS[keyOf(event)]
      if (!key || phaseRef.current !== 'playing' || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      if (!event.repeat) keyRef.current.press(key)
    }
    const onUp = (event) => { if (KEYS[keyOf(event)]) keyRef.current.letGo(KEYS[keyOf(event)]) }
    const onBlur = () => { finger.current = null; stageRef.current?.release() }
    window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', onBlur)
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', onBlur) }
  }, [stageRef])

  /** 창 위 손짓: 끌면 옮기고, 톡 치면 돌리고, 빠르게 쓸어내리면 떨어진다. */
  const onPointerDown = (event) => {
    if (finger.current || event.button !== 0 || phaseRef.current !== 'playing') return
    unlock()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    finger.current = { id: event.pointerId, x: event.clientX, y: event.clientY, x0: event.clientX, y0: event.clientY, at: event.timeStamp, moved: false, owed: 0, piece: stageRef.current.game().view().active?.id }
  }
  const onPointerMove = (event) => {
    const one = finger.current
    if (one?.id !== event.pointerId) return
    const cell = Math.max(18, stageRef.current.plan().cell)
    const side = Math.trunc((event.clientX - one.x) / cell), down = Math.trunc((event.clientY - one.y) / cell)
    // 떨어뜨린 손가락이 그대로 다음 조각까지 끌고 내려가지 않게 한다.
    const same = stageRef.current.game().view().active?.id === one.piece
    if (side) { for (let i = 0; i < Math.abs(side); i++) act('shift', Math.sign(side)); one.x += side * cell; one.moved = true }
    if (down > 0 && Math.abs(event.clientY - one.y0) > Math.abs(event.clientX - one.x0)) {
      one.moved = true; one.y += down * cell
      const speed = (event.clientY - one.y0) / Math.max(1, event.timeStamp - one.at) * 1000
      // 빠르게 쓸면 떨어뜨리려는 것일 수 있으니 미뤄 둔다. 떨어뜨리지 않고 멈추면 뗄 때 그만큼 내린다.
      if (speed >= FLICK) one.owed += down
      else if (same) for (let i = 0; i < down; i++) act('lower')
    }
  }
  const onPointerUp = (event) => {
    const one = finger.current
    if (one?.id !== event.pointerId) return
    finger.current = null
    const dx = event.clientX - one.x0, dy = event.clientY - one.y0, took = Math.max(1, event.timeStamp - one.at)
    const same = stageRef.current.game()?.view().active?.id === one.piece
    if (!same) return
    if (dy > 40 && dy > Math.abs(dx) * 1.5 && (dy / took) * 1000 > FLICK) act('drop')
    else if (one.owed) for (let i = 0; i < one.owed; i++) act('lower')
    else if (!one.moved && Math.hypot(dx, dy) < 14) act('turn', 1)
  }

  const control = (key, label, className = '') => (
    <button key={key} className={`tt-touch-btn ${className}`} disabled={phase !== 'playing'} aria-label={label}
      onPointerDown={(event) => { if (event.button !== 0) return; event.currentTarget.setPointerCapture?.(event.pointerId); press(key) }}
      onPointerUp={() => letGo(key)} onPointerCancel={() => letGo(key)} onLostPointerCapture={() => letGo(key)}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => { if (event.detail === 0) { press(key); letGo(key) } }}><Icon name={key} /></button>
  )
  const live = phase === 'playing' || phase === 'ending'

  return (
    <div ref={containerRef} className={`tt-container${flat ? ' is-flat' : ''}`} data-phase={phase}>
      <div ref={hostRef} className="tt-game-area" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={(event) => { if (finger.current?.id === event.pointerId) finger.current = null }}>
        <canvas ref={canvasRef} className="tt-canvas" aria-hidden="true" />
      </div>

      {live && (
        <>
          <button className="tt-hold" disabled={phase !== 'playing'} onClick={() => press('hold')} aria-label={localize('조각 보관', 'Hold piece')} />
          <p className="tt-label is-hold" aria-hidden="true">{localize('보관', 'Hold')}</p>
          <p className="tt-label is-next" aria-hidden="true">{localize('다음', 'Next')}</p>
          <dl className="tt-side">
            <div><dt>{localize('점수', 'Score')}</dt><dd className={`tt-side-value${hud.score > 99999 ? ' is-long' : ''}`}>{hud.score}</dd></div>
            <div><dt>{localize('레벨', 'Level')}</dt><dd className="tt-side-value">{hud.level}</dd></div>
            <div><dt>{localize('라인', 'Lines')}</dt><dd className="tt-side-value">{hud.lines}</dd></div>
          </dl>
          {notice && <p key={notice.id} className="tt-notice" role="status">{notice.text}</p>}
          <div className="tt-touch-controls" role="group" aria-label={localize('블록 조작', 'Controls')}>
            {control('left', localize('왼쪽 이동', 'Move left'))}
            {control('down', localize('아래로 이동', 'Move down'))}
            {control('turn', localize('블록 회전', 'Rotate'), 'is-turn')}
            {control('right', localize('오른쪽 이동', 'Move right'))}
            {control('drop', localize('바로 떨어뜨리기', 'Hard drop'))}
          </div>
          <dl className="tt-keys">{KEY_HELP.map(([key, text]) => <Fragment key={key}><dt>{key}</dt><dd>{text}</dd></Fragment>)}</dl>
        </>
      )}
      <SoundButton className="tt-sound" muted={save.muted} onToggle={toggleSound} />

      {phase === 'menu' && (
        <section className="tt-intro" aria-labelledby="tt-title">
          <h1 id="tt-title">{localize('테트리스', 'Tetris')}</h1>
          <p>{localize('색유리로 한 줄을 채우면 깨지면서 장미창이 한 칸씩 완성돼요.', 'Fill a row and it shatters, adding a petal to the rose window.')}</p>
          <button className="tt-button is-primary" onClick={start}>{localize('게임 시작', 'Start')}</button>
          {save.best > 0 && <p className="tt-best">{localize(`최고 점수 ${save.best.toLocaleString()}점`, `Best ${save.best.toLocaleString()}`)}</p>}
        </section>
      )}
      {phase === 'result' && result && <Result result={result} onRestart={start} />}
    </div>
  )
}
