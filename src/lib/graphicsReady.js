// 사파리는 캔버스를 별도 프로세스에서 그린다. 그 프로세스가 아직 안 떴으면 픽셀을 읽거나 무늬를 만들 때
// InvalidStateError가 나고, 게임 화면이 통째로 사라진다. 준비될 때까지 로딩 화면에서 기다린다.
// 작은 캔버스는 그 프로세스를 거치지 않아 늘 성공하므로, 게임이 쓰는 만큼 큰 캔버스로 확인해야 한다.
const readPixel = () => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx?.fillRect(0, 0, 8, 8)
  ctx?.getImageData(0, 0, 1, 1)
}

export async function graphicsReady({ probe = readPixel, gap = 200, tries = 100 } = {}) {
  for (let i = 0; i < tries; i++) {
    try { probe(); return true } catch (error) { if (error?.name !== 'InvalidStateError') return true }
    await new Promise((resolve) => setTimeout(resolve, gap))
  }
  return false
}
