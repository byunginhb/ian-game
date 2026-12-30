import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { readOldBest, useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { createClayAudio } from '../lib/clayAudio'
import { bakeClayGrain, bakeClayText, CLAY_FONT } from '../lib/clayImage'
import { MAX_LEVEL, parseSave, TOWER_ORDER, TOWERS, WAVES } from '../lib/clayRules'
import { createClayStage } from '../lib/clayStage'
import { gameClock } from '../lib/gameClock'
import { keyOf } from '../lib/keys'
import { localize } from '../lib/locale.js'
import './TowerDefense.css'

const SAVE_KEY = 'ian-clay-v1'
const parse = (raw) => ({ best: Math.max(parseSave(raw).best, readOldBest('tower-defense-best')) })
/** 옛 게임에서 소리를 꺼 두었다면 그대로 이어받는다. */
function adoptOldMute() {
  try { if (!localStorage.getItem(SAVE_KEY) && localStorage.getItem('td-muted') === '1') localStorage.setItem(SAVE_KEY, '{"muted":true}') } catch { /* 저장을 못 쓰면 소리를 켠 채로 논다. */ }
}
const SKILLS = {
  meteor: { name: localize('운석', 'Meteor'), key: 'Q' }, freeze: { name: localize('얼음', 'Freeze'), key: 'W' },
  confuse: { name: localize('빙글빙글', 'Dizzy'), key: 'E' }, thunder: { name: localize('번개', 'Thunder'), key: 'R' },
}
const SUNNY = ['#e8562a', '#f2b632', '#6fa23a', '#3f9bd0', '#e5558f', '#8a5cc4']
const BLANK = { phase: 'menu', gold: 75, lives: 10, score: 0, wave: 1, streak: 0, built: 0, timer: 0, selected: null, aiming: false, speed: 1, ready: {}, tower: null }
const number = (value) => value.toLocaleString('en-US')

/** 점토로 빚은 글씨. 화면 낭독기는 원래 글을 읽는다. */
function ClayText({ text, size, colors = SUNNY, className = '' }) {
  const ref = useRef(null), tints = colors.join()
  useEffect(() => {
    let alive = true
    const paint = () => {
      if (!alive || !ref.current) return
      const baked = bakeClayText(text, { size, colors: tints.split(',') }), canvas = ref.current
      canvas.width = baked.width; canvas.height = baked.height
      canvas.getContext('2d').drawImage(baked, 0, 0)
    }
    paint()
    // 글꼴이 늦게 오면 도착할 때 다시 빚는다.
    document.fonts?.addEventListener('loadingdone', paint)
    document.fonts?.load(`${size}px ${CLAY_FONT}`, text).then(paint, () => {})
    return () => { alive = false; document.fonts?.removeEventListener('loadingdone', paint) }
  }, [text, size, tints])
  return <span className={`td-clay ${className}`}><canvas ref={ref} aria-hidden="true" /><span className="td-read">{text}</span></span>
}

function Stat({ icon, label, value, name }) {
  return <p className={`td-stat is-${name}`}><img src={icon} alt="" /><span className="td-read">{label} </span><b>{value}</b></p>
}

/** 다음 장면을 알리는 촬영 딱따기 */
function Slate({ wave, timer, icons, clapped }) {
  let bosses = WAVES.slice(0, wave - 1).reduce((sum, item) => sum + item.groups.filter(([type]) => type === 'boss').length, 0)
  return (
    <div className={`td-slate${clapped ? ' is-clapped' : ''}`} role="status">
      <i className="td-slate-arm" aria-hidden="true" /><i className="td-slate-jaw" aria-hidden="true" />
      <div className="td-slate-board">
        <p><strong>{localize(`장면 ${wave}`, `Scene ${wave}`)}</strong><b aria-hidden="true">{clapped ? localize('액션!', 'Action!') : timer}</b></p>
        <ul>{WAVES[wave - 1].groups.map(([type, count]) => (
          <li key={type}><img src={type === 'boss' ? icons?.boss[Math.min(3, bosses++)] : icons?.jelly[type]} alt="" />{count}</li>
        ))}</ul>
      </div>
    </div>
  )
}

function Inspect({ tower, gold, icon, onUpgrade, onSell, onClose }) {
  const { name } = TOWERS[tower.key]
  return (
    <section className="td-inspect" aria-label={name}>
      <img src={icon} alt="" />
      <p><strong>{name}</strong><span>{localize(`${tower.level + 1}단계`, `Level ${tower.level + 1}`)}</span></p>
      <button className="td-button is-grow" disabled={tower.up === null || gold < tower.up} onClick={onUpgrade}>
        {tower.level === MAX_LEVEL ? localize('다 자랐어요', 'Fully grown') : <>{localize('키우기', 'Grow')}<b>{tower.up}</b></>}
      </button>
      <button className="td-button is-sell" onClick={onSell}>{localize('뭉치기', 'Squash')}<b>+{tower.sell}</b></button>
      <button className="td-button is-close" onClick={onClose} aria-label={localize('닫기', 'Close')}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></button>
    </section>
  )
}

function Result({ result, onRestart }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return (
    <div className="td-overlay is-result">
      <section ref={ref} tabIndex={-1} className="td-sheet" role="dialog" aria-labelledby="td-result">
        <h2 id="td-result">{result.won ? <ClayText text={localize('오케이, 컷!', 'That’s a wrap!')} size={60} /> : <ClayText text={localize('엔지!', 'Cut!')} size={78} colors={['#c9404a', '#e2762f']} />}</h2>
        <p>{result.won ? localize('스무 장면을 모두 찍었어요. 점토 마을이 무사해요!', 'All twenty scenes are done. The clay village is safe!') : localize(`장면 ${result.wave}에서 젤리몽이 마을에 들어왔어요.`, `The jellies reached the village in scene ${result.wave}.`)}</p>
        <p className="td-total"><strong>{number(result.score)}</strong>{localize('점', ' points')}</p>
        <p className="td-note">{result.isRecord ? localize('최고 기록이에요!', 'New best!') : localize(`최고 기록 ${number(result.best)}점`, `Best: ${number(result.best)}`)}</p>
        <div className="td-actions">
          <button className="td-button is-primary" onClick={onRestart}>{localize('다시 찍기', 'Shoot again')}</button>
          <Link className="td-button" to="/">{localize('그만하기', 'Quit')}</Link>
        </div>
      </section>
    </div>
  )
}

export default function TowerDefense() {
  useState(adoptOldMute)
  const [hud, setHud] = useState(BLANK), [icons, setIcons] = useState(null), [grain] = useState(bakeClayGrain), [broken, setBroken] = useState(false)
  const [boss, setBoss] = useState(null), [clapped, setClapped] = useState(null), [result, setResult] = useState(null)
  const containerRef = useRef(null), press = useRef(null)
  useTouchLock(containerRef)

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: SAVE_KEY, parse, createStage: createClayStage, createAudio: createClayAudio,
    onEvent(event) {
      if (event.type === 'hud') setHud(event)
      else if (event.type === 'shoot') play('shoot', event.tower.key)
      else if (event.type === 'kill') play(event.enemy.type === 'boss' ? 'bossDown' : 'kill', event.combo)
      else if (event.type === 'leak') { play('leak'); navigator.vibrate?.(60) } else if (event.type === 'impact') { play('impact'); navigator.vibrate?.(40) } else if (event.type === 'wave') {
        play('clap'); setClapped(event.wave); gameClock.setTimeout(() => setClapped(null), 650)
      } else if (event.type === 'boss') { play('boss'); setBoss({ name: event.name, id: event.enemy.id }); gameClock.setTimeout(() => setBoss(null), 2300) } else if (event.type === 'won' || event.type === 'lost') {
        const { score, wave } = stageRef.current.snapshot(), isRecord = score > saveRef.current.best
        if (isRecord) keep({ best: score })
        play(event.type); setBoss(null)
        setResult({ won: event.type === 'won', score, wave, isRecord, best: saveRef.current.best })
      }
    },
  })

  useEffect(() => {
    const stage = stageRef.current, host = hostRef.current
    if (stage.element) host.prepend(stage.element)
    // 단추 그림은 인형을 하나씩 찍어 만든다. 첫 화면을 먼저 보여 주고 찍는다.
    const timer = window.setTimeout(() => { if (stage.element) setIcons(stage.icons()); else setBroken(true) }, 0)
    return () => { window.clearTimeout(timer); stage.element?.remove(); stage.dispose() }
  }, [hostRef, stageRef])

  const live = hud.phase === 'intermission' || hud.phase === 'wave'
  const start = () => {
    gameClock.clearTimeouts(); unlock()
    setResult(null); setBoss(null); setClapped(null); press.current = null
    stageRef.current.start(); setHud(stageRef.current.snapshot()); play('clap')
  }
  const act = (cell) => {
    if (!cell) return
    const done = stageRef.current.act(cell)
    if (done) play(done)
  }
  const choose = (key) => { unlock(); stageRef.current.select(key); play('pick') }
  const upgrade = () => play(stageRef.current.upgrade() ? 'upgrade' : 'deny')
  const sell = () => { if (stageRef.current.sell()) play('sell') }
  const cast = (name) => {
    if (!stageRef.current.skill(name)) play('deny')
    else play(name === 'meteor' ? 'pick' : name)
  }

  const onKey = useEffectEvent((event) => {
    const stage = stageRef.current
    if (!stage || !['wave', 'intermission'].includes(stage.state.phase) || event.ctrlKey || event.metaKey || event.altKey) return
    const key = keyOf(event), tower = TOWER_ORDER[Number(key) - 1], skill = Object.keys(SKILLS).find((name) => SKILLS[name].key.toLowerCase() === key)
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key]
    if (move) { document.activeElement?.blur(); stage.move(...move) } // 고른 탑 단추에 포커스가 남으면 Enter가 단추를 다시 누른다.
    else if ([' ', 'Enter'].includes(key)) { if (!event.repeat && stage.ui.cursor) act(stage.ui.cursor) } else if (event.repeat) return
    else if (tower) choose(tower)
    else if (skill) cast(skill)
    else if (key === 'u') upgrade()
    else if (key === 'x') sell()
    else if (key === 'f') stage.toggleSpeed()
    else if (key === 'Escape') stage.cancel()
    else return
    event.preventDefault()
  })
  useEffect(() => {
    const listen = (event) => onKey(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  /* 누른 채 끌면 놓을 자리를 보여 주고, 떼면 그 자리에 놓는다. 두 번째 손가락은 무시한다. */
  const cellOf = (event) => { const box = hostRef.current.getBoundingClientRect(); return stageRef.current.pick(event.clientX - box.left, event.clientY - box.top) }
  const armed = () => stageRef.current.ui.selected || stageRef.current.ui.aiming
  const onDown = (event) => {
    if (!live || !event.isPrimary || event.button !== 0 || gameClock.isPaused()) return
    unlock(); press.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    if (armed()) stageRef.current.hover(cellOf(event))
  }
  const onMove = (event) => { if (live && armed() && event.isPrimary && (press.current === event.pointerId || event.pointerType === 'mouse')) stageRef.current.hover(cellOf(event)) }
  const onUp = (event) => {
    if (press.current !== event.pointerId) return
    press.current = null
    if (live && !gameClock.isPaused()) act(cellOf(event))
    if (event.pointerType !== 'mouse') stageRef.current.hover(null)
  }
  const onCancel = () => { press.current = null; stageRef.current.hover(null) }

  const title = localize('으악! 오지마', 'Tower Defense')
  return (
    <div ref={containerRef} className="td-container" data-phase={hud.phase} style={{ '--td-grain': `url(${grain})` }}>
      <div ref={hostRef} className="td-field" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onPointerLeave={(event) => { if (press.current === null && event.pointerType === 'mouse') stageRef.current?.hover(null) }}>
        <canvas ref={canvasRef} className="td-ink" aria-hidden="true" />
      </div>

      {hud.phase !== 'menu' && !broken && (
        <>
          <div className="td-hud">
            <Stat name="gold" icon={icons?.coin} label={localize('돈', 'Gold')} value={hud.gold} />
            <Stat name="lives" icon={icons?.heart} label={localize('목숨', 'Lives')} value={hud.lives} />
            <Stat name="score" icon={icons?.star} label={localize('점수', 'Score')} value={number(hud.score)} />
            <p className="td-scene">{localize('장면', 'Scene')} <b>{hud.wave}</b>/{WAVES.length}</p>
          </div>
          <div className="td-tools">
            <button className="td-button td-speed" aria-pressed={hud.speed === 2} aria-label={localize(`빠르기 ${hud.speed}배`, `Speed ${hud.speed}x`)} onClick={() => stageRef.current.toggleSpeed()}>×{hud.speed}</button>
            <SoundButton className="td-button td-sound" muted={save.muted} onToggle={toggleSound} />
          </div>
        </>
      )}
      {live && (
        <>
          <div className="td-skills" role="group" aria-label={localize('스킬', 'Skills')}>
            {Object.entries(SKILLS).map(([name, skill]) => {
              const wait = hud.ready[name] ?? 0
              return (
                <button key={name} className="td-button td-skill" data-skill={name} aria-pressed={name === 'meteor' ? hud.aiming : undefined} disabled={hud.phase !== 'wave' || wait > 0} onClick={() => cast(name)}
                  aria-label={wait > 0 ? localize(`${skill.name}, ${wait}초 뒤`, `${skill.name}, ready in ${wait}s`) : skill.name}>
                  <img src={icons?.[name]} alt="" />{wait > 0 && <em>{wait}</em>}
                </button>
              )
            })}
          </div>
          <div className="td-dock">
            {hud.tower ? <Inspect tower={hud.tower} gold={hud.gold} icon={icons?.tower[hud.tower.key][hud.tower.level]} onUpgrade={upgrade} onSell={sell} onClose={() => stageRef.current.cancel()} /> : (
              <div className="td-towers" role="group" aria-label={localize('탑 고르기', 'Choose a tower')}>
                {TOWER_ORDER.map((key) => {
                  const { name, about, levels } = TOWERS[key]
                  return (
                    <button key={key} className={`td-card${hud.gold < levels[0].cost ? ' is-poor' : ''}`} aria-pressed={hud.selected === key} onClick={() => choose(key)} title={about}>
                      <img src={icons?.tower[key][0]} alt="" /><span>{name}</span><b>{levels[0].cost}</b>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          {(hud.phase === 'intermission' || clapped) && <Slate wave={clapped ?? hud.wave} timer={hud.timer} icons={icons} clapped={Boolean(clapped)} />}
          {hud.aiming ? <p className="td-guide">{localize('운석을 떨어뜨릴 곳을 눌러요', 'Tap where the meteor should land')}</p>
            : hud.selected ? <p className="td-guide">{TOWERS[hud.selected].about}</p>
              : hud.built === 0 && hud.phase === 'wave' && <p className="td-guide">{localize('탑을 고르고 풀밭을 눌러 세워요', 'Pick a tower, then tap the grass')}</p>}
          {boss && <div key={boss.id} className="td-boss" role="status"><ClayText text={localize(`${boss.name} 등장!`, `${boss.name}!`)} size={58} colors={['#c9404a', '#8a5cc4']} /></div>}
        </>
      )}

      {broken && <div className="td-overlay"><section className="td-sheet"><h1>{title}</h1><p>{localize('이 기기에서는 3D 화면을 열 수 없어요. 브라우저를 최신으로 바꾸거나 다른 기기에서 열어 주세요.', 'This device can’t show 3D. Update the browser or try another device.')}</p><div className="td-actions"><Link className="td-button is-primary" to="/">{localize('게임 목록으로', 'Back to games')}</Link></div></section></div>}
      {hud.phase === 'menu' && !broken && (
        <div className="td-overlay is-menu">
          <h1><ClayText text={title} size={104} /></h1>
          <section className="td-sheet">
            <p>{localize('젤리몽이 점토 마을로 몰려와요! 길가에 탑을 빚어 세워 스무 장면을 막아내세요.', 'Jellies are marching on the clay village! Shape towers beside the road and hold out for twenty scenes.')}</p>
            <div className="td-actions">
              <button className="td-button is-primary" onClick={start}>{localize('게임 시작', 'Start game')}</button>
              <SoundButton className="td-button td-sound" muted={save.muted} onToggle={toggleSound} />
            </div>
            {save.best > 0 && <p className="td-note">{localize(`최고 기록 ${number(save.best)}점`, `Best: ${number(save.best)}`)}</p>}
          </section>
        </div>
      )}
      {result && !live && <Result result={result} onRestart={start} />}
    </div>
  )
}
