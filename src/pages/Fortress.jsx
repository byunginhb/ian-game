import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SpeakerIcon } from '../components/SoundButton'
import { useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { keyOf } from '../lib/keys'
import { localize } from '../lib/locale.js'
import { ANGLES, blastDamage, WEAPON_IDS } from '../lib/tin'
import { createTinAudio } from '../lib/tinAudio'
import { RIVALS } from '../lib/tinRival'
import { parseTin, recordWin } from '../lib/tinSave'
import { bakeSlowly } from '../lib/tinMetal'
import { createTinStage } from '../lib/tinStage'
import { forgeToy, TOY } from '../lib/tinToys'
import './Fortress.css'

const NAMES = {
  rabbit: localize('루비 래빗', 'Ruby Rabbit'), duck: localize('뒤뚱 오리', 'Waddle Duck'), beetle: localize('블루 비틀', 'Blue Beetle'), rhino: localize('대장 코뿔소', 'Captain Rhino'),
}
const SHORT = { rabbit: localize('래빗', 'Rabbit'), duck: localize('오리', 'Duck'), beetle: localize('비틀', 'Beetle'), rhino: localize('코뿔소', 'Rhino') }
const LEVELS = { duck: localize('쉬움', 'Easy'), beetle: localize('보통', 'Normal'), rhino: localize('어려움', 'Hard') }
const FIELD_NAMES = { sunset: localize('노을빛 바람계곡', 'Sunset Valley'), forest: localize('에메랄드 버섯숲', 'Emerald Forest'), frost: localize('별빛 얼음행성', 'Ice Planet') }
const SHOTS = {
  ball: [localize('양철 대포알', 'Tin ball'), localize('기본 포탄. 몇 번이고 쏠 수 있어요.', 'Basic shot. Never runs out.')],
  marbles: [localize('구슬 소나기', 'Marble shower'), localize('하늘에서 다섯 알로 흩어져요.', 'Splits into five in the air.')],
  banana: [localize('바나나 폭탄', 'Banana bomb'), localize('넓게 터져요.', 'A wide blast.')],
  rocket: [localize('태엽 로켓', 'Clockwork rocket'), localize('내려올 때 상대를 쫓아가요.', 'Chases the target on the way down.')],
  jack: [localize('깜짝 상자', 'Jack-in-the-box'), localize('가장 크게 터져요. 딱 한 번!', 'The biggest blast. Just one!')],
}

/** 누르고 있는 동안만 움직이는 단추. 손가락이 밖으로 나가도 놓을 때까지 붙잡는다. */
function HoldButton({ onHold, onLetGo, ...rest }) {
  return <button data-hold {...rest} onPointerDown={(event) => { if (event.button !== 0) return; event.currentTarget.setPointerCapture?.(event.pointerId); onHold(event.pointerId) }}
    onPointerUp={(event) => onLetGo(true, event.pointerId)} onPointerCancel={(event) => onLetGo(false, event.pointerId)} onLostPointerCapture={(event) => onLetGo(false, event.pointerId)} onContextMenu={(event) => event.preventDefault()} />
}

/** 톡 누르는 단추. 다른 손가락이 화면에 닿아 있으면 휴대폰은 click을 만들지 않으므로 손가락을 뗄 때 바로 듣는다. */
function TapButton({ onTap, ...rest }) {
  const finger = useRef(null)
  return <button {...rest} onPointerDown={(event) => { if (event.button === 0) finger.current = { id: event.pointerId, x: event.clientX, y: event.clientY } }}
    onPointerCancel={() => { finger.current = null }}
    onPointerUp={(event) => {
      const from = finger.current, box = event.currentTarget.getBoundingClientRect()
      if (from?.id !== event.pointerId) return
      finger.current = null
      if (event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) onTap()
    }}
    onClick={(event) => { if (event.detail === 0) onTap() }} />
}

function Portrait({ kind }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current, unit = 1.6
    canvas.width = TOY.w * unit; canvas.height = (TOY.h - 8) * unit
    return bakeSlowly(forgeToy(kind, unit, true), (image) => canvas.getContext('2d').drawImage(image, 0, -8 * unit))
  }, [kind])
  return <canvas ref={ref} className="ft-portrait" aria-hidden="true" />
}

function Plate({ side, name, hp, active }) {
  return (
    <div className={`ft-plate is-${side}${active ? ' is-active' : ''}`}>
      <span className="ft-plate-name">{name}</span>
      <span className="ft-hp" role="meter" aria-label={localize(`${name} 체력`, `${name} health`)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={hp}><i style={{ width: `${hp}%` }} data-low={hp <= 30 || undefined} /><b>{hp}</b></span>
    </div>
  )
}

export default function Fortress() {
  const [phase, setPhase] = useState('menu')
  const [mode, setMode] = useState('tall')
  const [hud, setHud] = useState({ hp: [100, 100], turn: 0, wind: 0, weapon: 'ball', ammo: {}, winding: false })
  const [angle, setAngle] = useState(45)
  const [hint, setHint] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(0) // 무대를 굽는 중이면 0~100
  const [foe, setFoe] = useState('duck') // duck, beetle, rhino, friend
  const phaseRef = useRef('menu'), foeRef = useRef('duck'), containerRef = useRef(null), aiming = useRef(null), winder = useRef(null), held = useRef({ drive: [], turn: [] }), resultRef = useRef(null), hintId = useRef(0)
  useTouchLock(containerRef)

  const say = (text, time = 1900) => {
    const id = ++hintId.current
    setHint({ text, id, note: true })
    gameClock.setTimeout(() => setHint((now) => (now?.id === id ? null : now)), time)
  }
  const sync = () => {
    const match = stageRef.current.game(), tank = match.tanks[match.turn]
    setHud({ hp: match.tanks.map((one) => one.hp), turn: match.turn, wind: match.wind, weapon: tank.weapon, ammo: { ...tank.ammo }, winding: match.phase === 'wind', busy: !['aim', 'wind'].includes(match.phase), shots: tank.shots })
  }

  /** 누르고 있던 손가락과 키를 모두 잊는다. */
  const letAllGo = () => {
    aiming.current = null; winder.current = null; held.current = { drive: [], turn: [] }
    stageRef.current?.release()
    if (phaseRef.current === 'playing') sync()
  }

  const onEvent = (event) => {
    const match = stageRef.current.game()
    if (event.type === 'angle') { setAngle(event.angle); return }
    if (event.type === 'finished') { phaseRef.current = 'result'; setPhase('result'); return }
    play(event.type, event)
    if (event.type === 'hit') navigator.vibrate?.(Math.min(70, 20 + event.damage))
    if (event.type === 'empty') say(localize('바퀴 태엽이 다 풀렸어요', 'Out of moving power'))
    // 빗나갔으면 어느 쪽으로 고쳐야 하는지 알려 준다.
    if (event.type === 'blast' && stageRef.current.human()) {
      const target = match.tanks[1 - event.owner], gap = match.tanks[event.owner].dir * (target.x - event.x)
      if (event.weapon !== 'marbles' && !blastDamage(event.weapon, target, event.x, event.y)) say(gap > 0 ? localize('조금 짧았어요. 더 감아 봐요!', 'Too short. Wind it more!') : localize('너무 멀리 갔어요. 덜 감아 봐요!', 'Too far. Wind it less!'), 2300)
    }
    if (event.type === 'hit' && event.turn === 1 - match.turn && stageRef.current.human()) say(event.damage >= 40 ? localize('정통으로 맞았어요!', 'Direct hit!') : localize('맞았어요!', 'Hit!'))
    if (event.type === 'broken') {
      // 부서지는 연출 도중에 나가도 이긴 기록은 남도록 바로 저장한다.
      const winner = 1 - event.turn, won = winner === 0, rival = foeRef.current, { shots } = match.tanks[winner], quick = saveRef.current.quick[rival]
      if (rival !== 'friend' && won) keep(recordWin(saveRef.current, rival, shots))
      setResult({ winner, shots, rival, isRecord: rival !== 'friend' && won && (!quick || shots < quick) })
    }
    if (event.type === 'over') play(event.winner === 0 || foeRef.current === 'friend' ? 'win' : 'lose')
    if (event.type === 'turn') { letAllGo(); setAngle(Math.round(match.tanks[event.turn].angle)) } // 앞사람의 손가락이 뒷사람 탱크를 건드리지 않게 한다.
    if (['turn', 'fire', 'hit', 'wind', 'over'].includes(event.type)) sync()
  }

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({ saveKey: 'ian-tin-v1', parse: parseTin, createStage: createTinStage, createAudio: createTinAudio, onEvent })

  useEffect(() => {
    const stage = stageRef.current
    stage.show(saveRef.current.rival)
    stage.watchProgress(setLoading)
    stage.watchLayout((plan) => {
      const style = containerRef.current?.style
      if (!style) return
      for (const name of ['scene', 'dial', 'winder', 'moves', 'tray', 'sound']) for (const side of ['x', 'y', 'w', 'h']) style.setProperty(`--${name}-${side}`, `${plan[name][side]}px`)
      style.setProperty('--slot', `${plan.slot}px`); style.setProperty('--panel-h', `${plan.panels[0].h}px`); style.setProperty('--strip', `${plan.panels[0].w}px`)
      setMode(plan.mode)
    })
  }, [stageRef, saveRef])

  const start = (rival, first = 0) => {
    gameClock.clearTimeouts(); unlock()
    aiming.current = null; winder.current = null; held.current = { drive: [], turn: [] }; foeRef.current = rival; setFoe(rival)
    if (rival !== 'friend') keep({ rival })
    const field = stageRef.current.start(rival, first)
    setResult(null); setAngle(45); sync(); say(FIELD_NAMES[field], 1700)
    phaseRef.current = 'playing'; setPhase('playing')
  }
  const toMenu = () => { gameClock.clearTimeouts(); setHint(null); stageRef.current.show(saveRef.current.rival); phaseRef.current = 'menu'; setPhase('menu') }
  const choose = (rival) => { unlock(); play('pick'); keep({ rival }); stageRef.current.show(rival) }

  const ready = () => phaseRef.current === 'playing' && !gameClock.isPaused() && stageRef.current.human()
  const wind = () => { if (!ready()) return false; unlock(); const ok = stageRef.current.game().windUp(); if (ok) sync(); return ok }
  const loose = (fire) => {
    const match = stageRef.current?.game()
    if (match?.phase !== 'wind') return
    if (!fire || gameClock.isPaused()) match.cancel()
    else if (!match.release()) say(localize('더 오래 눌러서 태엽을 감아요', 'Hold longer to wind it up'))
    sync()
  }
  /** 이동과 각도: 마지막에 누른 방향을 따르고, 떼면 아직 누르고 있는 방향으로 돌아간다. */
  const steer = (what, id, dir) => {
    const others = held.current[what].filter((one) => one.id !== id), was = held.current[what].at(-1)
    if (dir && !ready()) return
    if (dir) unlock()
    held.current[what] = dir ? [...others, { id, dir }] : others
    const now = held.current[what].at(-1), stage = stageRef.current
    if (now === was || !stage?.game()) return
    if (what === 'turn') stage.turn(now?.dir ?? 0); else stage.game().drive(now?.dir ?? 0)
  }
  const pick = (weapon) => { if (!ready()) return; unlock(); if (stageRef.current.game().pick(weapon)) { play('pick'); say(SHOTS[weapon][1], 2200); sync() } }

  const onLeave = useEffectEvent(letAllGo)
  useEffect(() => gameClock.subscribe(() => { if (gameClock.isPaused()) onLeave() }), [])
  useEffect(() => { if (phase === 'result') resultRef.current?.focus({ preventScroll: true }) }, [phase])

  const onKey = useEffectEvent((event, down) => {
    const key = keyOf(event)
    if (phaseRef.current !== 'playing' || event.ctrlKey || event.metaKey) return
    const slider = event.target.closest?.('[role="slider"]')
    if (/^Arrow/.test(key)) {
      event.preventDefault()
      const plus = key === 'ArrowUp' || key === 'ArrowRight', what = slider || key === 'ArrowUp' || key === 'ArrowDown' ? 'turn' : 'drive'
      if (down) { if (!event.repeat) steer(what, key, plus ? 1 : -1) } else { steer('turn', key, 0); steer('drive', key, 0) }
    } else if (key === ' ' || key === 'Enter') {
      event.preventDefault()
      if (down && !event.repeat) wind()
      if (!down) loose(event.isTrusted) // 일시정지가 대신 떼어 준 키로는 쏘지 않는다.
    } else if (key === 'Escape' && down) loose(false)
    else if (down && /^[1-5]$/.test(key)) pick(WEAPON_IDS[key - 1])
  })
  useEffect(() => {
    const down = (event) => onKey(event, true), up = (event) => onKey(event, false), blur = () => onLeave()
    // 아이폰이 손가락을 화면 스크롤로 가져가지 못하게 한다.
    const box = containerRef.current, hold = (event) => { if (event.cancelable && event.target.closest('[data-hold]')) event.preventDefault() }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    box.addEventListener('touchstart', hold, { passive: false }); box.addEventListener('touchmove', hold, { passive: false })
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); box.removeEventListener('touchstart', hold); box.removeEventListener('touchmove', hold) }
  }, [stageRef])

  /** 무대나 눈금판을 끌어 겨눈다. 먼저 겨누던 손가락이 있으면 나중 손가락이 이어받는다. */
  const aimer = (how) => {
    const follow = (event) => {
      if (aiming.current !== event.pointerId || !ready()) return
      const box = hostRef.current.getBoundingClientRect()
      stageRef.current[how](event.clientX - box.left, event.clientY - box.top)
    }
    const drop = (event) => { if (aiming.current === event.pointerId) aiming.current = null }
    return {
      onPointerDown(event) { if (event.button !== 0 || !ready()) return; unlock(); aiming.current = event.pointerId; event.currentTarget.setPointerCapture?.(event.pointerId); follow(event) },
      onPointerMove: follow, onPointerUp(event) { follow(event); drop(event) }, onPointerCancel: drop, onLostPointerCapture: drop,
    }
  }
  const holdKey = (id) => { if (winder.current === null && wind()) winder.current = id }
  const dropKey = (fire, id) => { if (winder.current === id) { winder.current = null; loose(fire) } }

  const playing = phase === 'playing', mine = playing && loading === null && (foe === 'friend' || hud.turn === 0) && !hud.busy, second = foe === 'friend' ? 'beetle' : foe
  const standing = hud.winding ? localize('손을 떼면 발사!', 'Let go to fire!') : !mine ? (hud.busy || foe === 'friend' ? '' : localize(`${SHORT[second]} 차례예요`, `${SHORT[second]} is aiming`))
    : hud.shots === 0 ? localize('화면을 끌어 겨누고, 태엽을 꾹 눌러 감았다 놓아요', 'Drag to aim. Hold the key to wind, let go to fire') : foe === 'friend' ? localize(`${SHORT[hud.turn ? 'beetle' : 'rabbit']} 차례예요`, `${SHORT[hud.turn ? 'beetle' : 'rabbit']}'s turn`) : localize('내 차례예요', 'Your turn')
  const line = hud.winding ? standing : hint?.text ?? standing
  const nextRival = result?.winner === 0 ? RIVALS[RIVALS.indexOf(result.rival) + 1] : null

  return (
    <div ref={containerRef} className={`ft-container is-${mode}`} data-phase={phase} data-turn={hud.turn} data-mine={mine || undefined}>
      <div ref={hostRef} className="ft-stage"><canvas ref={canvasRef} className="ft-canvas" aria-hidden="true" /></div>

      {playing && <>
        <div className="ft-aim" data-hold {...aimer('aimAt')} />
        <div className="ft-hud">
          <Plate side="left" name={NAMES.rabbit} hp={hud.hp[0]} active={hud.turn === 0} />
          <p className="ft-wind">{hud.wind === 0 ? localize('바람 없음', 'No wind') : localize(`바람 ${Math.abs(hud.wind)}`, `Wind ${Math.abs(hud.wind)}`)}<span className="ft-hidden">{hud.wind > 0 ? localize('오른쪽으로', 'to the right') : hud.wind < 0 ? localize('왼쪽으로', 'to the left') : ''}</span></p>
          <Plate side="right" name={NAMES[second]} hp={hud.hp[1]} active={hud.turn === 1} />
        </div>
        <p className="ft-hint" role="status" data-empty={!line || undefined}>{line}</p>

        <div className="ft-dial" data-hold data-game-keyboard-control role="slider" tabIndex={0} aria-label={localize('포신 각도', 'Barrel angle')} aria-valuemin={ANGLES[0]} aria-valuemax={ANGLES[1]} aria-valuenow={angle} aria-valuetext={localize(`${angle}도`, `${angle} degrees`)} aria-disabled={!mine} {...aimer('aimDial')}><output>{angle}°</output></div>
        <div className="ft-moves">
          <HoldButton disabled={!mine} aria-label={localize('왼쪽으로 이동', 'Move left')} onHold={(id) => steer('drive', id, -1)} onLetGo={(_, id) => steer('drive', id, 0)} />
          <HoldButton disabled={!mine} aria-label={localize('오른쪽으로 이동', 'Move right')} onHold={(id) => steer('drive', id, 1)} onLetGo={(_, id) => steer('drive', id, 0)} />
        </div>
        <HoldButton className="ft-winder" data-game-hold-action disabled={!mine} aria-label={localize('태엽 감기: 꾹 눌렀다 놓으면 발사', 'Wind up: hold, then let go to fire')} onHold={holdKey} onLetGo={dropKey}
          onClick={(event) => { if (event.detail) return; if (hud.winding) loose(true); else wind() }} />
        <div className="ft-tray" role="group" aria-label={localize('포탄 고르기', 'Choose a shot')}>
          {WEAPON_IDS.map((id) => (
            <TapButton key={id} disabled={!mine || hud.winding || hud.ammo[id] <= 0} aria-pressed={hud.weapon === id} onTap={() => pick(id)} title={SHOTS[id][0]}
              aria-label={`${SHOTS[id][0]}, ${hud.ammo[id] === Infinity ? localize('무제한', 'unlimited') : localize(`${hud.ammo[id]}발`, `${hud.ammo[id]} left`)}`}>
              <span className="ft-count" aria-hidden="true">{hud.ammo[id] === Infinity ? '∞' : hud.ammo[id]}</span>
            </TapButton>
          ))}
        </div>
        <p className="ft-keys" aria-hidden="true">{localize('↑ ↓ 각도   ← → 이동   스페이스 꾹 누르기   1–5 포탄', '↑ ↓ aim   ← → move   hold Space to wind   1–5 shots')}</p>
      </>}

      {loading !== null && phase !== 'result' && (
        <div className="ft-loading" role="progressbar" aria-label={localize('무대 조립하는 중', 'Building the stage')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={loading}><span>{localize('무대를 조립하고 있어요', 'Building the stage')}</span><i style={{ width: `${loading}%` }} /></div>
      )}

      {phase === 'menu' && (
        <section className="ft-sheet is-menu">
          <div className="ft-head">
            <h1><span>{localize('삐리삐리', 'Ready, Aim')}</span>{localize('날라갑니다', 'Away!')}</h1>
            <p>{localize('다락방에서 찾은 태엽 탱크 대결. 맞은 자리는 진짜로 찌그러져요!', 'A wind-up tank duel from the attic. Every hit leaves a real dent!')}</p>
          </div>
          <div className="ft-rivals" role="radiogroup" aria-label={localize('상대 고르기', 'Choose a rival')}>
            {RIVALS.map((id) => (
              <TapButton key={id} role="radio" aria-checked={save.rival === id} onTap={() => choose(id)}>
                <Portrait kind={id} /><b>{SHORT[id]}</b><small>{save.wins[id] ? localize(`${LEVELS[id]} · ${save.wins[id]}승`, `${LEVELS[id]} · ${save.wins[id]}`) : LEVELS[id]}</small>
              </TapButton>
            ))}
          </div>
          <div className="ft-actions">
            <TapButton className="ft-button is-primary" onTap={() => start(saveRef.current.rival)}>{localize('혼자서 도전', 'Solo battle')}</TapButton>
            <TapButton className="ft-button" onTap={() => start('friend')}>{localize('둘이서 대결', 'Two players')}</TapButton>
          </div>
        </section>
      )}

      {phase === 'result' && result && (
        <section ref={resultRef} tabIndex={-1} className="ft-sheet is-result" role="dialog" aria-labelledby="ft-result-title">
          <div className="ft-head">
            <h2 id="ft-result-title">{result.rival === 'friend' ? localize(`${NAMES[result.winner ? 'beetle' : 'rabbit']} 승리!`, `${NAMES[result.winner ? 'beetle' : 'rabbit']} wins!`) : result.winner === 0 ? localize(`${NAMES[result.rival]}에게 이겼어요!`, `You beat ${NAMES[result.rival]}!`) : localize('태엽이 다 풀렸어요', 'Your spring has sprung')}</h2>
            <p>{result.winner === 0 || result.rival === 'friend' ? localize(`${result.shots}발 만에 이겼어요.${result.isRecord ? ' 지금까지 가장 빨라요!' : ''}`, `Won in ${result.shots} shots.${result.isRecord ? ' Your quickest yet!' : ''}`) : localize('지난번 쏜 자리가 점선으로 남아요. 조금씩 고쳐 쏴 봐요!', 'Your last shot leaves a dotted trail. Adjust a little each time!')}</p>
          </div>
          <div className="ft-actions">
            {nextRival && <TapButton className="ft-button is-primary" onTap={() => start(nextRival)}>{localize(`다음 상대: ${SHORT[nextRival]}`, `Next: ${SHORT[nextRival]}`)}</TapButton>}
            <TapButton className={`ft-button${nextRival ? '' : ' is-primary'}`} onTap={() => start(result.rival, result.rival === 'friend' ? 1 - result.winner : 0)}>{localize('다시 하기', 'Play again')}</TapButton>
          </div>
          <div className="ft-actions is-quiet">
            <TapButton className="ft-button" onTap={toMenu}>{localize('상대 고르기', 'Change rival')}</TapButton>
            <Link className="ft-button" to="/">{localize('그만하기', 'Quit')}</Link>
          </div>
        </section>
      )}

      <TapButton className="ft-sound" onTap={toggleSound} aria-pressed={!save.muted} aria-label={localize('소리', 'Sound')}><SpeakerIcon muted={save.muted} /></TapButton>
    </div>
  )
}
