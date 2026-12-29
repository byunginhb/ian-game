import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { count, readOldBest, useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { localize } from '../lib/locale.js'
import { createStackAudio } from '../lib/stackAudio'
import { createStackStage } from '../lib/stackStage'
import { SHOPS } from '../lib/stackTower'
import './StackTower.css'

const parse = (raw) => ({ best: Math.max(count(raw.best), readOldBest('stack-best')) })
/** 이 높이에 닿으면 하늘이 달라진다. */
const SIGHTS = {
  10: localize('10층! 구름에 닿았어요', 'Floor 10! You reached the clouds'),
  20: localize('20층! 비행기가 지나가요', 'Floor 20! A plane flies by'),
  30: localize('30층! 노을이 져요', 'Floor 30! The sun is setting'),
  45: localize('45층! 별이 보여요', 'Floor 45! Stars are out'),
  60: localize('60층! 우주예요', 'Floor 60! You are in space'),
}

function Directory({ result, onRestart }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  const rows = result.floors.map((shop, i) => ({ floor: i + 1, shop: SHOPS[shop] })).reverse().slice(0, 6)
  return (
    <div className="st-overlay is-result">
      <section ref={ref} tabIndex={-1} className="st-gameover" role="dialog" aria-labelledby="st-directory">
        <h2 id="st-directory">{localize('층별 안내', 'Directory')}</h2>
        <p className="st-total"><strong>{result.height}</strong>{localize('층', result.height === 1 ? ' floor' : ' floors')}{result.isRecord && <em>{localize('최고 기록!', 'New best!')}</em>}</p>
        {rows.length > 0 && (
          <ol>
            {rows.map(({ floor, shop }) => <li key={floor}><b style={{ background: shop.sign, color: shop.ink }}>{floor}F</b>{shop.name}</li>)}
            {result.floors.length > 6 && <li className="is-more"><b>⋮</b>{localize(`아래로 ${result.floors.length - 6}층 더`, `${result.floors.length - 6} more floors below`)}</li>}
          </ol>
        )}
        <p className="st-stats">{localize(`딱 맞춘 층 ${result.perfects}개, 최고 ${result.bestStreak}연속`, `${result.perfects} perfect floors, best streak ${result.bestStreak}`)}{!result.isRecord && localize(` · 최고 기록 ${result.best}층`, ` · Best ${result.best}`)}</p>
        <div className="st-actions">
          <button className="st-button is-primary" onClick={onRestart}>{localize('다시 짓기', 'Build again')}</button>
          <Link className="st-button" to="/">{localize('그만하기', 'Quit')}</Link>
        </div>
      </section>
    </div>
  )
}

export default function StackTower() {
  const [phase, setPhase] = useState('menu')
  const [hud, setHud] = useState({ height: 0, streak: 0 })
  const [notice, setNotice] = useState(null)
  const [result, setResult] = useState(null)
  const phaseRef = useRef('menu')
  const record = useRef(false)
  const containerRef = useRef(null)
  useTouchLock(containerRef)

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-stack-v2', parse, createStage: createStackStage, createAudio: createStackAudio,
    onEvent(event) {
      if (event.type === 'land') {
        play('land', event)
        if (event.perfect && event.streak % 3 === 0) play('grow')
        if (SIGHTS[event.height]) {
          play('milestone')
          setNotice({ text: SIGHTS[event.height], id: event.height })
          gameClock.setTimeout(() => setNotice(null), 2400)
        }
      }
      if (event.type === 'ended') {
        setResult({ ...event, isRecord: record.current, best: saveRef.current.best })
        phaseRef.current = 'result'; setPhase('result')
      }
    },
  })

  const start = useCallback(() => {
    gameClock.clearTimeouts()
    unlock()
    stageRef.current.start()
    setHud({ height: 0, streak: 0 }); setNotice(null); setResult(null)
    phaseRef.current = 'playing'; setPhase('playing')
  }, [stageRef, unlock])

  const place = useCallback(() => {
    if (phaseRef.current !== 'playing' || gameClock.isPaused()) return
    unlock()
    const placed = stageRef.current.drop()
    if (!placed) return
    const game = stageRef.current.game()
    setHud({ height: game.height, streak: game.streak })
    play(placed.type === 'miss' ? 'miss' : 'release')
    if (placed.type === 'miss') {
      // 무너지는 연출 도중에 나가도 기록은 남도록 바로 저장한다.
      record.current = game.height > saveRef.current.best
      keep({ best: Math.max(saveRef.current.best, game.height) })
      phaseRef.current = 'ending'; setPhase('ending'); navigator.vibrate?.(120)
    } else if (placed.type === 'perfect') navigator.vibrate?.(18)
  }, [keep, play, saveRef, stageRef, unlock])

  useEffect(() => {
    const onKey = (event) => {
      if (phaseRef.current !== 'playing' || event.repeat || ![' ', 'ArrowDown', 'Enter'].includes(event.key)) return
      event.preventDefault()
      place()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [place])

  return (
    <div ref={containerRef} className="st-container" data-phase={phase}>
      <div ref={hostRef} className="st-game-area" onPointerDown={(event) => { if (event.isPrimary && event.button === 0) place() }}>
        <canvas ref={canvasRef} className="st-canvas" aria-hidden="true" />
      </div>

      {(phase === 'playing' || phase === 'ending') && (
        <>
          <div className="st-hud">
            <p><strong className="st-hud-score">{hud.height}</strong>{localize('층', 'F')}</p>
            {save.best > 0 && <small>{localize('최고', 'Best')} {Math.max(save.best, hud.height)}</small>}
          </div>
          <SoundButton className="st-button st-sound" muted={save.muted} onToggle={toggleSound} />
          <div className="st-streak" role="img" aria-label={localize(`딱 맞추기 ${hud.streak % 3}번, 3번이면 넓어져요`, `${hud.streak % 3} of 3 perfect drops`)}>
            {[0, 1, 2].map((i) => <i key={i} className={i < hud.streak % 3 ? 'is-lit' : ''} />)}
            <span>{localize('세 번 딱 맞추면 넓어져요', '3 perfects in a row: wider')}</span>
          </div>
          {phase === 'playing' && hud.height === 0 && <p className="st-guide">{localize('건물 바로 위에 왔을 때 톡 눌러 내려놓아요', 'Tap when the floor is right above the building')}</p>}
          {notice && <p key={notice.id} className="st-notice" role="status">{notice.text}</p>}
        </>
      )}

      {phase === 'menu' && (
        <div className="st-overlay">
          <section className="st-board" aria-labelledby="st-title">
            <h1 id="st-title">{localize('스택 타워', 'Stack Tower')}</h1>
            <p>{localize('분식집 위에 태권도장, 그 위에 수영장! 크레인으로 가게를 쌓아 우주까지 올라가요. 어긋난 만큼 잘려 나가니 조심하세요.', 'A pool on top of a taekwondo gym on top of a snack bar! Stack shops with the crane all the way to space. Whatever hangs over gets cut off.')}</p>
            <div className="st-actions">
              <button className="st-button is-primary" onClick={start}>{localize('게임 시작', 'Start game')}</button>
              <SoundButton className="st-button st-sound-menu" muted={save.muted} onToggle={toggleSound} />
            </div>
            <p className="st-note">{save.best > 0 ? localize(`최고 기록 ${save.best}층`, `Best: ${save.best} floors`) : localize('화면을 누르거나 스페이스로 내려놓기', 'Tap the screen or press Space to drop')}</p>
          </section>
        </div>
      )}
      {phase === 'result' && result && <Directory result={result} onRestart={start} />}
    </div>
  )
}
