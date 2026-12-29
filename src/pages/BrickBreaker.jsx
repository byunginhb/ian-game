import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { count, useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { DIGS, LIVES } from '../lib/brickBreaker'
import { createDigAudio } from '../lib/digAudio'
import { createDigStage } from '../lib/digStage'
import { FOSSIL_BOX, drawFossil } from '../lib/fossilArt'
import { localize } from '../lib/locale.js'
import './BrickBreaker.css'

/** found[i]는 그 발굴지의 최고 점수. 0이면 아직 못 찾은 화석이다. */
const parse = (raw) => ({ found: DIGS.map((_, i) => count(raw.found?.[i])), clean: DIGS.map((_, i) => raw.clean?.[i] === true) })

function Fossil({ id, width }) {
  const ref = useRef(null), height = (width * FOSSIL_BOX.h) / FOSSIL_BOX.w
  useEffect(() => { const c = ref.current.getContext('2d'); c.clearRect(0, 0, width * 2, height * 2); drawFossil(c, id, 0, 0, width * 2, height * 2) }, [id, width, height])
  return <canvas ref={ref} className="bb-fossil" width={width * 2} height={height * 2} aria-hidden="true" />
}

function Panel({ label, className = '', children }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return <div className="bb-overlay is-result"><section ref={ref} tabIndex={-1} className={`bb-panel ${className}`} role="dialog" aria-label={label}>{children}</section></div>
}

export default function BrickBreaker() {
  const [phase, setPhase] = useState('menu')
  const [stage, setStage] = useState(0)
  const [hud, setHud] = useState({ score: 0, lives: LIVES, left: 1, ready: true })
  const [result, setResult] = useState(null)
  const phaseRef = useRef('menu'), containerRef = useRef(null), keys = useRef(new Set()), pointer = useRef(null), outcome = useRef(null)
  useTouchLock(containerRef)

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-dig-v1', parse, createStage: createDigStage, createAudio: createDigAudio,
    onEvent(event) {
      const game = stageRef.current.game()
      play(event.type, event)
      if (event.type === 'break' || event.type === 'lost' || event.type === 'item') setHud({ score: game.score, lives: game.lives, left: game.bricks.length / game.total, ready: game.phase === 'ready' })
      if (event.type === 'blast') navigator.vibrate?.(40)
      if (event.type === 'clear') {
        // 화석이 드러나는 동안 나가도 기록은 남도록 바로 저장한다.
        const { found, clean } = saveRef.current, isNew = !found[game.stage]
        outcome.current = { score: game.score, combo: game.bestCombo, isNew, isRecord: !isNew && game.score > found[game.stage], clean: game.retries === 0 }
        keep({ found: found.map((best, i) => (i === game.stage ? Math.max(best, game.score) : best)), clean: clean.map((was, i) => was || (i === game.stage && game.retries === 0)) })
        phaseRef.current = 'ending'; setPhase('ending'); setHud({ score: game.score, lives: game.lives, left: 0, ready: false })
      }
      if (event.type === 'empty') { phaseRef.current = 'empty'; setPhase('empty'); setHud((old) => ({ ...old, lives: 0 })) }
      if (event.type === 'revealed') {
        setResult(outcome.current)
        phaseRef.current = 'result'; setPhase('result')
      }
    },
  })
  const open = DIGS.findIndex((_, i) => !save.found[i]), reached = open < 0 ? DIGS.length - 1 : open

  const start = (next) => {
    gameClock.clearTimeouts(); unlock()
    keys.current.clear(); pointer.current = null
    stageRef.current.start(next)
    setStage(next); setResult(null); setHud({ score: 0, lives: LIVES, left: 1, ready: true })
    phaseRef.current = 'playing'; setPhase('playing')
  }
  const retry = () => {
    const game = stageRef.current.game()
    unlock(); game.retry()
    setHud({ score: game.score, lives: LIVES, left: game.bricks.length / game.total, ready: true })
    phaseRef.current = 'playing'; setPhase('playing')
  }
  const toMenu = () => { stageRef.current.demo(); setResult(null); phaseRef.current = 'menu'; setPhase('menu') }
  const launch = () => { if (phaseRef.current === 'playing' && stageRef.current.game().launch()) { play('launch'); setHud((old) => ({ ...old, ready: false })) } }

  useEffect(() => {
    const held = keys.current
    const steer = () => stageRef.current?.setInput({ direction: Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')), ...(held.size ? { target: null } : {}) })
    const onDown = (event) => {
      if (phaseRef.current !== 'playing') return
      if (event.key.startsWith('Arrow') && event.key !== 'ArrowUp' && event.key !== 'ArrowDown') { event.preventDefault(); held.add(event.key); steer() }
      if ([' ', 'ArrowUp', 'Enter'].includes(event.key) && !event.repeat) { event.preventDefault(); if (stageRef.current.game().launch()) { play('launch'); setHud((old) => ({ ...old, ready: false })) } }
    }
    const onUp = (event) => { if (held.delete(event.key)) steer() }
    const release = () => { held.clear(); pointer.current = null; stageRef.current?.setInput({ direction: 0, target: null }) }
    window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', release)
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', release) }
  }, [play, stageRef])

  const follow = (event) => stageRef.current.setInput({ target: stageRef.current.toField(event.clientX, hostRef.current.getBoundingClientRect()) })
  const dig = DIGS[stage], playing = ['playing', 'ending', 'empty'].includes(phase)

  return (
    <div ref={containerRef} className="bb-container" data-phase={phase}>
      <div
        ref={hostRef} className="bb-game-area"
        onPointerDown={(event) => { if (event.button !== 0 || phaseRef.current !== 'playing' || pointer.current !== null) return; unlock(); pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); follow(event) }}
        onPointerMove={(event) => { if (phaseRef.current === 'playing' && (event.pointerId === pointer.current || (event.pointerType === 'mouse' && pointer.current === null && !keys.current.size))) follow(event) }}
        onPointerUp={(event) => { if (event.pointerId !== pointer.current) return; pointer.current = null; launch() }}
        onPointerCancel={(event) => { if (event.pointerId === pointer.current) pointer.current = null }}
      >
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>

      {playing && (
        <div className="bb-hud">
          <div className="bb-tag">
            <span>{localize(`${stage + 1}번 발굴지`, `Dig site ${stage + 1}`)}</span>
            <strong>{hud.score.toLocaleString()}</strong>
          </div>
          <div className="bb-progress" role="progressbar" aria-label={localize('발굴 진행', 'Dig progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((1 - hud.left) * 100)}><i style={{ transform: `scaleX(${1 - hud.left})` }} /></div>
          <div className="bb-side">
            <div className="bb-balls" role="img" aria-label={localize(`남은 공 ${hud.lives}개`, `${hud.lives} balls left`)}>{[0, 1, 2].map((i) => <i key={i} className={i < hud.lives ? '' : 'is-gone'} />)}</div>
            <SoundButton className="bb-button bb-sound" muted={save.muted} onToggle={toggleSound} />
          </div>
          {phase === 'playing' && hud.ready && <p className="bb-guide">{localize('판자를 움직이고, 손을 떼면 공이 튀어 올라요', 'Move the plank, let go to launch the ball')}</p>}
        </div>
      )}

      {phase === 'menu' && (
        <div className="bb-overlay">
          <section className="bb-panel bb-notebook" aria-labelledby="bb-title">
            <h1 id="bb-title">{localize('벽돌깨기', 'Brick Breaker')}</h1>
            <p>{localize('땅속 두더지 발굴단이 되어 지층을 깨 보세요. 벽 뒤에는 아주 오래된 화석이 잠들어 있어요.', 'Join the mole dig team and break through the rock. An ancient fossil is asleep behind every wall.')}</p>
            <div className="bb-actions">
              <button className="bb-button is-primary" onClick={() => start(reached)}>{localize('게임 시작', 'Start game')}</button>
              <SoundButton className="bb-button bb-sound" muted={save.muted} onToggle={toggleSound} />
            </div>
            <h2>{localize('발굴 수첩', 'Field notebook')} <span>{save.found.filter(Boolean).length} / {DIGS.length}</span></h2>
            <ul>
              {DIGS.map((item, i) => (
                <li key={item.fossil}>
                  <button disabled={i > reached} onClick={() => start(i)} aria-label={save.found[i] ? localize(`${i + 1}번 ${item.name}, 최고 ${save.found[i]}점`, `Site ${i + 1}, ${item.name}, best ${save.found[i]}`) : localize(`${i + 1}번 발굴지${i > reached ? ', 잠김' : ''}`, `Site ${i + 1}${i > reached ? ', locked' : ''}`)}>
                    {save.found[i] ? <Fossil id={item.fossil} width={92} /> : <b aria-hidden="true">{i + 1}</b>}
                    <small>{save.found[i] ? item.name : i > reached ? localize('잠김', 'Locked') : localize('파 볼까?', 'Dig here')}</small>
                    {save.clean[i] && <em aria-hidden="true" title={localize('한 번에 발굴', 'Cleared in one go')} />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {phase === 'result' && result && (
        <Panel label={localize('발굴 완료', 'Fossil found')} className="bb-specimen">
          <div className="bb-plate"><Fossil id={dig.fossil} width={260} /></div>
          <h2>{dig.name}</h2>
          <p>{dig.fact}</p>
          <p className="bb-score-line"><strong>{localize(`${result.score.toLocaleString()}점`, `${result.score.toLocaleString()} pts`)}</strong><span>{result.isNew ? localize('새로 찾은 화석!', 'New fossil!') : result.isRecord ? localize('최고 기록!', 'New best!') : localize(`최고 ${save.found[stage].toLocaleString()}점`, `Best ${save.found[stage].toLocaleString()}`)}{result.clean && localize(' 공 세 개로 한 번에 파냈어요.', ' Cleared in one go.')}</span></p>
          <div className="bb-actions">
            {stage + 1 < DIGS.length ? <button className="bb-button is-primary" onClick={() => start(stage + 1)}>{localize('다음 발굴지', 'Next site')}</button> : <button className="bb-button is-primary" onClick={() => start(stage)}>{localize('다시 파기', 'Dig again')}</button>}
            <button className="bb-button" onClick={toMenu}>{localize('발굴 수첩', 'Notebook')}</button>
          </div>
        </Panel>
      )}
      {phase === 'empty' && (
        <Panel label={localize('공을 다 썼어요', 'Out of balls')} className="bb-empty">
          <h2>{localize('공을 다 썼어요', 'Out of balls')}</h2>
          <p>{localize(`벽이 ${Math.max(1, Math.round(hud.left * 100))}% 남았어요. 파낸 곳은 그대로 있으니 이어서 파 봐요.`, `${Math.max(1, Math.round(hud.left * 100))}% of the wall is left. Keep going from here!`)}</p>
          <div className="bb-actions">
            <button className="bb-button is-primary" onClick={retry}>{localize('이어서 파기', 'Keep digging')}</button>
            <button className="bb-button" onClick={toMenu}>{localize('발굴 수첩', 'Notebook')}</button>
            <Link className="bb-button" to="/">{localize('그만하기', 'Quit')}</Link>
          </div>
        </Panel>
      )}
    </div>
  )
}
