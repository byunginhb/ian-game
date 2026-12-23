import { localize } from '../lib/locale.js'
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { AmmoControls, ArenaStage, LifeBar } from '../components/HideAndBoomStage'
import { battleArt } from '../lib/hideAndBoomArt'
import { gameClock } from '../lib/gameClock'
import { ARENAS, MODES, actInBattle, advanceBattle, battleMedals, startBattle } from '../lib/hideAndBoom'
import { createBattleAudio } from '../lib/hideAndBoomAudio'
import './HideAndBoom.css'

const RECORDS = 'ian-hide-and-boom-medals-v1'
const MUTE = 'ian-hide-and-boom-muted'
const levelKey = (mode, arena) => `${mode}-${arena.id}`

function readRecords() {
  try {
    const records = JSON.parse(localStorage.getItem(RECORDS) ?? '{}')
    return records && typeof records === 'object' && !Array.isArray(records) ? records : {}
  } catch {
    return {}
  }
}

function readMuted() {
  try { return localStorage.getItem(MUTE) === 'yes' } catch { return false }
}

function medalsFor(records, mode, arena) {
  return Math.min(3, Math.max(0, Math.trunc(Number(records[levelKey(mode, arena)]) || 0)))
}

function Stars({ count, className = '' }) {
  return (
    <span className={`hb-stars ${className}`} aria-label={localize(`별 ${count}개`, `Star ${count}`)}>
      {[1, 2, 3].map((star) => <span aria-hidden="true" key={star} className={star <= count ? 'is-earned' : ''}>★</span>)}
    </span>
  )
}

function SoundButton({ muted, onToggle }) {
  return <button type="button" className="hb-sound" onClick={onToggle} aria-pressed={!muted} aria-label={localize("게임 소리", "Sound")}>
    <span aria-hidden="true">{muted ? '♪̸' : '♪'}</span><span>{localize("소리", "Sound")} {muted ? localize('끔', "Off") : localize('켬', "On")}</span>
  </button>
}

function Lobby({ mode, setMode, arena, setArena, start, records, assetsReady, sound }) {
  return (
    <div className="hb-lobby">
      <div className="hb-lobby-hero" style={{ '--poster': `url("${battleArt['battle-poster'] ?? battleArt.ice}")` }}>
        <div className="hb-hero-copy">
          <div className="hb-hero-top"><span>{localize("이안의 엄폐 액션", "Ian’s cover battle")}</span>{sound}</div>
          <h1>{localize("숨어서", "Hide and")} <em>{localize("쾅", "Boom")}<span>!</span></em></h1>
          <p>{localize("엄폐물 뒤에서 별 폭탄을 던져요.", "Throw star bombs from cover.")}<br />{' '}{localize("뿔투성이가 노리면 다른 자리로 옮겨요!", "Move when Horns takes aim!")}</p>
          <fieldset className="hb-modes">
            <legend>{localize("난이도", "Difficulty")}</legend>
            {Object.entries(MODES).map(([id, item]) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
              <strong>{item.name}</strong><span>{id === 'child' ? localize('여유 있게', "Relaxed") : localize('더 빠르게', "Faster")}</span>
            </button>)}
          </fieldset>
        </div>
      </div>
      <div className="hb-lobby-bottom">
        <div className="hb-map-head"><h2>{localize("전장 선택", "Choose arena")}</h2><span>{ARENAS.filter((item) => medalsFor(records, mode, item) > 0).length} / {ARENAS.length} {localize("격파", "cleared")}</span></div>
        <div className="hb-map" role="group" aria-label={localize("전장 선택", "Choose arena")}>
          {ARENAS.map((item) => <button type="button" key={item.id} aria-pressed={item.id === arena.id} onClick={() => setArena(item)}
            aria-label={item.name} aria-description={localize(`별 ${medalsFor(records, mode, item)}개`, `Star ${medalsFor(records, mode, item)}`)}
            style={{ '--map-art': `url("${battleArt[item.id]}")`, '--map-accent': item.accent }}>
            <span className="hb-map-name"><span aria-hidden="true">{item.icon}</span>{item.name}</span>
            <Stars count={medalsFor(records, mode, item)} />
          </button>)}
        </div>
        <div className="hb-lobby-actions">
          <p>{arena.hint}</p>
          <button type="button" className="hb-primary" onClick={start} disabled={!assetsReady}>{assetsReady ? localize('전투 시작', "Start battle") : localize('전장 준비 중…', "Loading arena…")} <span aria-hidden="true">→</span></button>
        </div>
      </div>
    </div>
  )
}

function Debrief({ battle, onRetry, onNext, onMenu }) {
  const { arena, phase, stats, player, maxPlayer } = battle
  const won = phase === 'won'
  const next = ARENAS[ARENAS.indexOf(arena) + 1]
  return (
    <section className="hb-debrief" aria-labelledby="hb-debrief-title" style={{ '--arena-art': `url("${battleArt[arena.id]}")` }}>
      <div className="hb-debrief-card">
        <div className="hb-debrief-art" aria-hidden="true"><img src={battleArt.moongchi} alt="" /><span>{won ? '✦' : '↻'}</span><img src={battleArt.bori} alt="" /></div>
        <h1 id="hb-debrief-title">{won && !next ? localize('협곡의 뿔투성이 격파!', "Canyon cleared!") : won ? localize(`${arena.name} 격파!`, `${arena.name} cleared!`) : localize('다시 도전해 볼까요?', "Try again?")}</h1>
        {won ? <Stars className="hb-debrief-stars" count={battleMedals(battle)} /> : <p>{localize("붉게 표시된 자리에서 벗어나거나, 튼튼한 엄폐물 뒤에 숨어요.", "Leave the red target or hide behind strong cover.")}</p>}
        <dl>
          <div><dt>{localize("남은 에너지", "Energy left")}</dt><dd>{player} / {maxPlayer}</dd></div>
          <div><dt>{localize("막거나 피한 공격", "Blocked or dodged")}</dt><dd>{stats.blocks + stats.dodges}{localize("회", "")}</dd></div>
          <div><dt>{localize("왕폭탄 명중", "Mega hits")}</dt><dd>{stats.powerHits}{localize("회", "")}</dd></div>
        </dl>
        <div className="hb-debrief-actions">
          <button type="button" className="hb-secondary" onClick={onMenu}>{localize("전장 선택", "Choose arena")}</button>
          <button type="button" className={won && next ? 'hb-secondary' : 'hb-primary'} onClick={onRetry}>{localize("재도전", "Retry")}</button>
          {won && next && <button type="button" className="hb-primary" onClick={() => onNext(next)}>{localize("다음 전장 →", "Next arena →")}</button>}
        </div>
      </div>
    </section>
  )
}

function reducer(battle, action) {
  if (action.type === 'start') return startBattle(action.arena, action.mode, action.now)
  if (action.type === 'menu') return null
  if (!battle) return battle
  return action.type === 'tick' ? advanceBattle(battle, action.now) : actInBattle(battle, action)
}

const soundForEffect = {
  bossHit: 'boom', critical: 'boom', powerHit: 'bigBoom', block: 'block',
  break: 'break', rebuild: 'rebuild', hurt: 'hurt',
}

function useBattleSound(battle, audio, muted) {
  const lastSerial = useRef(0)
  const lastAttack = useRef(null)
  const currentPhase = useRef(null)
  useEffect(() => {
    if (!battle) return
    if (battle.serial < lastSerial.current) lastSerial.current = 0
    const fresh = battle.effects.filter((item) => item.id > lastSerial.current)
    lastSerial.current = battle.serial
    if (!muted) {
      if (battle.attack && battle.attack.id !== lastAttack.current) audio.play('warning')
      if (battle.phase !== 'fight' && battle.phase !== currentPhase.current) audio.play(battle.phase)
      else {
        const cues = new Set(fresh.map((item) => item.kind === 'throw'
          ? (item.amount ? 'power' : 'throw') : soundForEffect[item.kind]).filter(Boolean))
        for (const cue of cues) audio.play(cue)
      }
    }
    lastAttack.current = battle.attack?.id ?? null
    currentPhase.current = battle.phase
  }, [audio, battle, muted])
}

export default function HideAndBoom() {
  const [mode, setMode] = useState('child')
  const [arena, setArena] = useState(ARENAS[0])
  const [assetsReady, setAssetsReady] = useState(false)
  const [muted, setMuted] = useState(readMuted)
  const [records, setRecords] = useState(readRecords)
  const [audio] = useState(createBattleAudio)
  const [battle, dispatch] = useReducer(reducer, null)
  const [debrief, setDebrief] = useState(false)
  const stage = useRef(null)
  const phase = battle?.phase

  useEffect(() => {
    let active = true
    Promise.allSettled(Object.values(battleArt).map((url) => {
      const asset = new Image()
      asset.src = url
      return asset.decode()
    })).then(() => { if (active) setAssetsReady(true) })
    return () => { active = false }
  }, [])

  useEffect(() => () => audio.close(), [audio])
  useBattleSound(battle, audio, muted)

  useEffect(() => {
    if (phase !== 'fight') {
      if (!phase) return
      const timer = gameClock.setTimeout(() => setDebrief(true), 760)
      return () => gameClock.clearTimeout(timer)
    }
    stage.current?.focus({ preventScroll: true })
    const timer = gameClock.setInterval(() => dispatch({ type: 'tick', now: gameClock.now() }), 34)
    return () => gameClock.clearInterval(timer)
  }, [phase])

  const start = (next = arena) => {
    if (!muted) {
      void audio.unlock()
      audio.play('enter')
    }
    setArena(next)
    setDebrief(false)
    dispatch({ type: 'start', mode, arena: next, now: gameClock.now() })
  }

  useEffect(() => {
    if (battle?.phase !== 'won') return
    const count = battleMedals(battle)
    const saved = { ...records, ...readRecords() }
    if (medalsFor(saved, mode, battle.arena) >= count) return
    const updated = { ...saved, [levelKey(mode, battle.arena)]: count }
    try { localStorage.setItem(RECORDS, JSON.stringify(updated)) } catch { /* Session medals still appear. */ }
    const record = gameClock.setTimeout(() => setRecords(updated), 1)
    return () => gameClock.clearTimeout(record)
  }, [battle, mode, records])

  const act = useCallback((type, lane) => {
    if (!gameClock.isPaused()) dispatch({ type, lane, now: gameClock.now() })
  }, [])

  const move = useCallback((lane) => {
    if (battle?.phase !== 'fight' || battle.travel || battle.lane === lane || gameClock.isPaused()) return
    if (!muted) audio.play(battle.arena.id === 'ice' ? 'slide' : 'move')
    act('move', lane)
  }, [act, audio, battle, muted])

  useEffect(() => {
    if (phase !== 'fight') return
    const keydown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('.session-toolbar, .session-pause')) return
      const { key } = event
      if (['1', '2', '3'].includes(key)) move(Number(key) - 1)
      else if (key === 'ArrowLeft' || key === 'ArrowRight') {
        const lane = battle.lane + (key === 'ArrowLeft' ? -1 : 1)
        if (lane >= 0 && lane < 3) move(lane)
      } else if (event.code === 'Space' && !event.target.closest?.('button, a')) act('throw')
      else if (key.toLowerCase() === 'x') act('power')
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [act, battle, move, phase])

  const sound = <SoundButton muted={muted} onToggle={() => {
    if (muted) void audio.unlock()
    setMuted(!muted)
    try { localStorage.setItem(MUTE, muted ? 'no' : 'yes') } catch { /* Optional convenience. */ }
  }} />

  return (
    <main className="hb-container" style={{ '--arena-accent': arena.accent, '--arena-base': arena.base }}>
      {!battle ? <Lobby mode={mode} setMode={setMode} arena={arena} setArena={setArena} records={records}
        assetsReady={assetsReady} start={() => start()} sound={sound} />
        : debrief ? <Debrief battle={battle} onRetry={() => start()} onNext={start} onMenu={() => dispatch({ type: 'menu' })} />
          : <div className="hb-battle">
            <header className="hb-battle-head">
              <div className="hb-battle-name"><span aria-hidden="true">{arena.icon}</span><h1>{arena.name}</h1></div>
              <LifeBar label={localize("뭉치와 보리", "Munch & Bori")} current={battle.player} max={battle.maxPlayer} />
              {sound}
            </header>
            <ArenaStage battle={battle} onMove={move} stageRef={stage} />
            <AmmoControls battle={battle} onThrow={() => act('throw')} onPower={() => act('power')} />
          </div>}
    </main>
  )
}
