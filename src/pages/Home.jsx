import { localize, language, switchLanguage } from '../lib/locale.js'
import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { gameRedirects, games } from '../data/games'
import ianImg from '../assets/ian.png'
import './Home.css'

const categories = [
  { id: 'all', label: localize('모든 게임', 'All games'), icon: '✦' },
  { id: 'action', label: localize('신나는 액션', 'Action'), icon: '⚡' },
  { id: 'puzzle', label: localize('생각하는 퍼즐', 'Puzzles'), icon: '🧩' },
  { id: 'edu', label: localize('놀면서 배우기', 'Learn'), icon: '✏️' },
]

export default function Home() {
  const [category, setCategory] = useState('all')
  const [recent] = useState(() => {
    try {
      const id = localStorage.getItem('ian-last-game')
      return games.find((game) => game.id === (gameRedirects[id] ?? id))
    } catch { return null }
  })
  const visibleGames = games.filter((game) => category === 'all' || game.tags.includes(category))
  useEffect(() => { document.title = localize('IAN Games · 이안의 게임 놀이터', 'IAN Games · Ian’s Playground') }, [])

  return (
    <main className="home-container">
      <header className="home-nav">
        <a href="#games" className="home-brand" aria-label={localize('IAN Games 게임 목록', 'IAN Games library')}><span aria-hidden="true">✳</span> IAN<span>GAMES</span></a>
        <div className="home-language" role="group" aria-label={localize('언어', 'Language')}>
          {['ko', 'en'].map(code => <button key={code} lang={code} aria-pressed={language === code} onClick={() => switchLanguage(code)}>{code === 'ko' ? '한국어' : 'English'}</button>)}
        </div>
      </header>
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-copy">
          <span className="home-eyebrow"><span /> {localize('이안의 게임 놀이터', 'Ian’s playground')}</span>
          <h1 id="home-title">{localize('우리의 상상이', 'Big ideas.')}<br /><em>{localize('게임이 되는 곳.', 'Fun games.')}</em></h1>
          <p>{localize('이안과 함께 생각하고 만든 ', 'Discover ')}{games.length}{localize('가지 게임.', ' games made with Ian.')}<br />{localize('오늘은 어떤 모험을 해볼까요?', 'What will you play today?')}</p>
          <a className="home-start" href="#games">{localize('게임 골라보기', 'Pick a game')} <span aria-hidden="true">↘</span></a>
        </div>
        <div className="home-hero-art" aria-hidden="true">
          <span className="home-doodle home-doodle-star">✦</span><span className="home-doodle home-doodle-planet">🪐</span><span className="home-doodle home-doodle-block">🧩</span>
          <div className="home-avatar-frame"><img src={ianImg} alt="" fetchPriority="high" /><span>CREATED WITH IAN</span></div>
          <span className="home-art-note">{localize('내가 만든 게임, 같이 놀자!', 'Let’s play together!')}</span>
        </div>
      </section>
      <div className="home-play-note"><span>⌨ {localize('키보드·마우스로 편하게', 'Keyboard and mouse')}</span><span>☝ {localize('터치로 어디서나', 'Touch to play')}</span><span>♡ {localize('함께 만들어 더 특별하게', 'Made together')}</span></div>
      {recent && <Link className="home-recent" to={`/game/${recent.id}`}><span>{recent.emoji} {localize('지난번에 놀았던 게임', 'Last played')} <strong>{recent.title}</strong></span><span>{localize('다시 놀기', 'Play again')} →</span></Link>}
      <section className="home-library" id="games" aria-labelledby="library-title">
        <div className="home-library-heading"><h2 id="library-title">{localize('오늘의 놀 거리를 골라요', 'Choose your game')} <span>{games.length}</span></h2><span>{localize('마음 가는 대로, 재밌게!', 'Find a favorite!')}</span></div>
        <div className="home-filters" role="group" aria-label={localize('게임 종류', 'Game categories')}>
          {categories.map((item) => <button key={item.id} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}><span aria-hidden="true">{item.icon}</span> {item.label}<span className="home-filter-count">{games.filter((game) => item.id === 'all' || game.tags.includes(item.id)).length}</span></button>)}
        </div>
        <p className="home-filter-status" role="status">{categories.find((item) => item.id === category).label} {visibleGames.length}{localize('개', ' games')}</p>
        <div className="game-grid">
          {visibleGames.map((game, index) => <Link key={game.id} to={`/game/${game.id}`} className="game-card" style={{ '--card-color': game.color, '--card-delay': `${Math.min(index, 7) * 35}ms` }}>
            <div className="game-card-scene"><span className="game-card-number">PLAY / {String(games.indexOf(game) + 1).padStart(2, '0')}</span><span className="game-card-emoji" aria-hidden="true">{game.emoji}</span><span className="game-card-spark" aria-hidden="true">✦</span><span className="game-card-category">{game.tags.includes('edu') ? localize('놀면서 배우기', 'Learn') : game.tags.includes('puzzle') ? localize('퍼즐', 'Puzzle') : localize('액션', 'Action')}</span></div>
            <div className="game-card-body"><h3>{game.title}</h3><p>{game.description}</p><span className="game-card-play">{localize('놀러 가기', 'Play')} <span aria-hidden="true">↗</span></span></div>
          </Link>)}
        </div>
      </section>
      <footer className="home-footer"><span className="home-brand">✳ IAN GAMES</span><p>{localize('이안의 아이디어에 사랑을 더했어요.', 'Made with Ian’s ideas and lots of love.')} <span aria-hidden="true">♡</span></p><a href="#home-title">{localize('맨 위로', 'Back to top')} ↑</a></footer>
    </main>
  )
}
