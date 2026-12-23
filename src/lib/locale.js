const key = 'ian-language'

function readLanguage() {
  const tab = globalThis.window?.name
  if (tab === 'ian-language-en' || tab === 'ian-language-ko') return tab.slice(-2)
  try { return globalThis.localStorage?.getItem(key) } catch { return null }
}

export const language = readLanguage() === 'en' ? 'en' : 'ko'
export const localize = (ko, en) => language === 'en' ? en : ko

export function switchLanguage(next) {
  if (next === language) return
  try {
    localStorage.setItem(key, next)
    if (window.name === 'ian-language-' + language) window.name = ''
  } catch {
    // Keep the choice for this tab when browser storage is disabled or full.
    window.name = 'ian-language-' + next
  }
  window.location.reload()
}
