import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { count, readOldBest, useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { crayonFrames } from '../lib/crayon'
import { gameClock } from '../lib/gameClock'
import { language, localize } from '../lib/locale.js'
import { paintShirt } from '../lib/poopArt'
import { createPoopAudio } from '../lib/poopAudio'
import { LIVES } from '../lib/poopDodge'
import { createPoopStage } from '../lib/poopStage'
import './PoopDodge.css'

const parse = (raw) => ({ best: Math.max(count(raw.best), readOldBest('poopDodge_highScore')) })
const ANIMALS = { sparrow: localize('참새', 'sparrow'), pigeon: localize('비둘기', 'pigeon'), goat: localize('염소', 'goat'), cow: localize('젖소', 'cow'), elephant: localize('코끼리', 'elephant') }
const ARRIVALS = {
  pigeon: localize('비둘기가 날아왔다!', 'Here come the pigeons!'), goat: localize('구름 탄 염소다!', 'A goat on a cloud!'),
  cow: localize('낙하산 탄 젖소다!', 'A cow with a parachute!'), elephant: localize('코끼리까지 날아왔다!', 'Even an elephant is flying!'),
}
const WEEKDAYS = localize('일월화수목금토', '')
const today = new Date()
const DATE = language === 'en' ? today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : `${today.getMonth() + 1}월 ${today.getDate()}일 ${WEEKDAYS[today.getDay()]}요일`

const diaryOf = ({ dodged, killer, score }) => localize(
  `오늘은 하늘에서 똥이 내렸다. 똥을 ${dodged}개${dodged > 9 ? '나' : ''} 피했는데 ${ANIMALS[killer]} 똥에 맞고 말았다. ${score >= 150 ? '나는 우리 동네 똥 피하기 왕이다!' : score >= 50 ? '다음에는 더 많이 피할 거다.' : '내일은 우산을 꼭 챙겨야지.'}`,
  `Today it rained poop. I dodged ${dodged} of them, but then the ${ANIMALS[killer]} got me. ${score >= 150 ? 'I am the poop dodging champion of my town!' : score >= 50 ? 'Next time I will dodge even more.' : 'Tomorrow I will bring an umbrella.'}`,
)
const gradeOf = (score) => (score >= 250 ? localize('똥 박사', 'Genius!') : score >= 100 ? localize('참 잘했어요', 'Excellent!') : score >= 30 ? localize('잘했어요', 'Good job!') : localize('힘내요', 'Keep going!'))

function Shirt({ clean }) {
  const ref = useRef(null)
  useEffect(() => { const c = ref.current.getContext('2d'); c.clearRect(0, 0, 84, 72); c.drawImage(crayonFrames(42, 36, 21, 18, 2, (tools) => paintShirt(tools, clean ? '#e8392f' : '#b59a78'), 1)[0], 0, 0) }, [clean])
  return <canvas ref={ref} width="84" height="72" className={clean ? '' : 'is-dirty'} />
}

/** 한글은 원고지 칸에 한 글자씩, 영어는 줄 공책에 쓴다. */
function Writing({ text, cells }) {
  if (language === 'en') return <p className="pd-ruled">{text}</p>
  const filled = [...text, ...Array.from({ length: (cells - (text.length % cells)) % cells }, () => '')]
  return (
    <div className="pd-grid" style={{ '--pd-cells': cells }} role="img" aria-label={text}>
      {filled.map((letter, i) => <span key={i} style={{ animationDelay: `${0.25 + i * 0.035}s` }}>{letter}</span>)}
    </div>
  )
}

function Diary({ result, onRestart }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return (
    <div className="pd-overlay is-result">
      <section ref={ref} tabIndex={-1} className="pd-diary" role="dialog" aria-labelledby="pd-diary-title">
        <header><h2 id="pd-diary-title">{localize('그림일기', 'My diary')}</h2><span>{DATE}</span></header>
        {result.picture && <img src={result.picture} alt={localize('마지막 순간을 그린 그림', 'A drawing of the last moment')} draggable="false" />}
        <div className="pd-words">
          <Writing text={diaryOf(result)} cells={13} />
          <strong className="pd-grade">{gradeOf(result.score)}</strong>
        </div>
        <p className="pd-points"><b>{localize(`${result.score}점`, `${result.score} points`)}</b>{result.isRecord ? <em>{localize('최고 기록!', 'New best!')}</em> : <span>{localize(`최고 ${result.best}점`, `Best ${result.best}`)}</span>}</p>
        <div className="pd-actions">
          <button className="pd-button is-primary" onClick={onRestart}>{localize('다시 하기', 'Play again')}</button>
          <Link className="pd-button" to="/">{localize('그만하기', 'Quit')}</Link>
        </div>
      </section>
    </div>
  )
}

export default function PoopDodge() {
  const [phase, setPhase] = useState('menu')
  const [hud, setHud] = useState({ score: 0, dodged: 0, lives: LIVES })
  const [line, setLine] = useState('')
  const [result, setResult] = useState(null)
  const phaseRef = useRef('menu'), containerRef = useRef(null), keys = useRef(new Set()), pointer = useRef(null), lineTimer = useRef(null), record = useRef(false)
  useTouchLock(containerRef)

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-poop-v2', parse, createStage: createPoopStage, createAudio: createPoopAudio,
    onEvent(event) {
      const game = stageRef.current.game()
      if (event.type === 'ended') {
        let picture = null
        try { picture = canvasRef.current.toDataURL('image/jpeg', 0.86) } catch { /* 그림 없이 글만 보여 준다. */ }
        setResult({ picture, dodged: game.dodged, killer: game.killer, score: game.score, isRecord: record.current, best: saveRef.current.best })
        phaseRef.current = 'result'; setPhase('result')
        return
      }
      play(event.type, event)
      if (event.type === 'hit') { navigator.vibrate?.(event.over ? 200 : 70); if (event.over) { record.current = game.score > saveRef.current.best; keep({ best: Math.max(saveRef.current.best, game.score) }); play('over'); phaseRef.current = 'ending'; setPhase('ending') } }
      if (event.type === 'arrive') { gameClock.clearTimeout(lineTimer.current); setLine(ARRIVALS[event.kind]); lineTimer.current = gameClock.setTimeout(() => setLine(''), 2600) }
      if (event.type !== 'drop' && event.type !== 'warn') setHud({ score: game.score, dodged: game.dodged, lives: game.lives })
    },
  })

  const start = () => {
    gameClock.clearTimeouts(); unlock()
    keys.current.clear(); pointer.current = null
    stageRef.current.start()
    setHud({ score: 0, dodged: 0, lives: LIVES }); setLine(''); setResult(null)
    phaseRef.current = 'playing'; setPhase('playing')
  }

  useEffect(() => {
    const held = keys.current
    const steer = () => stageRef.current?.setInput({ direction: Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')) })
    const onDown = (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault(); held.add(event.key); steer()
    }
    const onUp = (event) => { if (held.delete(event.key)) steer() }
    const release = () => { held.clear(); pointer.current = null; stageRef.current?.setInput({ direction: 0, target: null }) }
    window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', release)
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', release) }
  }, [stageRef])

  const follow = (event) => stageRef.current.setInput({ target: stageRef.current.toField(event.clientX, hostRef.current.getBoundingClientRect()) })
  const letGo = (event) => { if (event.pointerId === pointer.current) { pointer.current = null; stageRef.current.setInput({ target: null }) } }
  const playing = phase === 'playing' || phase === 'ending'

  return (
    <div ref={containerRef} className={`pd-container${language === 'en' ? ' is-english' : ''}`} data-phase={phase}>
      <header className="pd-header">
        <p className="pd-date">{DATE}</p>
        <p className="pd-weather">{localize('날씨: 똥', 'Weather: poop')}</p>
        {playing && <>
          <p className="pd-score"><strong>{hud.score}</strong>{localize('점', ' pts')}</p>
          <div className="pd-shirts" role="img" aria-label={localize(`깨끗한 옷 ${hud.lives}벌`, `${hud.lives} clean shirts`)}>{[0, 1, 2].map((i) => <Shirt key={i} clean={i < hud.lives} />)}</div>
        </>}
        <SoundButton className="pd-button pd-sound" muted={save.muted} onToggle={toggleSound} />
      </header>
      <div
        ref={hostRef} className="pd-picture poop-game-area"
        onPointerDown={(event) => { if (event.button !== 0 || phaseRef.current !== 'playing' || pointer.current !== null) return; unlock(); pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); follow(event) }}
        onPointerMove={(event) => { if (event.pointerId === pointer.current) follow(event) }}
        onPointerUp={letGo} onPointerCancel={letGo}
      >
        <canvas ref={canvasRef} aria-hidden="true" />
        {playing && line && <p className="pd-line" role="status">{line}</p>}
        {phase === 'playing' && hud.dodged === 0 && hud.lives === LIVES && !line && <p className="pd-line is-hint">{localize('화면을 끌거나 방향키로 피해요', 'Drag or use the arrow keys')}</p>}
      </div>
      <div className="pd-below" aria-hidden="true"><Writing text={playing ? localize(`오늘은 똥을 ${hud.dodged}개 피했다.`, `Today I dodged ${hud.dodged}.`) : localize('오늘은 하늘에서 똥이 내렸다.', 'Today it rained poop.')} cells={11} /></div>

      {phase === 'menu' && (
        <div className="pd-overlay">
          <section className="pd-cover" aria-labelledby="pd-title">
            <h1 id="pd-title">{localize('똥 피하기', 'Poop Dodge')}</h1>
            <p>{localize('전깃줄 위 참새, 구름 탄 염소, 낙하산 멘 젖소까지! 동물들이 몸을 부르르 떨면 똥이 떨어져요. 얼른 피하세요.', 'Sparrows on the wire, a goat on a cloud, even a cow with a parachute! When an animal shivers, poop is coming. Run!')}</p>
            <button className="pd-button is-primary" onClick={start}>{localize('생존 시작', 'Start dodging')}</button>
            <p className="pd-note">{save.best > 0 ? localize(`최고 기록 ${save.best}점`, `Best: ${save.best} points`) : localize('옷 세 벌이 다 더러워지면 끝나요', 'Three dirty shirts and it’s over')}</p>
          </section>
        </div>
      )}
      {phase === 'result' && result && <Diary result={result} onRestart={start} />}
    </div>
  )
}
