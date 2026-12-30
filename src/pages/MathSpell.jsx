import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { localize } from '../lib/locale.js'
import { CREATURES, DEPTHS, NUMBER_WORDS, ZONES, creatureOf, mergeSave, next, nextLevel, starsFor, zoneOf } from '../lib/deepSea'
import { createSeaAudio } from '../lib/deepSeaAudio'
import { paintSub } from '../lib/deepSeaHull'
import { LIFE_H, LIFE_W, bakeLife } from '../lib/deepSeaLife'
import { createSeaStage, equation } from '../lib/deepSeaStage'
import './MathSpell.css'

function oldSave(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
const parse = (raw) => mergeSave(raw, oldSave('ms2-cleared'), oldSave('ms2-stars'))
const metres = (level) => DEPTHS[level].toLocaleString('en-US')

function Stars({ value }) {
  return (
    <span className="ms2-stars" role="img" aria-label={localize(`별 ${value}개`, `${value} of 3 stars`)}>
      {[1, 2, 3].map((i) => <svg key={i} viewBox="0 0 24 24" className={i <= value ? 'is-on' : ''} aria-hidden="true"><path d="M12 2.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.4l-6.1 3.4 1.4-6.8L2.2 9.3l6.9-.8z" /></svg>)}
    </span>
  )
}

function Picture({ paint, width, height, className }) {
  const ref = useRef(null)
  useEffect(() => { paint(ref.current) }, [paint])
  return <canvas ref={ref} width={width} height={height} className={className} aria-hidden="true" />
}

function Creature({ creature, seen }) {
  const paint = useCallback((canvas) => { const { canvas: art } = bakeLife(creature.id, LIFE_W); canvas.getContext('2d').drawImage(art, 0, 0) }, [creature.id])
  return (
    <li className={seen ? 'is-seen' : ''}>
      <Picture paint={paint} width={LIFE_W} height={LIFE_H} />
      <div><b>{seen ? creature.name : localize('아직 만나지 못했어요', 'Not met yet')}</b><p>{seen ? creature.fact : localize(`수심 ${metres(creature.levels[0])}m에서 기다려 보세요.`, `Look out around ${metres(creature.levels[0])} m.`)}</p></div>
    </li>
  )
}

/** 메뉴는 바다를 위에서 아래까지 자른 그림이다. 내려 읽을수록 깊어진다. */
function OceanMap({ save, upNext, onStart, onLevel, onSound }) {
  return (
    <div className="ms2-menu">
      <header className="ms2-surface">
        <div className="ms2-intro">
          <h1 className="ms2-menu-title">{localize('매쓰 스펠', 'Math Spell')}</h1>
          <p>{localize('잠수정을 타고 바다 밑으로 내려가요. 문제를 풀고, 답을 영어로 품은 해파리를 찾아 채집하세요.', 'Take a submarine to the bottom of the sea. Solve the problem, then catch the jellyfish carrying the answer as a word.')}</p>
          <div className="ms2-actions">
            <button className="ms2-button is-primary" onClick={onStart}>{localize('게임 시작', 'Start')}</button>
            <SoundButton className="ms2-button ms2-round" muted={save.muted} onToggle={onSound} />
          </div>
          <p className="ms2-next">{localize(`다음 잠수는 수심 ${metres(upNext)}m`, `Next dive: ${metres(upNext)} m`)}</p>
        </div>
        <Picture paint={paintSub} width={600} height={380} className="ms2-sub" />
      </header>
      {ZONES.map((zone, z) => (
        <section key={zone.id} className="ms2-zone" aria-labelledby={`ms2-${zone.id}`}>
          <h2 id={`ms2-${zone.id}`}>{zone.name}</h2>
          <p>{zone.skill}</p>
          <div className="ms2-level-grid">
            {[0, 1, 2, 3, 4].map((i) => {
              const level = z * 5 + i, stars = save.stars[level]
              return (
                <button key={level} className={`ms2-level-btn${stars ? ' is-done' : ''}${level === upNext ? ' is-next' : ''}`} onClick={() => onLevel(level)} aria-label={localize(`수심 ${metres(level)}m, 별 ${stars}개`, `${metres(level)} metres, ${stars} stars`)}>
                  <span>{metres(level)}</span><i aria-hidden="true">{[0, 1, 2].map((s) => <b key={s} className={s < stars ? 'is-on' : ''} />)}</i>
                </button>
              )
            })}
          </div>
          <ul className="ms2-log">
            {CREATURES.filter((creature) => zoneOf(creature.levels[0]) === z).map((creature) => <Creature key={creature.id} creature={creature} seen={save.seen.includes(creature.id)} />)}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Report({ dive, onNext, onRetry, onMap }) {
  const ref = useRef(null), passed = dive.status === 'passed', creature = creatureOf(dive.level), last = dive.level === DEPTHS.length - 1
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return (
    <section ref={ref} tabIndex={-1} className="ms2-report" role="dialog" aria-labelledby="ms2-report-title">
      {passed ? (
        <>
          <div className="ms2-report-head">
            <h2 id="ms2-report-title">{last ? localize('바다에서 가장 깊은 곳이에요!', 'The deepest place in the sea!') : localize(`수심 ${metres(dive.level)}m 도착`, `You reached ${metres(dive.level)} m`)}</h2>
            <Stars value={starsFor(dive.correct)} />
          </div>
          <p><b>{creature.name}</b> {creature.fact}</p>
        </>
      ) : (
        <>
          <h2 id="ms2-report-title">{localize('물 위로 올라가요', 'Heading back up')}</h2>
          <p>{localize(`다섯 문제 가운데 ${dive.correct}개를 맞혔어요. 세 개를 맞히면 더 깊이 갈 수 있어요.`, `You got ${dive.correct} of 5. Get three right to go deeper.`)}</p>
        </>
      )}
      <div className="ms2-actions">
        {passed && !last && <button className="ms2-button is-primary" onClick={onNext}>{localize('더 깊이', 'Go deeper')}</button>}
        <button className={`ms2-button${passed && !last ? '' : ' is-primary'}`} onClick={onRetry}>{localize('다시 잠수', 'Dive again')}</button>
        <button className="ms2-button" onClick={onMap}>{localize('바다 지도', 'Sea map')}</button>
      </div>
    </section>
  )
}

export default function MathSpell() {
  const [phase, setPhase] = useState('menu')
  const [dive, setDive] = useState(null)
  const containerRef = useRef(null), press = useRef(null), streak = useRef(0)
  useTouchLock(containerRef)

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-deepsea-v1', parse, createStage: createSeaStage, createAudio: createSeaAudio,
    onEvent(event) { react(event) },
  })
  const meet = useCallback((id) => {
    if (!saveRef.current.seen.includes(id)) keep({ seen: [...saveRef.current.seen, id] })
  }, [keep, saveRef])

  const react = (event) => {
    if (event.type === 'hum' || event.type === 'low') { play(event.type); return }
    if (event.type === 'seen') { meet(event.id); return }
    setDive(event.dive)
    if (event.type === 'ask') { play('ask'); return }
    if (event.type === 'ended') { play(event.dive.status); setPhase('result'); return }
    streak.current = event.type === 'caught' ? streak.current + 1 : 0
    play(event.type, streak.current)
    navigator.vibrate?.(event.type === 'caught' ? 20 : 90)
    const settled = next(event.dive)
    if (settled.status !== 'passed') return
    // 마지막 답이 정해지는 순간 저장한다. 연출 도중에 나가도 별이 남는다.
    const { level } = settled
    keep({ stars: saveRef.current.stars.map((value, i) => (i === level ? Math.max(value, starsFor(settled.correct)) : value)) })
    meet(creatureOf(level).id)
  }

  const go = useCallback((level, from = 0) => {
    unlock(); play('dive')
    streak.current = 0; press.current = null
    stageRef.current.start(level, from)
    setDive({ ...stageRef.current.dive(), status: 'diving' }); setPhase('playing')
  }, [play, stageRef, unlock])
  const toMap = useCallback(() => { stageRef.current.leave(); setPhase('menu') }, [stageRef])
  const pick = useCallback((value) => {
    if (gameClock.isPaused()) return
    unlock()
    const event = stageRef.current.pick(value)
    if (event) react(event)
  // react는 매번 새로 만들어지지만 ref와 안정된 함수만 읽는다.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageRef, unlock])

  useEffect(() => {
    if (phase !== 'playing') return undefined
    const onKey = (event) => {
      const index = Number(event.key) - 1, value = stageRef.current.dive()?.choices[index]
      if (event.repeat || !Number.isInteger(index) || value === undefined) return
      event.preventDefault(); stageRef.current.showKeys(true); stageRef.current.lookAt(value); pick(value)
    }
    const showKeys = (event) => { if (['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) stageRef.current.showKeys(true) }
    const drop = () => { press.current = null }
    window.addEventListener('keydown', onKey); window.addEventListener('keydown', showKeys); window.addEventListener('blur', drop)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keydown', showKeys); window.removeEventListener('blur', drop) }
  }, [phase, pick, stageRef])

  const spot = (event) => { const box = hostRef.current.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top] }
  const onDown = (event) => {
    if (!event.isPrimary || event.button !== 0 || phase !== 'playing') return
    const at = spot(event)
    stageRef.current.look(...at); play('aim')
    press.current = { id: event.pointerId, at, value: stageRef.current.at(...at) }
  }
  const onMove = (event) => { if (event.isPrimary && phase === 'playing') stageRef.current.look(...spot(event)) }
  const onUp = (event) => { // 눌러서 끌면 전조등만 움직이고, 톡 누르면 잡는다
    const start = press.current
    if (!start || start.id !== event.pointerId) return
    press.current = null
    const [x, y] = spot(event)
    if (start.value !== null && Math.hypot(x - start.at[0], y - start.at[1]) < 24) pick(start.value)
  }

  const upNext = useMemo(() => nextLevel(save.stars), [save.stars])
  const asking = dive?.status === 'asking'
  return (
    <div ref={containerRef} className="ms2-container" data-phase={phase} data-status={dive?.status}>
      <div ref={hostRef} className="ms2-cockpit" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { press.current = null }}>
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      {phase !== 'menu' && (
        <>
          <button className="ms2-button ms2-round ms2-to-map" onClick={toMap} aria-label={localize('바다 지도로', 'Back to sea map')}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20V6M6 11.5 12 5.5l6 6M4 2.5h16" /></svg>
          </button>
          <SoundButton className="ms2-button ms2-round ms2-sound" muted={save.muted} onToggle={toggleSound} />
        </>
      )}
      {phase === 'playing' && dive && (
        <div className="ms2-spoken">
          <p className="ms2-problem" aria-live="assertive">{dive.status === 'diving' ? localize(`수심 ${metres(dive.level)}m까지 내려가요`, `Diving to ${metres(dive.level)} m`) : asking ? equation(dive.problem) : `${equation(dive.problem, true)}, ${NUMBER_WORDS[dive.problem.answer]}`}</p>
          <p>{localize(`남은 전등 ${dive.lives}개, 채집한 해파리 ${dive.correct}마리`, `${dive.lives} lamps left, ${dive.correct} jellyfish caught`)}</p>
          {dive.choices.map((value) => <button key={value} className="ms2-choice" disabled={!asking} onFocus={() => stageRef.current.lookAt(value)} onClick={() => pick(value)}>{NUMBER_WORDS[value]}</button>)}
        </div>
      )}
      {phase === 'playing' && dive?.level === 0 && dive.question === 0 && asking && !save.stars[0] && <p className="ms2-guide">{localize('답이 적힌 해파리를 톡 누르세요', 'Tap the jellyfish with the answer')}</p>}
      {phase === 'result' && dive && <Report dive={dive} onNext={() => go(dive.level + 1, DEPTHS[dive.level])} onRetry={() => go(dive.level, dive.status === 'passed' ? DEPTHS[dive.level] : 0)} onMap={toMap} />}
      {phase === 'menu' && <OceanMap save={save} upNext={upNext} onStart={() => go(upNext)} onLevel={(level) => go(level)} onSound={toggleSound} />}
      <Link to="/" className="ms2-back">{localize('홈으로', 'Home')}</Link>
    </div>
  )
}
