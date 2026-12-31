/** 줄 맨 앞 반장이 들고 가는 숫자판 */
import { Sprite, SpriteMaterial } from 'three'
import { canvasOf } from './arcadeStage.js'
import { textureOf } from './factoryTextures.js'

export function createSign() {
  const canvas = canvasOf(256, 132), ctx = canvas.getContext('2d'), texture = textureOf(canvas)
  const material = new SpriteMaterial({ map: texture, depthWrite: false, depthTest: false, toneMapped: false, fog: false }), sprite = new Sprite(material)
  sprite.scale.set(1.9, 0.98, 1); sprite.renderOrder = 6
  let last = ''
  return {
    sprite,
    set(text, fever) {
      if (last === text + fever) return
      last = text + fever
      ctx.clearRect(0, 0, 256, 132)
      ctx.fillStyle = fever ? '#f0b414' : '#d8d9d5'; ctx.fillRect(4, 4, 248, 108)
      ctx.fillStyle = '#17181a'; ctx.fillRect(12, 12, 232, 92)
      ctx.fillStyle = '#26272a'; ctx.fillRect(16, 16, 224, 41)
      ctx.fillStyle = '#d8d9d5'; ctx.beginPath(); ctx.moveTo(112, 112); ctx.lineTo(144, 112); ctx.lineTo(128, 130); ctx.fill()
      ctx.fillStyle = fever ? '#ffd45a' : '#fbf5e4'; ctx.font = '800 92px "Big Shoulders Display", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 128, 62, 210)
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(12, 56, 232, 3)
      texture.needsUpdate = true
    },
    dispose() { texture.dispose(); material.dispose() },
  }
}
