import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { count, useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { createHuntAudio } from '../lib/huntAudio'
import { createHuntStage } from '../lib/huntStage'
import { localize } from '../lib/locale.js'
import { LIVES, STAGES } from '../lib/missileShoot'
import './MissileShoot.css'

const parse = (raw) => ({ best: count(raw.best), reached: Math.min(STAGES.length - 1, count(raw.reached)), won: raw.won === true })
/** 중간 탄부터 시작해도 화력이 모자라지 않게 챙겨 준다. */
const kitFor = (stage) => ({ lives: LIVES, power: Math.min(4, 1 + Math.floor(stage / 2)), spread: Math.min(3, 1 + Math.floor((stage + 1) / 3)), bombs: 1 })

function Panel({ label, children }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return <div className="ms-overlay is-result"><section ref={ref} tabIndex={-1} className="ms-scroll" role="dialog" aria-label={label}>{children}</section></div>
}

export default function MissileShoot() {
  const [phase, setPhase] = useState('menu')
  const [stage, setStage] = useState(0)
  const [hud, setHud] = useState({ score: 0, lives: LIVES, bombs: 1, left: 1 })
  const [banner, setBanner] = useState(null)
  const [record, setRecord] = useState(false)
  const phaseRef = useRef('menu'), containerRef = useRef(null), keys = useRef(new Set()), pointer = useRef(null), total = useRef(0)
  useTouchLock(containerRef)

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-singijeon-v1', parse, createStage: createHuntStage, createAudio: createHuntAudio,
    onEvent(event) {
      const game = stageRef.current.game()
      play(event.type, event)
      if (['points', 'item', 'hurt', 'boom'].includes(event.type)) setHud({ score: total.current + game.score, lives: game.lives, bombs: game.bombs, left: game.left() / game.total })
      if (event.type === 'hurt') navigator.vibrate?.(90)
      if (event.type === 'boom') navigator.vibrate?.([60, 40, 120])
      if (event.type === 'clear' || event.type === 'lost') {
        // 불꽃놀이 도중에 나가도 기록은 남도록 바로 저장한다.
        const { best, reached, won } = saveRef.current, last = game.stage === STAGES.length - 1, score = total.current + game.score, cleared = event.type === 'clear'
        setRecord(score > best)
        keep({ best: Math.max(best, score), reached: cleared && !last ? Math.max(reached, game.stage + 1) : reached, won: won || (cleared && last) })
        phaseRef.current = 'ending'; setPhase('ending')
      }
      if (event.type === 'ended') {
        total.current += game.score
        phaseRef.current = event.won ? 'clear' : 'lost'; setPhase(phaseRef.current)
      }
    },
  })

  const start = (next, carry = null) => {
    gameClock.clearTimeouts(); unlock()
    keys.current.clear(); pointer.current = null
    if (!carry) total.current = 0
    const kit = carry ?? kitFor(next)
    stageRef.current.start(next, kit)
    setStage(next); setHud({ score: total.current, lives: kit.lives, bombs: kit.bombs, left: 1 })
    setBanner(next); gameClock.setTimeout(() => setBanner(null), 2200)
    phaseRef.current = 'playing'; setPhase('playing')
  }
  const nextStage = () => {
    const { lives, power, spread, bombs } = stageRef.current.game()
    start(stage + 1, { lives: Math.min(LIVES, lives + 1), power, spread, bombs: Math.min(5, bombs + 1) })
  }
  const toMenu = () => { stageRef.current.demo(); phaseRef.current = 'menu'; setPhase('menu') }

  useEffect(() => {
    const held = keys.current
    const steer = () => stageRef.current?.setInput({ direction: Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')), ...(held.size ? { target: null } : {}) })
    const onDown = (event) => {
      if (phaseRef.current !== 'playing') return
      if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); held.add(event.key); steer() }
      if ([' ', 'z', 'Z', 'ㅋ'].includes(event.key) && !event.repeat) { event.preventDefault(); if (stageRef.current.game().bomb()) { play('bomb'); setHud((old) => ({ ...old, bombs: old.bombs - 1 })) } }
    }
    const onUp = (event) => { if (held.delete(event.key)) steer() }
    const release = () => { held.clear(); pointer.current = null; stageRef.current?.setInput({ direction: 0, target: null }) }
    window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', release)
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', release) }
  }, [play, stageRef])

  const launchBomb = () => { if (stageRef.current.game().bomb()) { play('bomb'); setHud((old) => ({ ...old, bombs: old.bombs - 1 })) } }
  const follow = (event) => stageRef.current.setInput({ target: stageRef.current.toField(event.clientX, hostRef.current.getBoundingClientRect()) })
  const playing = phase === 'playing' || phase === 'ending', last = stage === STAGES.length - 1

  return (
    <div ref={containerRef} className="ms-container" data-phase={phase}>
      <div
        ref={hostRef} className="ms-field"
        onPointerDown={(event) => { if (event.button !== 0 || phaseRef.current !== 'playing' || pointer.current !== null) return; unlock(); pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); follow(event) }}
        onPointerMove={(event) => { if (phaseRef.current === 'playing' && (event.pointerId === pointer.current || (event.pointerType === 'mouse' && pointer.current === null && !keys.current.size))) follow(event) }}
        onPointerUp={(event) => { if (event.pointerId === pointer.current) { pointer.current = null; if (event.pointerType !== 'mouse') stageRef.current.setInput({ target: null }) } }}
        onPointerCancel={(event) => { if (event.pointerId === pointer.current) { pointer.current = null; stageRef.current.setInput({ target: null }) } }}
      >
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>

      {playing && (
        <div className="ms-hud">
          <p className="ms-score"><strong>{hud.score.toLocaleString()}</strong></p>
          <div className="ms-name"><span>{localize(`${stage + 1}탄 ${STAGES[stage].name}`, `${stage + 1}. ${STAGES[stage].name}`)}</span><i role="progressbar" aria-label={localize('이무기 몸 길이', 'Imugi length')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.left * 100)}><b style={{ transform: `scaleX(${hud.left})` }} /></i></div>
          <div className="ms-lives" role="img" aria-label={localize(`목숨 ${hud.lives}개`, `${hud.lives} lives`)}>{[0, 1, 2].map((i) => <i key={i} className={i < hud.lives ? '' : 'is-gone'} />)}</div>
          <SoundButton className="ms-button ms-sound" muted={save.muted} onToggle={toggleSound} />
          <button className="ms-button ms-bomb" onClick={launchBomb} disabled={hud.bombs < 1} aria-label={localize(`대신기전 쏘기, ${hud.bombs}발 남음`, `Fire the big rocket, ${hud.bombs} left`)}>{localize('대신기전', 'Big rocket')}<b>{hud.bombs}</b></button>
          {banner !== null && <p key={banner} className="ms-banner" role="status"><small>{localize(`${banner + 1}탄`, `Stage ${banner + 1}`)}</small>{STAGES[banner].name}</p>}
        </div>
      )}

      {phase === 'menu' && (
        <div className="ms-overlay">
          <section className="ms-scroll" aria-labelledby="ms-title">
            <h1 id="ms-title">{localize('미사일 슈팅', 'Missile Strike')}</h1>
            <p>{localize('신기전은 조선의 로켓 화살이에요. 구불구불 내려오는 이무기의 몸마디를 맞혀 불꽃놀이로 만들어 주세요!', 'Singijeon were rocket arrows from old Korea. Blast every piece of the giant serpent Imugi into fireworks!')}</p>
            <div className="ms-actions">
              <button className="ms-button is-primary" onClick={() => start(save.reached)}>{localize('시작하기', 'Start')}</button>
              <SoundButton className="ms-button ms-sound" muted={save.muted} onToggle={toggleSound} />
            </div>
            <div className="ms-stages" role="group" aria-label={localize('탄 고르기', 'Choose a stage')}>
              {STAGES.map((item, i) => <button key={item.name} disabled={i > save.reached} onClick={() => start(i)} aria-label={localize(`${i + 1}탄 ${item.name}${i > save.reached ? ', 잠김' : ''}`, `Stage ${i + 1}, ${item.name}${i > save.reached ? ', locked' : ''}`)} style={{ '--ms-look': item.look[0] }}>{i + 1}</button>)}
            </div>
            <p className="ms-note">{save.best > 0 ? localize(`최고 기록 ${save.best.toLocaleString()}점`, `Best: ${save.best.toLocaleString()} points`) : localize('끌어서 움직이면 화살은 저절로 나가요', 'Drag to move, the arrows fire themselves')}{save.won && localize(' · 모든 이무기를 물리쳤어요', ' · Every Imugi defeated')}</p>
          </section>
        </div>
      )}
      {phase === 'clear' && (
        <Panel label={last ? localize('모두 물리쳤어요', 'You beat them all') : localize('이무기를 물리쳤어요', 'Imugi defeated')}>
          <h2>{last ? localize('이무기가 용이 되었어요', 'The Imugi became a dragon') : localize(`${STAGES[stage].name}를 물리쳤어요`, `${STAGES[stage].name} defeated`)}</h2>
          {last && <p>{localize('천 년을 기다린 이무기가 여의주를 물고 하늘로 올라갔어요. 고맙다는 뜻으로 비를 내려 준대요.', 'After a thousand years it found its magic pearl and rose into the sky. It promises to send rain to say thank you.')}</p>}
          <p className="ms-total"><strong>{hud.score.toLocaleString()}</strong>{localize('점', ' points')}{record && <em>{localize('최고 기록!', 'New best!')}</em>}</p>
          <div className="ms-actions">
            {last ? <button className="ms-button is-primary" onClick={() => start(0)}>{localize('처음부터 다시', 'Play again')}</button> : <button className="ms-button is-primary" onClick={nextStage}>{localize(`${stage + 2}탄으로`, `Stage ${stage + 2}`)}</button>}
            <button className="ms-button" onClick={toMenu}>{localize('그만하기', 'Stop here')}</button>
          </div>
        </Panel>
      )}
      {phase === 'lost' && (
        <Panel label={localize('화차가 부서졌어요', 'The cart broke down')}>
          <h2>{localize('화차가 부서졌어요', 'The cart broke down')}</h2>
          <p>{localize('빨간 불덩이는 화살로 맞혀서 없앨 수 있어요. 구슬이 든 마디를 먼저 노려 보세요.', 'You can shoot the red fireballs out of the sky. Aim for the pearl pieces first.')}</p>
          <p className="ms-total"><strong>{hud.score.toLocaleString()}</strong>{localize('점', ' points')}{record && <em>{localize('최고 기록!', 'New best!')}</em>}</p>
          <div className="ms-actions">
            <button className="ms-button is-primary" onClick={() => start(stage)}>{localize(`${stage + 1}탄 다시 하기`, `Retry stage ${stage + 1}`)}</button>
            <Link className="ms-button" to="/">{localize('그만하기', 'Quit')}</Link>
          </div>
        </Panel>
      )}
    </div>
  )
}
