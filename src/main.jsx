import { language, localize } from './lib/locale.js'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

document.documentElement.lang = language
const description = document.querySelector('meta[name=description]')
description.content = localize(description.content, 'Play action games, puzzles and learning games made with Ian on desktop and mobile.')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
