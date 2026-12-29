import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { count, useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { localize } from '../lib/locale.js'
import { createRescueAudio } from '../lib/rescueAudio'
import { createRescueStage } from '../lib/rescueStage'
import { SKIES, SPOOLS, parOf } from '../lib/starRescue'
import './StarRescue.css'

/** medals[i]는 그 별자리에서 받은 금단추 수(0~3) */
const parse = (raw) => ({ medals: SKIES.map((_, i) => Math.min(3, count(raw.medals?.[i]))), learned: raw.learned === true })
const smooth = (points, sharp) => {
  if (sharp) return `M${points.map((p) => p.join(' ')).join('L')}Z`
  const mid = (a, b) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`
  return `M${mid(points.at(-1), points[0])}${points.map((p, i) => `Q${p.join(' ')} ${mid(p, points[(i + 1) % points.length])}`).join('')}Z`
}

/** 조각보에 붙인 별자리 한 조각 */
function Patch({ sky, done }) {
  const line = sky.lines.map(([a, b]) => `M${sky.stars[a].join(' ')}L${sky.stars[b].join(' ')}`).join('')
  return (
    <svg viewBox="-24 -46 162 176" className="sr-patch-art" aria-hidden="true">
      {done && (sky.tube ? <path d={line} fill="none" stroke={sky.color} strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" /> : <path d={smooth(sky.figure, sky.sharp)} fill={sky.color} stroke="#f6ecd2" strokeWidth="2.6" strokeDasharray="7 5" />)}
      <path d={line} fill="none" stroke={done ? '#f6ecd2' : '#8fa0d8'} strokeWidth={done ? 4 : 3} strokeDasharray={done ? '9 6' : '2 8'} strokeLinecap="round" />
      {sky.stars.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={done ? 7.5 : 6} fill={done ? '#f2b632' : '#1c2a5c'} stroke={done ? '#fff3c4' : '#8fa0d8'} strokeWidth="2.6" />)}
    </svg>
  )
}

const GoldButton = ({ earned }) => (
  <svg viewBox="0 0 40 40" className={`sr-gold${earned ? '' : ' is-empty'}`} aria-hidden="true"><circle cx="20" cy="20" r="17" /><circle cx="20" cy="20" r="12" /><path d="m16 16 8 8m0-8-8 8" /></svg>
)

function Panel({ label, className = '', children }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return <div className={`sr-overlay is-result ${className}`}><section ref={ref} tabIndex={-1} className="sr-card" role="dialog" aria-label={label}>{children}</section></div>
}

export default function StarRescue() {
  const [phase, setPhase] = useState('menu')
  const [mission, setMission] = useState(0)
  const [hud, setHud] = useState({ sewn: 0, tail: 0, spools: SPOOLS })
  const [tip, setTip] = useState(0)
  const [result, setResult] = useState(null)
  const phaseRef = useRef('menu'), containerRef = useRef(null), pointers = useRef(new Set()), keyHeld = useRef(false), outcome = useRef(null)
  useTouchLock(containerRef)

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-stars-v1', parse, createStage: createRescueStage, createAudio: createRescueAudio,
    onEvent(event) {
      const game = stageRef.current.game()
      play(event.type, event)
      if (['pick', 'sew', 'hurt'].includes(event.type)) setHud({ sewn: game.sewn, tail: game.tail.length, spools: game.spools })
      if (event.type === 'release') setTip((old) => (old === 1 ? 2 : old))
      if (event.type === 'pick') setTip((old) => (old && old < 3 ? 3 : old))
      if (event.type === 'sew') { setTip(0); navigator.vibrate?.(24); if (!saveRef.current.learned) keep({ learned: true }) }
      if (event.type === 'hurt') navigator.vibrate?.(110)
      if (event.type === 'complete') {
        // 그림이 펼쳐지는 동안 나가도 기록은 남도록 바로 저장한다.
        const { medals } = saveRef.current
        outcome.current = event
        keep({ medals: medals.map((had, i) => (i === game.mission ? Math.max(had, event.medals) : had)) })
        phaseRef.current = 'ending'; setPhase('ending')
      }
      if (event.type === 'failed') { phaseRef.current = 'ending'; setPhase('ending') }
      if (event.type === 'ended') {
        if (event.won) setResult(outcome.current)
        phaseRef.current = event.won ? 'won' : 'failed'; setPhase(phaseRef.current)
      }
    },
  })
  const firstOpen = save.medals.findIndex((medal) => !medal), reached = firstOpen < 0 ? SKIES.length - 1 : firstOpen

  const start = (next) => {
    gameClock.clearTimeouts(); unlock()
    pointers.current.clear(); keyHeld.current = false
    stageRef.current.start(next)
    setMission(next); setResult(null); setHud({ sewn: 0, tail: 0, spools: SPOOLS }); setTip(saveRef.current.learned && next > 0 ? 0 : 1)
    phaseRef.current = 'playing'; setPhase('playing')
  }
  const toMenu = () => { stageRef.current.demo(mission); phaseRef.current = 'menu'; setPhase('menu') }

  useEffect(() => {
    const fingers = pointers.current
    const sync = () => stageRef.current?.hold(phaseRef.current === 'playing' && (keyHeld.current || fingers.size > 0))
    const onDown = (event) => {
      if (phaseRef.current !== 'playing' || ![' ', 'Enter', 'ArrowUp'].includes(event.key)) return
      event.preventDefault(); if (!event.repeat) { keyHeld.current = true; sync() }
    }
    const onUp = (event) => { if ([' ', 'Enter', 'ArrowUp'].includes(event.key)) { keyHeld.current = false; sync() } }
    const release = () => { keyHeld.current = false; fingers.clear(); sync() }
    window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', release)
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', release) }
  }, [stageRef])

  const press = (event) => {
    if (event.button !== 0 || phaseRef.current !== 'playing') return
    unlock(); event.currentTarget.setPointerCapture(event.pointerId); pointers.current.add(event.pointerId); stageRef.current.hold(true)
  }
  const letGo = (event) => { if (pointers.current.delete(event.pointerId)) stageRef.current.hold(keyHeld.current || pointers.current.size > 0) }
  const sky = SKIES[mission], playing = phase === 'playing' || phase === 'ending', total = save.medals.reduce((a, b) => a + b, 0)

  return (
    <div ref={containerRef} className="sr-container" data-phase={phase}>
      <div ref={hostRef} className="sr-field" onPointerDown={press} onPointerUp={letGo} onPointerCancel={letGo}><canvas ref={canvasRef} aria-hidden="true" /></div>

      {playing && (
        <div className="sr-hud">
          <p className="sr-goal"><span>{sky.name}</span><strong>{hud.sewn} / {sky.stars.length}</strong></p>
          <div className="sr-spools" role="img" aria-label={localize(`실패 ${hud.spools}개 남음`, `${hud.spools} spools left`)}>{[0, 1, 2].map((i) => <i key={i} className={i < hud.spools ? '' : 'is-gone'} />)}</div>
          <SoundButton className="sr-button sr-sound" muted={save.muted} onToggle={toggleSound} />
          {tip > 0 && phase === 'playing' && (
            <p key={tip} className="sr-tip" role="status">{[
              localize('화면을 꾹 누르면 실이 단추에 걸리고, 손을 떼면 날아가요', 'Hold to hook a button with your thread, let go to fly'),
              localize('잠든 별 쪽을 바라볼 때 손을 떼 보세요', 'Let go when the rocket points at a sleeping star'),
              localize('이제 점선 별자리 곁을 지나가면 별이 꿰매져요', 'Now fly past an empty star shape to sew the star in'),
            ][tip - 1]}</p>
          )}
        </div>
      )}

      {phase === 'menu' && (
        <div className="sr-overlay">
          <section className="sr-card sr-quilt" aria-labelledby="sr-title">
            <h1 id="sr-title"><svg viewBox="0 0 330 74" role="img" aria-label={localize('별빛 구조대', 'Star Rescue')}><path className="is-thread" d="M18 70q40 6 78 0t78 0 78 0 60-1" /><text x="165" y="58">{localize('별빛 구조대', 'Star Rescue')}</text></svg></h1>
            <p>{localize('밤하늘은 커다란 이불이에요. 실밥이 풀려 별들이 떨어졌어요! 바늘 로켓을 타고 별을 주워 별자리에 다시 꿰매 주세요.', 'The night sky is a giant quilt, and the stars have come loose! Fly the needle rocket and sew every star back into its constellation.')}</p>
            <div className="sr-actions">
              <button className="sr-button is-primary" onClick={() => start(reached)}>{localize('출동', 'Launch')}</button>
              <SoundButton className="sr-button sr-sound" muted={save.muted} onToggle={toggleSound} />
            </div>
            <ul>
              {SKIES.map((item, i) => (
                <li key={item.id}>
                  <button disabled={i > reached} onClick={() => start(i)} aria-label={localize(`${item.name}${i > reached ? ', 잠김' : save.medals[i] ? `, 금단추 ${save.medals[i]}개` : ''}`, `${item.name}${i > reached ? ', locked' : save.medals[i] ? `, ${save.medals[i]} gold buttons` : ''}`)}>
                    <Patch sky={item} done={save.medals[i] > 0} />
                    <small className={item.name.length > 7 ? 'is-long' : ''}>{item.name.replace(/자리$/, '')}</small>
                    {save.medals[i] > 0 && <span>{[1, 2, 3].map((n) => <GoldButton key={n} earned={n <= save.medals[i]} />)}</span>}
                  </button>
                </li>
              ))}
            </ul>
            {total > 0 && <p className="sr-note">{localize(`금단추 ${total} / ${SKIES.length * 3}`, `Gold buttons ${total} / ${SKIES.length * 3}`)}</p>}
          </section>
        </div>
      )}
      {phase === 'won' && result && (
        <Panel className="is-won" label={localize(`${sky.name} 완성`, `${sky.name} complete`)}>
          <div className="sr-medals" role="img" aria-label={localize(`금단추 ${result.medals}개`, `${result.medals} gold buttons`)}>{[1, 2, 3].map((n) => <GoldButton key={n} earned={n <= result.medals} />)}</div>
          <h2>{sky.name}</h2>
          <p className="sr-figure">{sky.figureName}</p>
          <p>{sky.fact}</p>
          <ul className="sr-checks">
            <li className="is-done">{localize('별을 모두 꿰맸어요', 'Every star sewn back')}</li>
            <li className={result.clean ? 'is-done' : ''}>{localize('한 번도 다치지 않기', 'Never get hurt')}</li>
            <li className={result.swift ? 'is-done' : ''}>{localize(`${parOf(mission)}초 안에 끝내기 (이번에는 ${result.seconds}초)`, `Finish in ${parOf(mission)}s (this time ${result.seconds}s)`)}</li>
          </ul>
          <div className="sr-actions">
            {mission + 1 < SKIES.length ? <button className="sr-button is-primary" onClick={() => start(mission + 1)}>{localize('다음 별자리', 'Next constellation')}</button> : <button className="sr-button is-primary" onClick={() => start(mission)}>{localize('다시 꿰매기', 'Sew it again')}</button>}
            <button className="sr-button" onClick={toMenu}>{localize('별자리 이불', 'Star quilt')}</button>
          </div>
        </Panel>
      )}
      {phase === 'failed' && (
        <Panel label={localize('실이 다 떨어졌어요', 'Out of thread')}>
          <h2>{localize('실이 다 떨어졌어요', 'Out of thread')}</h2>
          <p>{localize('까만 구멍은 가까이 가면 빨아들이고, 나방은 별을 떨어뜨려요. 단추에 매달려 있으면 구멍에 끌려가지 않아요.', 'Black holes pull you in and moths knock your stars loose. While you hang on a button, holes cannot pull you.')}</p>
          <div className="sr-actions">
            <button className="sr-button is-primary" onClick={() => start(mission)}>{localize('다시 출동', 'Try again')}</button>
            <button className="sr-button" onClick={toMenu}>{localize('별자리 이불', 'Star quilt')}</button>
            <Link className="sr-button" to="/">{localize('그만하기', 'Quit')}</Link>
          </div>
        </Panel>
      )}
    </div>
  )
}
