import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { keyOf } from '../lib/keys'
import { localize } from '../lib/locale.js'
import { createNoirAudio } from '../lib/noirAudio'
import { portrait } from '../lib/noirProps'
import { bossOf, FINALE, lampCost, LAMP_MAX, MAX_HP, MAX_LEVEL, MONSTERS, NEW_AT, parseNoir, planWave, powerCost, REELS, sellPrice, SLOTS, speedCost, WEAPONS } from '../lib/noirRules'
import { createNoirStage } from '../lib/noirStage'
import './MonsterDefense.css'

const LS_HIGH_WAVE = 'monsterDefenseH_highWave'
const CARD_MS = 3000
const readOld = () => { try { const value = Number(localStorage.getItem(LS_HIGH_WAVE)); return Number.isInteger(value) ? value : 0 } catch { return 0 } }
const parse = (raw) => parseNoir(raw, readOld())
const slotName = (index) => {
  const row = [localize('아래', 'low'), localize('가운데', 'middle'), localize('위', 'top')][index % 3]
  return index < 3 ? localize(`왼쪽 ${row}`, `Left ${row}`) : localize(`오른쪽 ${row}`, `Right ${row}`)
}
const look = ({ battle }) => ({ hp: battle.hp, gold: battle.gold, wave: battle.wave, phase: battle.phase, charge: Math.floor(battle.charge), lamp: battle.lamp, wait: Math.ceil(battle.wait), slots: battle.slots.map((slot) => slot && { ...slot }) })
const same = (a, b) => a.hp === b.hp && a.gold === b.gold && a.wave === b.wave && a.phase === b.phase && a.charge === b.charge && a.lamp === b.lamp && a.wait === b.wait && a.slots.every((slot, i) => slot?.kind === b.slots[i]?.kind && slot?.power === b.slots[i]?.power && slot?.speed === b.slots[i]?.speed)

/** 무성영화의 자막 카드 */
function TitleCard({ small, title, children, onClose, star }) {
  return (
    <div className="md-card" role="status" onPointerDown={onClose}>
      <svg className="md-flourish" viewBox="0 0 200 16" aria-hidden="true"><path d="M4 8h62M134 8h62M78 8c6-10 16-6 13 1s-13 4-8-3M122 8c-6-10-16-6-13 1s13 4 8-3M100 3l4 5-4 5-4-5z" /></svg>
      {star && <img className="md-star" src={portrait(star)} alt="" />}
      <div className="md-words">{small && <p className="md-scene">{small}</p>}<h2>{title}</h2>{children}</div>
    </div>
  )
}

/** 다른 손가락으로 등불을 끄는 동안에도 눌리는 단추. 그럴 때 휴대폰은 click을 만들지 않으므로 손을 떼는 순간 실행한다. */
function Press({ onPress, ...rest }) {
  const down = useRef(null)
  return (
    <button {...rest}
      onPointerDown={(event) => { if (event.button === 0) down.current = event.pointerId }}
      onPointerUp={(event) => {
        if (event.pointerId !== down.current) return
        down.current = null
        const box = event.currentTarget.getBoundingClientRect()
        if (!rest.disabled && !gameClock.isPaused() && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) onPress()
      }}
      onPointerCancel={() => { down.current = null }}
      onClick={(event) => { if (event.detail === 0) onPress() }} />
  )
}

function Levels({ value, max }) {
  return <span className="md-levels" aria-hidden="true">{Array.from({ length: max }, (_, i) => <i key={i} className={i < value ? 'is-on' : ''} />)}</span>
}

export default function MonsterDefense() {
  const [phase, setPhase] = useState('menu')
  const [hud, setHud] = useState(null)
  const [picked, setPicked] = useState(null)
  const [card, setCard] = useState(null)
  const [result, setResult] = useState(null)
  const [spots, setSpots] = useState([])
  const [reel, setReel] = useState(null)
  const containerRef = useRef(null), fieldRef = useRef(null), pointer = useRef(null), held = useRef(new Set()), cardTimer = useRef(null), startBest = useRef(0)
  useTouchLock(containerRef)

  const refresh = () => { const next = look(stageRef.current.game()); setHud((old) => (old && same(old, next) ? old : next)) }
  const showCard = (next, stay) => {
    gameClock.clearTimeout(cardTimer.current); setCard(next)
    if (next && !stay) cardTimer.current = gameClock.setTimeout(() => setCard(null), CARD_MS)
  }
  const sceneCard = (wave) => {
    const boss = bossOf(wave), kind = boss ?? NEW_AT[wave], info = MONSTERS[kind], opens = (wave - 1) % 5 === 0 && REELS.find((one) => one.wave === wave)
    showCard({ small: localize(`제${wave}장면`, `Scene ${wave}`), title: info ? info.name : opens ? opens.name : localize('그림자가 몰려온다', 'The shadows gather'), text: info?.hint ?? localize('무기를 고치고 등불을 채워 두세요.', 'Ready your weapons and trim the lamp.'), star: kind ?? planWave(wave)[0].kind })
  }

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-noir-v1', parse, createStage: createNoirStage, createAudio: createNoirAudio,
    onEvent(event) {
      if (phase !== 'playing') return
      if (event.type === 'fell') play(MONSTERS[event.kind].boss ? 'triumph' : 'fell')
      else if (['beat', 'boss', 'shot', 'hit', 'zap', 'bite', 'flash'].includes(event.type)) play(event.type, event)
      if (event.type === 'bite') navigator.vibrate?.(40)
      if (event.type === 'wave') {
        play('wave'); setCard((old) => (old ? null : old))
        // 도달한 장면은 그 자리에서 남긴다.
        const { best, reel: open } = saveRef.current, reached = Math.min(3, Math.floor((event.wave - 1) / 5))
        if (event.wave > best || reached > open) keep({ best: Math.max(best, event.wave), reel: Math.max(open, reached) })
      }
      if (event.type === 'cleared') {
        if (event.finale) {
          stageRef.current.game().battle.wait = Infinity
          keep({ ended: true, best: Math.max(saveRef.current.best, event.wave) }); setPicked(null); showCard(null); setPhase('finale'); play('finale')
        } else { play('cleared'); sceneCard(event.wave + 1) }
      }
      if (event.type === 'over') {
        keep({ best: Math.max(saveRef.current.best, event.wave) })
        setResult({ wave: event.wave, kills: event.kills, record: startBest.current > 0 && event.wave > startBest.current })
        setPicked(null); showCard(null); setPhase('over'); play('over')
      }
      if (event.type !== 'beat') refresh()
    },
  })

  // 전화나 앱 전환 뒤에는 소리가 잠들어 있다. 손을 뗄 때마다(위 onPointerUpCapture) 깨운다.
  const chosen = Math.min(save.reel, reel ?? save.reel)
  const start = () => {
    unlock(); startBest.current = saveRef.current.best; held.current.clear(); pointer.current = null
    stageRef.current.start(chosen); stageRef.current.setSpeed(saveRef.current.speed)
    setResult(null); setPicked(null); setPhase('playing'); refresh(); sceneCard(REELS[chosen].wave)
  }
  const toMenu = () => { stageRef.current.demo(); showCard(null); setPicked(null); setPhase('menu') }
  const encore = () => { stageRef.current.game().battle.wait = 9; setPhase('playing'); refresh(); sceneCard(FINALE + 1) }

  const act = (sound, done) => { play(done ? sound : 'no'); refresh(); return done }
  const pick = (index) => { unlock(); showCard(null); setPicked((old) => (old === index ? null : index)) }
  const buy = (kind) => act('build', stageRef.current.game().buy(picked, kind))
  const upgrade = (track) => act('better', stageRef.current.game().upgrade(picked, track))
  const sell = () => { act('sell', stageRef.current.game().sell(picked)); setPicked(null) }
  const brighten = () => act('better', stageRef.current.game().brighten())
  const flash = () => { stageRef.current.game().flash(); refresh() }
  const changeSpeed = () => { const speed = save.speed % 3 + 1; keep({ speed }); stageRef.current.setSpeed(speed) }

  useEffect(() => { stageRef.current?.pick(picked) }, [picked, stageRef])
  // 남은 힘과 돈은 사건이 없을 때도 조금씩 바뀐다(등불로 태우기, 다음 장면까지 남은 시간).
  useEffect(() => {
    if (phase !== 'playing') return
    const timer = gameClock.setInterval(() => { const next = look(stageRef.current.game()); setHud((old) => (old && same(old, next) ? old : next)) }, 200)
    return () => gameClock.clearInterval(timer)
  }, [phase, stageRef])
  useEffect(() => () => gameClock.clearTimeout(cardTimer.current), [])

  useEffect(() => {
    const measure = () => { if (stageRef.current && hostRef.current?.clientWidth) setSpots(SLOTS.map((_, i) => stageRef.current.slotAt(i))) }
    const observer = new ResizeObserver(() => { measure(); window.setTimeout(measure, 160) })
    observer.observe(hostRef.current); measure()
    // 아이폰이 손가락 움직임을 화면 스크롤로 가져가지 못하게 한다.
    const field = fieldRef.current, hold = (event) => event.preventDefault()
    field.addEventListener('touchstart', hold, { passive: false }); field.addEventListener('touchmove', hold, { passive: false })
    return () => { observer.disconnect(); field.removeEventListener('touchstart', hold); field.removeEventListener('touchmove', hold) }
  }, [hostRef, stageRef])

  const aimAt = (event) => { const box = hostRef.current.getBoundingClientRect(); stageRef.current.aimAt(event.clientX - box.left, event.clientY - box.top) }
  const onDown = (event) => {
    if (phase !== 'playing' || event.button !== 0 || pointer.current !== null || gameClock.isPaused()) return
    pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId)
    unlock(); setPicked(null); aimAt(event)
  }
  const onMove = (event) => { if (event.pointerId === pointer.current && !gameClock.isPaused()) aimAt(event) }
  const onUp = (event) => { if (event.pointerId === pointer.current) pointer.current = null }

  useEffect(() => {
    const keys = held.current
    let frame = null, last = null
    const loop = (now) => {
      frame = gameClock.requestAnimationFrame(loop)
      const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000), way = Number(keys.has('ArrowRight') || keys.has('d')) - Number(keys.has('ArrowLeft') || keys.has('a'))
      last = now
      if (way && phase === 'playing') stageRef.current?.sweep(way * 2.1 * dt)
    }
    const onKeyDown = (event) => {
      if (phase !== 'playing') return
      const key = keyOf(event)
      if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(key)) { event.preventDefault(); keys.add(key) }
      else if (event.repeat) return
      else if (/^[1-6]$/.test(key)) { showCard(null); setPicked((old) => (old === key - 1 ? null : key - 1)) }
      else if (key === ' ') { event.preventDefault(); stageRef.current.game().flash() }
      else if (key === 'Enter') { showCard(null); stageRef.current.game().begin() }
      else if (key === 'Escape') setPicked(null)
    }
    const onKeyUp = (event) => keys.delete(keyOf(event))
    const drop = () => { keys.clear(); pointer.current = null }
    frame = gameClock.requestAnimationFrame(loop)
    window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp); window.addEventListener('blur', drop)
    return () => { gameClock.cancelAnimationFrame(frame); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', drop) }
  }, [phase, stageRef])

  const playing = phase === 'playing' && hud, slot = playing && picked !== null ? hud.slots[picked] : null, armed = playing && hud.slots.some(Boolean)

  return (
    <div ref={containerRef} className="md-container" data-phase={phase} onPointerUpCapture={unlock} onKeyDownCapture={unlock}>
      <header className="md-top">
        {phase === 'menu'
          ? <h1>{localize('몬스터 디펜스', 'Monster Defense')}</h1>
          : hud && (
            <div className="md-hud">
              <p className="md-scene-no">{phase === 'finale' ? localize(`제${FINALE}장면`, `Scene ${FINALE}`) : localize(`제${hud.wave}장면`, `Scene ${hud.wave}`)}</p>
              <p className="md-hp" data-low={hud.hp <= 6 || undefined}><svg viewBox="0 0 14 18" aria-hidden="true"><path d="M1 17V7a6 6 0 0 1 12 0v10zM7 2v15M1 10h12" /></svg><span className="md-sr">{localize('망루의 남은 힘', 'Tower strength')} </span>{hud.hp}/{MAX_HP}</p>
              <p className="md-gold">{hud.gold.toLocaleString()} G</p>
            </div>
          )}
        <div className="md-tools">
          {phase !== 'menu' && <Press className="md-icon" onPress={changeSpeed} aria-label={localize(`게임 속도 ${save.speed}배. 눌러서 변경`, `Speed ${save.speed}×. Tap to change`)}>{save.speed}×</Press>}
          <SoundButton className="md-icon" muted={save.muted} onToggle={toggleSound} />
        </div>
      </header>

      <div className="md-film">
        <div ref={hostRef} className="md-screen">
          <canvas ref={canvasRef} aria-hidden="true" />
          <div ref={fieldRef} className="md-field" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          {playing && !card && spots.map((spot, i) => (
            <Press key={i} className={`md-slot ${hud.slots[i] ? 'md-slot-filled' : 'md-slot-empty'}${picked === i ? ' is-picked' : ''}`} style={{ left: spot.x, top: spot.y }} aria-pressed={picked === i} data-keep-focus
              aria-label={`${slotName(i)}: ${hud.slots[i] ? WEAPONS[hud.slots[i].kind].name : localize('빈 발판', 'Empty')}`} onPress={() => pick(i)}>{!hud.slots[i] && <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14M3 10h14" /></svg>}</Press>
          ))}
        </div>
        {playing && card && <TitleCard small={card.small} title={card.title} star={card.star} onClose={() => showCard(null)}><p>{card.text}</p></TitleCard>}
        {phase === 'finale' && <TitleCard small={localize('스무 장면을 모두 지켜 냈어요', 'All twenty scenes survived')} title={localize('끝', 'The End')} star="cat"><p>{localize('그림자들은 새가 되어 날아갔고, 등불은 아침까지 꺼지지 않았답니다.', 'The shadows flew off as birds, and the lamp burned until morning.')}</p></TitleCard>}
        {phase === 'over' && result && <TitleCard small={localize(`제${result.wave}장면에서 등불이 꺼졌어요`, `The lamp went out in scene ${result.wave}`)} title={result.record ? localize('새 최고 기록!', 'New record!') : localize('막이 내렸습니다', 'Curtain')}><p>{localize(`그림자 ${result.kills}마리를 새로 돌려보냈어요. 최고 기록은 제${save.best}장면이에요.`, `You turned ${result.kills} shadows into birds. Your best is scene ${save.best}.`)}</p></TitleCard>}
      </div>

      <div className="md-panel">
        {phase === 'menu' && (
          <section className="md-menu">
            <p className="md-lead">{localize('손가락으로 등불을 비추면 그림자들이 느려지고 약해져요. 망루에 무기를 올려 아침까지 버텨요!', 'Drag to aim the lamp: light slows and weakens the shadows. Arm the tower and hold until morning!')}</p>
            {save.reel > 0 && (
              <div className="md-reels" role="group" aria-label={localize('막 고르기', 'Choose a reel')}>
                {REELS.map((one, i) => <button key={i} disabled={i > save.reel} aria-pressed={i === chosen} onClick={() => setReel(i)}><b>{localize(`${i + 1}막`, `Reel ${i + 1}`)}</b><span>{one.name}</span></button>)}
              </div>
            )}
            <div className="md-row">
              <button className="md-button is-primary" onClick={start}>{localize('수비 시작', 'Defend')}</button>
              {save.best > 0 && <p className="md-best">{localize('최고 기록', 'Best')}<b>{localize(`제${save.best}장면`, `Scene ${save.best}`)}</b></p>}
            </div>
          </section>
        )}

        {playing && picked === null && (
          <section className="md-kit">
            <p className="md-caption">{hud.phase === 'card'
              ? armed ? localize(`${Math.min(99, hud.wait)}초 뒤에 그림자가 와요`, `Shadows in ${Math.min(99, hud.wait)}s`) : localize('반짝이는 발판을 눌러 무기를 올려요', 'Tap a glowing platform to add a weapon')
              : localize('화면을 문질러 등불을 비춰요', 'Drag on the picture to aim the lamp')}</p>
            <div className="md-row">
              {hud.phase === 'card' && armed
                ? <Press className="md-button" onPress={() => { showCard(null); stageRef.current.game().begin() }}>{localize('바로 시작', 'Start now')}</Press>
                : <Press className="md-button md-flash" disabled={hud.charge < 100 || hud.phase !== 'wave'} onPress={flash} style={{ '--charge': `${hud.charge}%` }}><span>{localize('번쩍 섬광', 'Big flash')}</span><small>{hud.charge < 100 ? `${hud.charge}%` : localize('지금!', 'Now!')}</small></Press>}
              <Press className="md-button" disabled={hud.lamp >= LAMP_MAX || hud.gold < lampCost(hud.lamp)} onPress={brighten}><span>{localize('등불 밝히기', 'Brighter lamp')}<Levels value={hud.lamp} max={LAMP_MAX} /></span><small>{hud.lamp >= LAMP_MAX ? localize('최고', 'Max') : `${lampCost(hud.lamp)} G`}</small></Press>
            </div>
          </section>
        )}

        {playing && picked !== null && !slot && (
          <section className="md-shop" aria-label={localize('무기 올리기', 'Add a weapon')}>
            <div className="md-shelf">
              {Object.entries(WEAPONS).map(([kind, info]) => (
                <Press key={kind} className="md-ware" disabled={hud.gold < info.cost} onPress={() => buy(kind)}><img src={portrait(kind, 1, 0)} alt="" /><b>{info.name}</b><small>{info.hint}</small><span>{info.cost} G</span></Press>
              ))}
            </div>
            <Press className="md-icon md-close" onPress={() => setPicked(null)} aria-label={localize('무기 메뉴 닫기', 'Close weapon menu')}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg></Press>
          </section>
        )}

        {slot && (
          <section className="md-shop is-upgrade" aria-label={localize('무기 고치기', 'Upgrade weapon')}>
            <div className="md-now"><img src={portrait(slot.kind, slot.power, slot.speed)} alt="" /><b>{WEAPONS[slot.kind].name}</b></div>
            <div className="md-tracks">
              {[['speed', localize('더 빠르게', 'Faster'), speedCost(slot)], ['power', localize('더 세게', 'Stronger'), powerCost(slot)]].map(([track, name, cost]) => (
                <Press key={track} className="md-button" disabled={slot[track] >= MAX_LEVEL || hud.gold < cost} onPress={() => upgrade(track)}><span>{name}<Levels value={slot[track]} max={MAX_LEVEL} /></span><small>{slot[track] >= MAX_LEVEL ? localize('최고', 'Max') : `${cost} G`}</small></Press>
              ))}
              <Press className="md-button is-quiet" onPress={sell}><span>{localize('내리기', 'Remove')}</span><small>+{sellPrice(slot)} G</small></Press>
            </div>
            <Press className="md-icon md-close" onPress={() => setPicked(null)} aria-label={localize('무기 메뉴 닫기', 'Close weapon menu')}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg></Press>
          </section>
        )}

        {(phase === 'over' || phase === 'finale') && (
          <section className="md-menu">
            <div className="md-row">
              {phase === 'finale' ? <button className="md-button is-primary" onClick={encore}>{localize('앙코르 상영', 'Encore')}</button> : <button className="md-button is-primary" onClick={start}>{localize('다시 수비', 'Retry')}</button>}
              <button className="md-button" onClick={toMenu}>{localize('처음으로', 'Menu')}</button>
              <Link className="md-button" to="/">{localize('게임 목록', 'Games')}</Link>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
