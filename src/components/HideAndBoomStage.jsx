import { localize } from '../lib/locale.js'
import { AMMO_LIMIT, CHARGE_LIMIT, LANES, canThrow } from '../lib/hideAndBoom'
import { battleArt as art } from '../lib/hideAndBoomArt'

const laneX = (lane) => `${(lane + .5) * 100 / LANES.length}%`

function Pips({ value, max, className = '' }) {
  return (
    <span className={`hb-pips ${className}`} aria-hidden="true">
      {Array.from({ length: max }, (_, index) => <i key={index} className={index < value ? 'is-filled' : ''} />)}
    </span>
  )
}

export function LifeBar({ label, current, max, enemy = false }) {
  return (
    <div className={`hb-life${enemy ? ' hb-life-enemy' : ''}`} aria-label={localize(`${label} 에너지 ${current} / ${max}`, `${label} Energy ${current} / ${max}`)}>
      <div><span>{label}</span><b>{current}<small> / {max}</small></b></div>
      <span className="hb-life-track" aria-hidden="true"><i style={{ width: `${current / max * 100}%` }} /></span>
    </div>
  )
}

function AllyPair({ battle }) {
  const { lane, travel, effects, arena, covers } = battle
  const latest = effects.findLast((item) => item.kind === 'throw')
  const hurt = effects.findLast((item) => item.kind === 'hurt')
  return (
    <div className={`hb-allies${travel ? ' is-moving' : covers[lane].hp ? ' is-covered' : ''}${travel && arena.id === 'ice' ? ' is-sliding' : ''}`}
      style={{ '--lane-x': laneX(travel?.to ?? lane), '--lane-from': laneX(travel?.from ?? lane), '--travel': `${arena.travel}ms` }} aria-hidden="true">
      <div className="hb-ally hb-ally-left"><img src={art.moongchi} alt="" /><i /></div>
      <div className="hb-ally hb-ally-right"><img key={latest?.id ?? hurt?.id ?? 'idle'}
        className={latest ? 'is-throwing' : hurt ? 'is-hurt' : ''} src={art.bori} alt="" /><i /></div>
    </div>
  )
}

function CoverSlot({ battle, lane, onMove }) {
  const slot = battle.covers[lane]
  const damage = battle.attack?.hits[lane] ?? 0
  const impact = battle.effects.findLast((item) => item.lane === lane && ['coverHit', 'break', 'rebuild'].includes(item.kind))
  const destination = battle.travel?.to ?? battle.lane
  const selected = destination === lane
  const rebuilding = !slot.hp
  const seconds = rebuilding ? Math.max(0, Math.ceil((slot.rebuildAt - battle.now) / 1000)) : null
  return (
    <button type="button" className={`hb-slot${selected ? ' is-selected' : ''}${damage ? ' is-targeted' : ''}${rebuilding ? ' is-broken' : ''}`}
      onClick={() => onMove(lane)} disabled={battle.phase !== 'fight'} aria-pressed={selected}
      aria-label={localize(`${lane + 1}번 ${slot.name}`, `${lane + 1} ${slot.name}`)}
      aria-description={rebuilding ? localize(`파괴됨. ${seconds}초 후 재생`, `Broken. ${seconds}s to regrow`) : localize(`엄폐물 내구도 ${slot.hp} / ${slot.max}${damage ? ', 공격 예고' : ''}`, `Cover HP ${slot.hp} / ${slot.max}${damage ? ', Incoming' : ''}`)}
      data-hp={slot.hp} data-threat={damage || undefined}>
      <span className="hb-lane-halo" aria-hidden="true" />
      <span className="hb-threat" aria-hidden="true">{damage ? `! −${damage}` : ''}</span>
      <span className="hb-cover-shadow" aria-hidden="true" />
      <span key={impact?.id ?? 'cover'} className={`hb-cover-object${impact ? ` hb-cover-${impact.kind}` : ''}`}
        style={{ '--material': `url("${art[slot.art]}")` }} aria-hidden="true">
        <img src={rebuilding ? art['boom-rubble'] : art[slot.art]} alt="" className={`hb-material hb-material-${slot.art}${slot.tint ? ` hb-material-${slot.tint}` : ''}`} />
        {!rebuilding && slot.hp < slot.max && <i className={`hb-cracks${slot.hp === 1 ? ' is-critical' : ''}`} />}
      </span>
      <span className="hb-cover-label">
        <span><kbd>{lane + 1}</kbd><strong>{slot.name}</strong></span>
        {rebuilding ? <small>↻ {seconds}{localize("초", "s")}</small> : <Pips value={slot.hp} max={slot.max} />}
      </span>
    </button>
  )
}

function Bombs({ battle }) {
  const flyingAttack = battle.attack && battle.now >= battle.attack.castAt
  return (
    <div className="hb-bombs" aria-hidden="true">
      {battle.projectiles.map((bomb) => (
        <span key={bomb.id} className={`hb-bomb hb-friendly-bomb${bomb.power ? ' is-power' : ''}`}
          style={{ '--lane-x': laneX(bomb.lane), '--flight': bomb.power ? '560ms' : '510ms' }}>
          <img src={art[bomb.power ? 'boom-power' : 'boom-player']} alt="" />
        </span>
      ))}
      {flyingAttack && battle.attack.hits.map((damage, lane) => damage > 0 && (
        <span key={`${battle.attack.id}-${lane}`} className="hb-bomb hb-enemy-bomb" style={{ '--lane-x': laneX(lane) }}>
          <img src={art['boom-enemy']} alt="" />
        </span>
      ))}
    </div>
  )
}

function Blast({ item }) {
  const sparks = item.kind === 'powerHit' || item.kind === 'break' ? 8 : 5
  return (
    <div className={`hb-blast hb-fx-${item.kind}`} style={{ '--fx-left': item.lane === null ? '50%' : laneX(item.lane) }}>
      <div className="hb-blast-ring" />
      {Array.from({ length: sparks }, (_, index) => {
        const angle = (index / sparks) * Math.PI * 2
        return <i key={index} style={{ '--fx-x': `${Math.cos(angle) * (31 + index * 5)}px`, '--fx-y': `${Math.sin(angle) * (35 + index * 3)}px`, '--fx-angle': `${index * 51}deg` }} />
      })}
      {item.lane === null && item.amount && <b>−{item.amount}</b>}
    </div>
  )
}

const feedback = {
  block: localize('엄폐 성공! 방벽이 막아 줬어요.', "Blocked by cover."),
  dodge: localize('회피 성공!', "Dodged!"),
  hurt: localize('피격! 엄폐물 뒤로 이동해요.', "Hit! Find cover."),
  rage: localize('뿔투성이가 더 빨라졌어요!', "Horns is faster!"),
  rebuild: localize('새 엄폐물이 생겼어요!', "New cover!"),
}

export function ArenaStage({ battle, onMove, stageRef }) {
  const { arena, phase, attack, now, recoverUntil, effects, boss, maxBoss } = battle
  const message = effects.findLast((item) => feedback[item.kind])
  const bossHit = effects.findLast((item) => ['bossHit', 'powerHit', 'critical'].includes(item.kind))
  const recovering = phase === 'fight' && now < recoverUntil
  const warning = attack ? Math.max(0, (attack.impactAt - now) / (attack.impactAt - attack.started)) : 0
  const exposed = !battle.covers[battle.lane].hp && !battle.travel
  const status = attack ? `${attack.name}!`
    : recovering && exposed ? localize('엄폐물이 부서졌어요! 이동!', "Cover broken! Move!")
      : recovering && message?.kind === 'block' ? localize('막았다! 지금 반격!', "Blocked! Strike now!")
        : recovering ? localize('빈틈 발견! 추가 피해', "Opening! Bonus damage")
          : feedback[message?.kind] ?? ''
  return (
    <section ref={stageRef} tabIndex={-1} className={`hb-stage hb-world-${arena.id}${attack ? ' is-warning' : ''}${boss <= maxBoss / 2 ? ' is-raging' : ''}`}
      aria-label={localize("엄폐 전투 구역", "Battle arena")} style={{ '--arena-art': `url("${art[arena.id]}")` }}>
      <div className="hb-atmosphere" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => (
          <i key={index} style={{ '--x': `${7 + (index * 33) % 88}%`, '--y': `${8 + (index * 23) % 69}%`, '--delay': `${-.73 * index}s` }} />
        ))}
      </div>
      <div className="hb-boss-hud"><LifeBar label={localize("뿔투성이", "Horns")} current={boss} max={maxBoss} enemy /></div>
      <div className={`hb-boss${attack ? ' is-aiming' : ''}${recovering ? ' is-open' : ''}${phase === 'won' ? ' is-defeated' : ''}`} aria-hidden="true">
        <span />
        <img key={bossHit?.id ?? 'idle'} src={art.villain} alt="" className={bossHit ? 'is-hit' : ''} />
      </div>
      <div className={`hb-cue${attack ? ' hb-cue-danger' : recovering ? ' hb-cue-open' : ''}`} role="status">
        {status && <span>{attack && <i aria-hidden="true">!</i>}{status}
          {attack && <b aria-hidden="true" style={{ width: `${warning * 100}%` }} />}
        </span>}
      </div>
      <AllyPair battle={battle} />
      <div className="hb-lanes" role="group" aria-label={localize("엄폐물 선택", "Choose cover")}>
        {LANES.map((lane) => <CoverSlot key={lane} battle={battle} lane={lane} onMove={onMove} />)}
      </div>
      <Bombs battle={battle} />
      <div className="hb-impacts" aria-hidden="true">
        {effects.filter((item) => !['throw', 'block', 'dodge', 'rage'].includes(item.kind)).map((item) => <Blast key={item.id} item={item} />)}
      </div>
      {battle.charge >= CHARGE_LIMIT && <span className="hb-charge-flare" aria-hidden="true">✦</span>}
    </section>
  )
}

export function AmmoControls({ battle, onThrow, onPower }) {
  const { ammo, charge, travel, covers, lane, now, readyAt, phase } = battle
  const exposed = !travel && !covers[lane].hp
  const ready = canThrow(battle)
  const powerReady = canThrow(battle, true)
  const notice = phase === 'won' ? localize('격파 성공!', "Victory!") : phase === 'lost' ? localize('에너지를 다 썼어요.', "Out of energy.") : travel ? localize('이동 중', "Moving")
    : exposed ? localize('노출! 살아 있는 엄폐물로 이동', "Exposed! Find cover") : ammo === 0 ? localize('별 폭탄 충전 중', "Charging star bomb") : localize('엄폐 중', "In cover")
  return (
    <div className="hb-controls">
      <div className={`hb-player-state${exposed ? ' is-exposed' : ''}`}>
        <strong><i aria-hidden="true" />{notice}</strong>
        <small>{localize("엄폐물 터치", "Tap cover")} <span className="hb-key-help">{localize("· 키보드 1 / 2 / 3", "· Keyboard 1 / 2 / 3")}</span></small>
      </div>
      <button type="button" className="hb-throw hb-primary" onClick={onThrow} aria-disabled={!ready} aria-label={localize("폭탄 던지기", "Throw bomb")}>
        <img src={art['boom-player']} alt="" />
        <span><strong>{localize("폭탄 던지기", "Throw bomb")}</strong><Pips value={ammo} max={AMMO_LIMIT} /></span>
        <kbd>Space</kbd>
        {now < readyAt && <i className="hb-cooldown" style={{ width: `${(readyAt - now) / 680 * 100}%` }} aria-hidden="true" />}
      </button>
      <button type="button" className={`hb-throw hb-power${charge === CHARGE_LIMIT ? ' is-charged' : ''}`}
        onClick={onPower} aria-disabled={!powerReady} aria-label={localize("왕폭탄", "Mega bomb")} aria-description={localize(`충전 ${charge} / ${CHARGE_LIMIT}`, `Charge ${charge} / ${CHARGE_LIMIT}`)}>
        <img src={art['boom-power']} alt="" />
        <span><strong>{localize("왕폭탄", "Mega bomb")}</strong><Pips value={charge} max={CHARGE_LIMIT} /></span>
        <kbd>X</kbd>
      </button>
    </div>
  )
}
