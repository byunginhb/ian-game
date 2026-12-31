import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { readOldBest, useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { keyOf } from '../lib/keys'
import { localize } from '../lib/locale.js'
import { createSwimAudio } from '../lib/swimAudio'
import { clock, parseSave, PLAYER, QUALIFY, recordOf, ROUNDS, SWIMMERS, TYPES, verdict } from '../lib/swimRules'
import { createSwimStage } from '../lib/swimStage'
import './SwimmingRace.css'

const parse = (raw) => { const save = parseSave(raw); return { ...save, wins: Math.max(save.wins, readOldBest('swimming-race-champions')) } }
const IDLE = { phase: 'menu', action: 'dive', ready: false, energy: 0, strokes: 0, side: null }
const TITLE = localize('이겨야해. 어푸어푸', 'Swim Sprint')
const ordinal = (place) => localize(`${place}위`, ['1st', '2nd', '3rd'][place - 1] ?? `${place}th`)
const signed = (value) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(2)}`

/** 다른 손가락이 닿아 있으면 모바일은 click을 만들지 않는다. 손을 뗄 때 바로 실행하고, click은 키보드와 화면 낭독기에서만 받는다. */
function Press({ run, ...rest }) {
  const held = useRef(null)
  const release = (event) => {
    if (held.current !== event.pointerId) return
    held.current = null
    const box = event.currentTarget.getBoundingClientRect()
    if (event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) run()
  }
  return <button type="button" {...rest} onPointerDown={(event) => { if (event.button === 0) held.current = event.pointerId }} onPointerCancel={() => { held.current = null }} onPointerUp={release} onClick={(event) => { if (event.detail === 0) run() }} />
}

const Arm = () => (
  <svg viewBox="0 0 64 40" aria-hidden="true"><path d="M4 31c5-3 8-3 13 0s8 3 13 0 8-3 13 0 8 3 17 0" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /><path d="M10 22c6-12 17-19 27-17 9 2 14 9 17 17l-7 1c-3-6-6-9-11-10-6-1-12 3-16 10z" fill="currentColor" /></svg>
)
const Trophy = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4 5 5 0 0 1-3 2.6V18h3v3H8v-3h3v-3.4A5 5 0 0 1 8 12a4 4 0 0 1-4-4V5h3zM6 7v1a2 2 0 0 0 1 1.7V7zm12 0h-1v2.7A2 2 0 0 0 18 8z" fill="currentColor" /></svg>

/** 헤엄치는 팔 단추. 띠가 다 차면 젓기 가장 좋은 순간이다. */
function ArmPad({ side, hud, onStroke }) {
  const next = hud.swimming && (hud.side === null || hud.side !== side)
  return (
    <button type="button" className={`aq-pad is-${side}`} aria-label={side === 'left' ? localize('왼팔', 'Left arm') : localize('오른팔', 'Right arm')} data-next={next || undefined} aria-disabled={!hud.canStroke} onPointerDown={(event) => { if (event.button === 0) onStroke(side) }} onClick={(event) => { if (event.detail === 0) onStroke(side) }}>
      <i className="aq-tempo" />
      <Arm /><b>{side === 'left' ? localize('왼팔', 'Left') : localize('오른팔', 'Right')}</b>
    </button>
  )
}
function MiddlePad({ hud, onAct }) {
  const label = { dive: localize('다이빙', 'Dive'), turn: localize('턴!', 'Turn!'), spurt: localize('스퍼트', 'Spurt') }[hud.action]
  return (
    <button type="button" className={`aq-pad is-middle is-${hud.action}`} data-ready={hud.ready || undefined} data-on={hud.spurting || undefined} aria-disabled={!hud.ready} onPointerDown={(event) => { if (event.button === 0) onAct() }} onClick={(event) => { if (event.detail === 0) onAct() }}>
      {hud.action === 'spurt' && <i className="aq-energy" style={{ transform: `scaleY(${hud.spurting ? 1 : hud.energy})` }} />}
      <b>{label}</b>{hud.action === 'spurt' && <small>{hud.spurting ? localize('전속력!', 'All out!') : hud.spent ? localize('다 썼어요', 'Used') : hud.ready ? localize('준비 완료', 'Ready') : localize('채우는 중', 'Charging')}</small>}
    </button>
  )
}

function Results({ result, flags, onNext, onMenu }) {
  const ref = useRef(null), { rows, place, round, outcome, newRecord } = result
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  const head = {
    champion: localize('금메달! 우승이에요', 'Gold! You are the champion'), medal: place === 2 ? localize('은메달을 땄어요', 'Silver medal') : localize('동메달을 땄어요', 'Bronze medal'),
    advance: place === 1 ? localize('1위로 통과!', 'Through in 1st!') : localize(`${place}위로 통과!`, `Through in ${ordinal(place)}!`), out: localize(`${place}위, 아쉬워요`, `${ordinal(place)}, so close`),
  }[outcome]
  const note = { champion: localize('국기가 가장 높이 올라가요.', 'Your flag rises the highest.'), medal: localize('조금만 더 빠르면 금메달이에요.', 'A little faster and gold is yours.'), advance: localize(`${ROUNDS[round + 1]}에서는 더 빠른 선수들이 나와요.`, `Faster rivals await in the ${ROUNDS[round + 1]?.toLowerCase()}.`), out: round === 2 ? localize('메달까지 조금 모자랐어요.', 'Just short of a medal.') : localize(`${QUALIFY}위 안에 들면 다음 경기로 가요.`, `Finish in the top ${QUALIFY} to go through.`) }[outcome]
  return (
    <section ref={ref} tabIndex={-1} className="aq-sheet is-result" role="dialog" aria-labelledby="aq-result">
      <p className="aq-tab">{ROUNDS[round]} · {localize('50m 자유형', '50m freestyle')}</p>
      <h2 id="aq-result">{head}</h2>
      {newRecord && <p className="aq-record">{localize('세계 신기록', 'New world record')} <b>{clock(rows[place - 1].time)}</b></p>}
      <ol className="aq-table">
        {rows.map((row, i) => (
          <li key={row.id} data-me={row.player || undefined} data-through={(round < 2 && i < QUALIFY) || undefined}><b>{i + 1}</b><img src={flags[row.id]} alt="" /><span>{SWIMMERS[row.lane].name}</span><em>{clock(row.time)}</em></li>
        ))}
      </ol>
      <p className="aq-note">{note}</p>
      <div className="aq-actions">
        <Press className="aq-button is-primary" run={onNext}>{{ champion: localize('처음부터 다시', 'Defend the title'), medal: localize('결승 다시', 'Swim the final again'), advance: localize(`${ROUNDS[round + 1]} 출전`, `To the ${ROUNDS[round + 1]?.toLowerCase()}`), out: localize('다시 도전', 'Try again') }[outcome]}</Press>
        <Press className="aq-button" run={onMenu}>{localize('처음으로', 'Menu')}</Press>
      </div>
    </section>
  )
}

export default function SwimmingRace() {
  const [hud, setHud] = useState(IDLE), [board, setBoard] = useState(null), [round, setRound] = useState(0), [result, setResult] = useState(null)
  const [caption, setCaption] = useState(null), [mark, setMark] = useState(null), [flags, setFlags] = useState({}), [broken, setBroken] = useState(false)
  const containerRef = useRef(null), clockRef = useRef(null), said = useRef(0), goal = useRef(null)
  useTouchLock(containerRef)

  /** 방송 자막. 새 자막이 앞 자막을 밀어낸다. */
  const say = (text, tone = '', hold = 1700) => {
    const id = ++said.current
    setCaption({ id, text, tone }); gameClock.setTimeout(() => setCaption((now) => (now?.id === id ? null : now)), hold)
  }
  const flash = (text, tone) => { const id = ++said.current; setMark({ id, text, tone }); gameClock.setTimeout(() => setMark((now) => (now?.id === id ? null : now)), 620) }

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-swim-v1', parse, createStage: createSwimStage, createAudio: createSwimAudio,
    onEvent(event) {
      const { type } = event
      if (type === 'hud') { if (event.phase === 'set' && hud.phase === 'intro') play('marks'); setHud(event) }
      else if (type === 'board') setBoard(event)
      else if (type === 'go') { play('go'); flash(localize('출발!', 'Go!'), 'go') }
      else if (type === 'early') { play('early'); say(localize('앗, 신호보다 빨랐어요!', 'Too early! Wait for the beep.'), 'bad') }
      else if (type === 'dive') {
        play('dive')
        if (event.player && !event.early) say(event.grade === 'perfect' ? localize(`출발 반응 ${event.react.toFixed(2)}초, 번개 같아요!`, `Reaction ${event.react.toFixed(2)}s. Lightning!`) : localize(`출발 반응 ${event.react.toFixed(2)}초`, `Reaction ${event.react.toFixed(2)}s`), event.grade === 'perfect' ? 'good' : '')
      } else if (type === 'splash') play('splash', event.player)
      else if (type === 'surface' && event.player) { flash(localize('저어요!', 'Swim!'), 'go'); play('crowd', 0.35) }
      else if (type === 'stroke') { play('stroke', event); if (event.grade === 'early') flash(localize('너무 빨라요', 'Too fast'), 'soft'); else if (event.grade === 'perfect' && event.combo > 0 && event.combo % 5 === 0) flash(localize(`박자 ${event.combo}번!`, `Rhythm ×${event.combo}`), 'good') }
      else if (type === 'slip') { play('slip'); flash(localize('같은 팔이에요', 'Same arm'), 'bad'); navigator.vibrate?.(35) }
      else if (type === 'spurtReady') { play('ready'); say(localize('스퍼트 준비 완료! 마지막에 쓰면 가장 좋아요.', 'Spurt ready! Best saved for the finish.'), 'good', 2300) }
      else if (type === 'spurt') { play('spurt'); say(localize('스퍼트! 온 힘을 다해요!', 'Spurt! Giving everything!'), 'good'); navigator.vibrate?.([20, 40, 20]) }
      else if (type === 'turnPress') { play('turnPress', event.grade === 'perfect'); flash(event.grade === 'perfect' ? localize('완벽한 턴!', 'Perfect turn!') : localize('턴!', 'Turn!'), 'good') }
      else if (type === 'turn' && event.player) play('turn')
      else if (type === 'delta') { play('crowd', 0.7); say(event.value < 0 ? localize(`반환점, 세계기록보다 ${Math.abs(event.value).toFixed(2)}초 빨라요!`, `Halfway, ${Math.abs(event.value).toFixed(2)}s ahead of the record!`) : localize(`반환점, 세계기록과 ${signed(event.value)}초`, `Halfway, ${signed(event.value)}s to the record`), event.value < 0 ? 'good' : '', 2100) }
      else if (type === 'finished') finish(event)
      else if (type === 'replay') { play('replay'); setCaption(null) }
      else if (type === 'over') { if (goal.current.outcome === 'champion' || goal.current.outcome === 'medal') play('anthem'); setCaption(null); setResult({ ...goal.current, rows: event.rows }) }
    },
  })

  /** 벽을 짚는 순간 바로 저장한다. 다시 보기 도중에 나가도 우승은 남는다. */
  const finish = ({ place, time }) => {
    const { type } = goal.current, old = saveRef.current, best = old.best[type], outcome = verdict(goal.current.round, place), newRecord = time < goal.current.record
    goal.current = { ...goal.current, place, outcome, newRecord }
    if (best === null || time < best || outcome === 'champion') keep({ best: { ...old.best, [type]: best === null ? time : Math.min(best, time) }, wins: old.wins + (outcome === 'champion' ? 1 : 0) })
    play('touch'); play('cheer', place === 1 || newRecord); play('crowd', 0.4); navigator.vibrate?.(60)
    say(newRecord ? localize(`세계 신기록! ${clock(time)}`, `World record! ${clock(time)}`) : `${ordinal(place)}  ${clock(time)}`, place === 1 || newRecord ? 'good' : '', 1500)
  }

  useEffect(() => {
    const stage = stageRef.current, host = hostRef.current, container = containerRef.current
    if (stage.element) host.prepend(stage.element)
    const timer = window.setTimeout(() => { if (stage.element) setFlags(stage.flags()); else setBroken(true) }, 0)
    // 아이폰이 빠른 두 번 누르기를 확대로, 끌기를 스크롤로 가져가지 않게 한다.
    const hold = (event) => { if (event.target.closest?.('.aq-pad, .aq-field') && event.cancelable) event.preventDefault() }
    container.addEventListener('touchstart', hold, { passive: false }); container.addEventListener('touchmove', hold, { passive: false })
    let frame = null
    const tick = () => {
      frame = gameClock.requestAnimationFrame(tick)
      const beat = stage.beat()
      for (const pad of container.querySelectorAll('.aq-pad[data-next]')) { pad.firstChild.style.transform = `scaleY(${beat})`; pad.toggleAttribute('data-full', beat >= 1) }
      const text = stage.clock(); if (clockRef.current && clockRef.current.textContent !== text) clockRef.current.textContent = text
    }
    tick()
    return () => { window.clearTimeout(timer); gameClock.cancelAnimationFrame(frame); container.removeEventListener('touchstart', hold); container.removeEventListener('touchmove', hold); stage.element?.remove(); stage.dispose() }
  }, [hostRef, stageRef])

  const type = save.type ?? 'child', record = recordOf(type, save.best[type])
  const live = ['intro', 'set', 'race', 'touch', 'replay'].includes(hud.phase), racing = hud.phase === 'set' || hud.phase === 'race'
  const start = (next, intro = true) => {
    unlock(); gameClock.clearTimeouts()
    const line = recordOf(type, saveRef.current.best[type]).time
    goal.current = { type, round: next, record: line }
    if (save.type !== type) keep({ type })
    setRound(next); setResult(null); setCaption(null); setMark(null)
    stageRef.current.start({ type, round: next, record: line, intro }); setHud(stageRef.current.snapshot()); play(intro ? 'cheer' : 'marks'); play('crowd', 0.2)
  }
  const menu = () => { gameClock.clearTimeouts(); setResult(null); setCaption(null); setBoard(null); stageRef.current.menu(); setHud(IDLE); play('crowd', 0.1) }
  const stroke = (side) => { if (gameClock.isPaused()) return; unlock(); stageRef.current?.stroke(side) }
  const act = () => { if (gameClock.isPaused()) return; unlock(); stageRef.current?.act() }

  const onKey = useEffectEvent((event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key = keyOf(event), side = { ArrowLeft: 'left', ArrowRight: 'right', a: 'left', d: 'right' }[key], push = [' ', 'ArrowUp', 'Enter'].includes(key)
    if (hud.phase === 'intro' && (side || push)) { event.preventDefault(); stageRef.current.ready(); return }
    if (hud.phase === 'replay' && push) { event.preventDefault(); stageRef.current.skip(); return }
    if (!racing || (!side && !push)) return
    event.preventDefault()
    if (event.repeat) return
    if (side) stroke(side); else act()
  })
  useEffect(() => {
    const listen = (event) => onKey(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  const onField = (event) => {
    if (event.button !== 0) return
    if (hud.phase === 'intro') { stageRef.current.ready(); return }
    if (hud.phase === 'replay') { stageRef.current.skip(); return }
    if (!racing) return
    const box = event.currentTarget.getBoundingClientRect()
    stroke(event.clientX - box.left < box.width / 2 ? 'left' : 'right')
  }

  const hint = hud.phase === 'intro' ? null : hud.phase === 'set' ? localize('삐 소리가 나면 바로 눌러요', 'Press as soon as you hear the beep') : round === 0 && hud.swimming && hud.strokes < 4 ? localize('띠가 가득 차면 반대쪽 팔!', 'When the bar fills, use the other arm!') : null
  return (
    <div ref={containerRef} className="aq-container" data-phase={hud.phase}>
      <div ref={hostRef} className="aq-field" onPointerDown={onField}><canvas ref={canvasRef} className="aq-blank" aria-hidden="true" /></div>

      {live && !broken && (
        <>
          <div className="aq-bug"><span className="aq-live">{hud.phase === 'replay' ? localize('다시 보기', 'REPLAY') : 'LIVE'}</span><span>{ROUNDS[round]}</span><strong ref={clockRef} aria-hidden="true">0.00</strong></div>
          <SoundButton className="aq-button aq-sound" muted={save.muted} onToggle={toggleSound} />
          {board && !['replay', 'intro', 'set'].includes(hud.phase) && (
            <ol className="aq-board" aria-label={localize('실시간 순위', 'Live standings')}>
              {SWIMMERS.map((one, lane) => {
                const at = board.rows.findIndex((row) => row.lane === lane)
                return <li key={one.id} data-me={one.player || undefined} style={{ '--at': at }}><b>{at + 1}</b><img src={flags[one.id]} alt="" /><span>{one.code}</span><em>{at === 0 ? '' : board.rows[at].gap}</em></li>
              })}
            </ol>
          )}
          {mark && <p key={mark.id} className={`aq-mark is-${mark.tone}`} aria-hidden="true">{mark.text}</p>}
          {hud.phase === 'set' && !mark && <p className="aq-mark is-wait" aria-hidden="true">{localize('준비', 'Take your marks')}</p>}
          {hud.phase === 'intro' && <div className="aq-name"><b>{PLAYER + 1}</b><img src={flags[SWIMMERS[PLAYER].id]} alt="" /><p><strong>{SWIMMERS[PLAYER].name}</strong><span>{save.wins > 0 ? localize(`우승 ${save.wins}번`, save.wins === 1 ? '1 title' : `${save.wins} titles`) : localize('첫 금메달에 도전해요', 'Chasing a first gold')}</span></p></div>}
          <div className="aq-lower" role="status">{caption ? <p key={caption.id} className={`aq-caption is-${caption.tone || 'plain'}`}><i aria-hidden="true" />{caption.text}</p> : hint && <p className="aq-caption is-hint"><i aria-hidden="true" />{hint}</p>}</div>
          {hud.phase === 'replay' && <Press className="aq-button aq-skip" run={() => stageRef.current.skip()}>{localize('건너뛰기', 'Skip')}</Press>}
        </>
      )}
      {(racing || hud.phase === 'touch') && !broken && (
        <div className="aq-pads" role="group" aria-label={localize('수영 조작', 'Swim controls')}>
          <ArmPad side="left" hud={hud} onStroke={stroke} />
          <MiddlePad hud={hud} onAct={act} />
          <ArmPad side="right" hud={hud} onStroke={stroke} />
        </div>
      )}

      {hud.phase === 'menu' && !broken && (
        <section className="aq-sheet is-menu">
          <p className="aq-tab">{localize('50m 자유형 생중계', 'Live · 50m freestyle')}</p>
          <h1>{TITLE}</h1>
          <p className="aq-lead"><img src={flags[SWIMMERS[PLAYER].id]} alt="" />{localize('3레인 이안. 예선과 준결승을 넘어 금메달까지!', 'Lane 3, Ian. Heat, semifinal, then gold!')}</p>
          <div className="aq-types" role="group" aria-label={localize('선수 난이도 고르기', 'Choose difficulty')}>
            {Object.entries(TYPES).map(([key, one]) => <Press key={key} className="aq-type" aria-pressed={type === key} run={() => { unlock(); play('tap'); keep({ type: key }) }}><b>{one.label}</b><small>{one.about}</small></Press>)}
          </div>
          <p className="aq-how">{localize('왼팔과 오른팔을 박자에 맞춰 번갈아 저어요. 벽 앞에서는 턴, 마지막에는 스퍼트!', 'Alternate arms in rhythm. Turn at the wall, spurt at the end!')}</p>
          <div className="aq-actions">
            <Press className="aq-button is-primary" run={() => start(0)}>{localize('경기 시작', 'Start race')}</Press>
            <SoundButton className="aq-button aq-mute" muted={save.muted} onToggle={toggleSound} />
          </div>
          <dl className="aq-facts">
            <div><dt>{record.mine ? localize('세계기록 (이안)', 'World record (Ian)') : localize('세계기록', 'World record')}</dt><dd>{clock(record.time)}</dd></div>
            <div><dt>{localize('내 기록', 'My best')}</dt><dd>{save.best[type] ? clock(save.best[type]) : '—'}</dd></div>
            <div className="aq-wins"><dt><Trophy />{localize('우승', 'Wins')}</dt><dd>{save.wins}</dd></div>
          </dl>
        </section>
      )}
      {result && <Results key={`${result.round}-${result.place}`} result={result} flags={flags} onMenu={menu} onNext={() => start(result.outcome === 'advance' ? result.round + 1 : result.outcome === 'champion' ? 0 : result.round, result.outcome !== 'out')} />}
      {broken && <section className="aq-sheet is-menu" role="alert"><h1>{TITLE}</h1><p>{localize('이 기기에서는 3D 화면을 열 수 없어요. 브라우저를 최신으로 바꾸거나 다른 기기에서 열어 주세요.', 'This device can’t show 3D. Update the browser or try another device.')}</p><div className="aq-actions"><Link className="aq-button is-primary" to="/">{localize('게임 목록으로', 'Back to games')}</Link></div></section>}
    </div>
  )
}
