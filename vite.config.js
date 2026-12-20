import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 색종이 용사단의 오려내기 작업 스레드가 모듈을 나눠 불러오므로 모듈 형식이어야 한다.
  worker: { format: 'es' },
  // Pre-bundle the 3D engine at startup so the first visit never triggers a dev re-optimize reload.
  optimizeDeps: { include: ['three', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/environments/RoomEnvironment.js', 'three/addons/postprocessing/EffectComposer.js', 'three/addons/postprocessing/RenderPass.js', 'three/addons/postprocessing/UnrealBloomPass.js', 'three/addons/postprocessing/OutputPass.js'] },
})
