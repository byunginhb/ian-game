/** 한글 입력 상태에서도 글자 단축키가 듣도록, 눌린 글자를 영문 소문자로 돌려준다. */
export function keyOf({ key, code = '' }) {
  if (/^[a-z]$/i.test(key)) return key.toLowerCase()
  return /^Key[A-Z]$/.test(code) ? code.slice(3).toLowerCase() : key
}
