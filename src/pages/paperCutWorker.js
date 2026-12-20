// 오려내기 계산은 몇 초씩 걸려서 화면이 멈추지 않도록 별도 작업 스레드에서 돌린다.
import { removeBackground, preload } from '@imgly/background-removal'

const config = { model: 'isnet_quint8' } // 약 40MB. 한 번 받으면 브라우저에 저장된다.

self.onmessage = async ({ data }) => {
  try {
    if (!data.photo) { await preload(config); return } // 미리 받아 두기
    self.postMessage({ id: data.id, out: await removeBackground(data.photo, config) })
  } catch (e) {
    self.postMessage({ id: data.id, error: String(e) })
  }
}
