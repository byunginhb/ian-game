/** 수영장. 물은 한 장의 셰이더로 그린다: 굴절된 바닥 타일, 일렁이는 빛무늬, 천장 조명 반사, 선수가 남긴 거품. */
import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DataTexture, Float32BufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial,
  PlaneGeometry, Quaternion, RepeatWrapping, RGBAFormat, ShaderMaterial, SRGBColorSpace, Vector3, Vector4, DoubleSide,
} from 'three'
import { canvasOf, seeded } from './arcadeStage.js'
import { drawEmblem, LOOKS, solid } from './swimBody.js'
import { LANES, POOL, SWIMMERS } from './swimRules.js'
import { BLOCK_TOP } from './swimPose.js'

export const LANE = 1.95, WIDTH = LANE * LANES, laneZ = (lane) => (lane + 0.5) * LANE
/** 헤엄친 거리 → 골반의 x. 손끝이 벽에 닿는 만큼 몸은 벽에서 떨어져 있다. */
export const courseX = (d) => (d <= POOL ? -0.35 + (POOL - 0.35) * (d / POOL) : 24.3 - (24.3 - 1.22) * ((d - POOL) / POOL))
export const TITLE = '"Black Han Sans", "Apple SD Gothic Neo", sans-serif'

/** rg: 물결 기울기, b: 빛무늬, a: 거품 결. 이어 붙여도 이음매가 없다. */
function waterMap(size = 256) {
  const random = seeded(77), data = new Uint8Array(size * size * 4), waves = Array.from({ length: 22 }, () => { const a = random() * 6.283, f = 2 + random() * 9; return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), random() * 6.283, 1 / (1.5 + f * 0.75)] })
  const table = Float32Array.from({ length: 4096 }, (_, i) => Math.sin((i / 4096) * 6.283185)), sin = (turns) => table[((turns * 4096) | 0) & 4095]
  const cells = Array.from({ length: 64 }, (_, i) => [((i % 8) + random()) / 8, (Math.floor(i / 8) + random()) / 8]), bubbles = Array.from({ length: 400 }, (_, i) => [((i % 20) + random()) / 20, (Math.floor(i / 20) + random()) / 20])
  const near = (points, grid, x, y) => {
    let one = 9, two = 9
    const cx = Math.floor(x * grid), cy = Math.floor(y * grid)
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const p = points[((cy + j + grid) % grid) * grid + ((cx + i + grid) % grid)]
      let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy)
      const d = Math.hypot(dx, dy) * grid; if (d < one) { two = one; one = d } else if (d < two) two = d
    }
    return [one, two]
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, at = (y * size + x) * 4; let gx = 0, gy = 0
    for (const [fx, fy, p, a] of waves) { const c = sin(fx * u + fy * v + p / 6.283 + 2) * a; gx += fx * c; gy += fy * c }
    const wx = (u + 0.02 * sin(v * 2 + 1) + 1) % 1, wy = (v + 0.02 * sin(u * 3 + 1) + 1) % 1, [a, b] = near(cells, 8, wx, wy), [c, d] = near(bubbles, 20, u, v)
    data[at] = 128 + Math.max(-127, Math.min(127, gx * 24)); data[at + 1] = 128 + Math.max(-127, Math.min(127, gy * 24))
    data[at + 2] = 255 * Math.max(0, 1 - (b - a) * 2.1) ** 2.6; data[at + 3] = 255 * Math.min(1, Math.max(0, 1 - (d - c) * 1.5) * 0.75 + a * 0.35)
  }
  const map = new DataTexture(data, size, size, RGBAFormat)
  map.wrapS = map.wrapT = RepeatWrapping; map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true
  return map
}

const WATER = {
  vertex: 'varying vec3 at; void main() { at = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }',
  fragment: /* glsl */`
    precision highp float;
    uniform sampler2D map; uniform float now; uniform vec4 swimmers[${LANES}]; uniform vec4 rings[4]; uniform float record; uniform float calm;
    varying vec3 at;
    const float LONG = ${POOL.toFixed(1)}, WIDE = ${WIDTH.toFixed(2)}, LANE = ${LANE.toFixed(2)}, DEEP = 2.1;
    float line(float d, float w, float aa) { return 1. - smoothstep(w, w + aa, abs(d)); }
    vec3 tiles(vec3 p, vec3 n, float far) {
      vec2 g = abs(n.y) > .5 ? p.xz : abs(n.x) > .5 ? p.zy : p.xy;
      vec3 c = vec3(.50, .80, .90);
      vec2 cell = floor(g * 4.); c *= .965 + .05 * fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5);
      float aa = .004 + far * .0016; vec2 e = abs(fract(g * 4.) - .5) * .25;
      c = mix(c, vec3(.36, .66, .80), (1. - smoothstep(.0, aa * 2., .125 - max(e.x, e.y))) * .55 / (1. + far * .12));
      float mid = mod(p.z, LANE) - LANE * .5;
      if (abs(n.y) > .5) { float along = step(2., p.x) * step(p.x, LONG - 2.); float bar = line(mid, .125, aa * 2.) * along; float tee = (line(p.x - 2., .125, aa * 2.) + line(p.x - LONG + 2., .125, aa * 2.)) * line(mid, .5, aa * 2.); c = mix(c, vec3(.015, .05, .16), min(1., bar + tee)); }
      else if (abs(n.x) > .5) { float cross_ = max(line(mid, .125, aa * 2.) * step(-1.6, p.y), line(p.y + .5, .125, aa * 2.) * line(mid, .45, aa * 2.)); c = mix(c, vec3(.015, .05, .16), cross_); }
      return c;
    }
    vec3 hall(vec3 p, vec3 r) {
      float up = max(r.y, .03); vec3 h = p + r * (9. / up);
      float strip = smoothstep(.62, .5, abs(mod(h.z + 1.4, 4.4) - 2.2)) * smoothstep(1.35, 1.2, abs(mod(h.x, 3.4) - 1.7)) * step(abs(h.x - 12.), 24.) * step(abs(h.z - 7.), 17.);
      vec3 c = mix(vec3(.13, .20, .30), vec3(.05, .08, .13), smoothstep(.0, .5, r.y));
      return c + vec3(2.5, 2.7, 2.9) * strip;
    }
    void main() {
      vec3 view = normalize(at - cameraPosition); float far = distance(at, cameraPosition), t = now;
      vec4 a = texture2D(map, at.xz * .16 + vec2(t * .021, t * .013)), b = texture2D(map, at.xz * .37 + vec2(-t * .034, t * .027));
      vec2 slope = ((a.rg - .5) * .62 + (b.rg - .5) * .5) * .55;
      int lane = int(clamp(floor(at.z / LANE), 0., ${LANES - 1}.));
      vec4 me = swimmers[0]; for (int i = 1; i < ${LANES}; i++) if (i == lane) me = swimmers[i];
      float mid = mod(at.z, LANE) - LANE * .5, side = abs(mid), behind = (me.x - at.x) * me.y, foam = 0.;
      vec4 froth = texture2D(map, at.xz * vec2(.16, .42) + vec2(-t * .02 * me.y, t * .03));
      vec4 fine = texture2D(map, at.xz * vec2(.8, 1.3) + vec2(t * .06, -t * .04));
      float grain = clamp((froth.r - .5) * 1.1 + (fine.g - .5) * .9 + .5 + (fine.a - .4) * .35, 0., 1.);
      if (me.z > .01) {
        float s = behind + .55, wide = .24 + max(0., s) * .085;
        float trail = smoothstep(-.35, .5, s) * exp(-max(0., s - 1.) / (1.1 + me.z * 1.1)) * (1. - smoothstep(wide * .5, wide * 1.55, side));
        foam += trail * me.z * 1.25;
        float bow = exp(-pow((side - .22 - max(0., s + .9) * .34) / .11, 2.)) * smoothstep(-1.2, -.5, s) * exp(-max(0., s) / 1.6);
        foam += bow * .42 * me.z; slope += vec2(.25 * me.y, sign(mid) * .55) * bow * me.z;
        slope += (fine.rg - .5) * trail * 2.4;
      }
      for (int i = 0; i < 4; i++) { vec4 r = rings[i]; if (r.w <= 0.) continue; vec2 d = at.xz - r.xy; float l = length(d), edge = r.z * 1.7 + .15, w = exp(-pow((l - edge) / .22, 2.)) * exp(-r.z * 1.5) * r.w; slope += d / max(l, .01) * w * .7; foam += (w * .5 + smoothstep(.95 + r.z * .4, .1, l) * exp(-r.z * 1.25) * r.w * 1.2); }
      foam = min(1.3, foam); foam = smoothstep(.0, .55, foam - (1. - grain) * .82) * min(1., .35 + foam);
      slope *= mix(1., .35, smoothstep(5., 26., far)) * calm;
      vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
      vec3 dir = refract(view, normalize(vec3(-slope.x * .55, 1., -slope.y * .55)), .75);
      float hit = DEEP / max(.05, -dir.y); vec3 face = vec3(0., 1., 0.);
      float wx = dir.x > 0. ? (LONG - at.x) / max(dir.x, .0001) : -at.x / min(dir.x, -.0001); if (wx < hit) { hit = wx; face = vec3(1., 0., 0.); }
      float wz = dir.z > 0. ? (WIDE - at.z) / max(dir.z, .0001) : -at.z / min(dir.z, -.0001); if (wz < hit) { hit = wz; face = vec3(0., 0., 1.); }
      vec3 p = at + dir * hit;
      vec3 floor_ = tiles(p, face, far);
      vec2 q = face.y > .5 ? p.xz : face.x > .5 ? p.zy : p.xy;
      float ray = min(texture2D(map, q * .24 + vec2(t * .03, -t * .02)).b, texture2D(map, q * .31 + vec2(-t * .026, t * .031) + .37).b);
      floor_ *= .78 + ray * 2.6 * exp(-far * .03);
      vec3 water = floor_ * exp(-hit * vec3(.62, .17, .07)) + vec3(.0, .25, .50) * (1. - exp(-hit * .3));
      float glance = pow(1. - max(0., dot(-view, n)), 5.) * .9 + .025;
      vec3 back = reflect(view, n); back.y = abs(back.y);
      vec3 color = mix(water, hall(at, back), min(1., glance * 1.15));
      color = mix(color, vec3(.90, .97, 1.) * (.82 + .22 * fine.a), foam * .93);
      if (record > -5.) { float d = abs(at.x - record), aa = .008 * far; color = mix(color, vec3(1., .80, .14), (1. - smoothstep(.035, .035 + aa, d)) * .95 + exp(-d * 7.) * .28); }
      gl_FragColor = vec4(color, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

/** 물에 잠긴 몸은 물빛에 물들고 일렁이며, 비스듬히 볼수록 수면 반사에 가려진다. */
export function createWet(uniforms) {
  return (material) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.now = uniforms.now; shader.uniforms.map2 = uniforms.map
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wet;\nuniform float now;')
        .replace('#include <project_vertex>', `vec4 spotWorld = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            spotWorld = instanceMatrix * spotWorld;
          #endif
          spotWorld = modelMatrix * spotWorld;
          if (spotWorld.y < 0. && spotWorld.x > -.02) { float deep = -spotWorld.y; spotWorld.y *= .76; spotWorld.xz += vec2(sin(now * 3.1 + spotWorld.z * 7. + spotWorld.x * 4.), cos(now * 2.7 + spotWorld.x * 6.)) * .03 * min(1., deep * 3.); }
          wet = spotWorld.xyz; vec4 mvPosition = viewMatrix * spotWorld; gl_Position = projectionMatrix * mvPosition;`)
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wet;\nuniform float now;\nuniform sampler2D map2;')
        .replace('#include <opaque_fragment>', `
          if (wet.x > -.02) {
            float line = .012 * sin(wet.x * 9. + now * 5.) + .01 * sin(wet.z * 13. - now * 4.), deep = line - wet.y;
            if (deep > 0.) {
              vec3 look = normalize(wet - cameraPosition); float path = deep / max(.25, -look.y);
              float ray = texture2D(map2, wet.xz * .3 + vec2(now * .03, -now * .02)).b;
              outgoingLight = outgoingLight * (.85 + ray * .9) * exp(-path * vec3(1.15, .34, .16)) + vec3(.0, .30, .52) * (1. - exp(-path * .85));
              float veil = pow(1. - max(0., -look.y), 4.) * .85 + .04; outgoingLight = mix(outgoingLight, vec3(.10, .24, .38), veil);
              float rim = 1. - smoothstep(0., .02, deep); outgoingLight = mix(outgoingLight, vec3(.86, .96, 1.), rim * .42);
            }
          }
          #include <opaque_fragment>`)
    }
    material.customProgramCacheKey = () => 'swim-wet'
    return material
  }
}

export function paint(width, height, draw, srgb = true) {
  const canvas = canvasOf(width, height), ctx = canvas.getContext('2d'); draw(ctx, width, height)
  const map = new CanvasTexture(canvas); if (srgb) map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  map.redraw = () => { ctx.clearRect(0, 0, width, height); draw(ctx, width, height); map.needsUpdate = true }
  return map
}
/** 초점이 나간 관중석. 가까이 봐도 방송 화면의 흐린 관중처럼 보인다. */
function crowdMap() {
  const random = seeded(12), shirts = ['#8d99a6', '#8c4a4c', '#3c5a86', '#a08a52', '#466b5a', '#96694a', '#2b3038', '#6b8699', '#747f8c']
  return paint(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#141d2a'; ctx.fillRect(0, 0, w, h)
    for (let row = 0; row < 8; row++) {
      const y = row * 64
      ctx.fillStyle = '#26374d'; ctx.fillRect(0, y + 50, w, 14); ctx.fillStyle = '#0c131d'; ctx.fillRect(0, y + 44, w, 6)
      for (let x = 10 + random() * 16; x < w - 8; x += 25 + random() * 8) {
        if (random() < 0.12) continue
        const s = 0.9 + random() * 0.25, up = random() < 0.2
        ctx.filter = 'none'; ctx.fillStyle = shirts[Math.floor(random() * shirts.length)]; ctx.globalAlpha = 0.86
        ctx.beginPath(); ctx.ellipse(x, y + 46, 12 * s, 19 * s, 0, 0, 7); ctx.fill()
        if (up) { ctx.lineWidth = 5; ctx.strokeStyle = ctx.fillStyle; ctx.beginPath(); ctx.moveTo(x - 9, y + 38); ctx.lineTo(x - 13, y + 10); ctx.moveTo(x + 9, y + 38); ctx.lineTo(x + 14, y + 12); ctx.stroke() }
        ctx.fillStyle = ['#f0c8a4', '#c99065', '#8d5a3a', '#e6b48c'][Math.floor(random() * 4)]; ctx.beginPath(); ctx.arc(x, y + 21, 8 * s, 0, 7); ctx.fill()
        ctx.fillStyle = random() < 0.7 ? '#1d1613' : '#6a4a2c'; ctx.beginPath(); ctx.arc(x, y + 18, 8.4 * s, Math.PI, 0); ctx.fill()
        ctx.globalAlpha = 1
      }
    }
    // 방송 카메라의 얕은 초점: 줄였다가 다시 늘려 흐린다.
    const small = canvasOf(w / 6.5, h / 6.5), c = small.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(ctx.canvas, 0, 0, small.width, small.height)
    ctx.imageSmoothingQuality = 'high'; for (const [ox, oy] of [[0, 0], [4, 3], [-4, 3], [0, -4]]) { ctx.globalAlpha = ox || oy ? 0.4 : 1; ctx.drawImage(small, ox, oy, w, h) }
  })
}
export function drawFlag(ctx, id, x, y, w, h) {
  const look = LOOKS[id]
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = look.cap; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = look.suit === look.cap ? look.trim : look.suit; ctx.fillRect(0, 0, w * 0.24, h)
  ctx.translate(w * 0.62, h / 2); ctx.scale(h * 0.34, h * 0.34); drawEmblem(ctx, id, look.ink)
  ctx.restore()
}

export function createPool(scene, { software, calm }) {
  const map = waterMap(software ? 128 : 256); if (software) map.anisotropy = 1
  const made = [map], text = [], piles = []
  const uniforms = { map: { value: map }, now: { value: 0 }, swimmers: { value: Array.from({ length: LANES }, () => new Vector4(-9, 1, 0, 0)) }, rings: { value: Array.from({ length: 4 }, () => new Vector4()) }, record: { value: -9 }, calm: { value: calm ? 0.6 : 1 } }
  const keep = (thing) => { made.push(thing); if (software && thing.isTexture) thing.anisotropy = 1; return thing }
  const add = (geometry, material, x = 0, y = 0, z = 0) => { const mesh = new Mesh(keep(geometry), keep(material)); mesh.position.set(x, y, z); mesh.receiveShadow = true; scene.add(mesh); return mesh }

  const surface = add(new PlaneGeometry(POOL, WIDTH), new ShaderMaterial({ uniforms, vertexShader: WATER.vertex, fragmentShader: WATER.fragment, depthWrite: false }), POOL / 2, 0, WIDTH / 2)
  surface.rotation.x = -Math.PI / 2; surface.renderOrder = -1

  /* 물가: 미끄럼 방지 타일과 넘침 도랑 */
  const deckMap = keep(paint(256, 256, (ctx) => { ctx.fillStyle = '#c3ccd2'; ctx.fillRect(0, 0, 256, 256); const random = seeded(4); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { ctx.fillStyle = `rgba(${random() < 0.5 ? '255,255,255' : '70,90,110'},${random() * 0.13})`; ctx.fillRect(x * 32, y * 32, 32, 32) } ctx.strokeStyle = '#8d9ba6'; ctx.lineWidth = 1.6; for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(i * 32, 0); ctx.lineTo(i * 32, 256); ctx.moveTo(0, i * 32); ctx.lineTo(256, i * 32); ctx.stroke() } }))
  deckMap.wrapS = deckMap.wrapT = RepeatWrapping
  const deck = keep(solid({ map: deckMap, roughness: 0.5 })), edge = keep(solid({ color: '#eef4f7', roughness: 0.35 })), gutter = keep(solid({ color: '#1f5d86', roughness: 0.4 }))
  const slab = (x0, x1, z0, z1) => { const w = x1 - x0, d = z1 - z0, geometry = new BoxGeometry(w, 0.5, d), uv = geometry.attributes.uv, at = geometry.attributes.position; for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) + x0) / 1.6, (at.getZ(i) + z0) / 1.6); add(geometry, deck, (x0 + x1) / 2, -0.13, (z0 + z1) / 2) }
  slab(-9, -0.32, -8, WIDTH + 8); slab(POOL + 0.32, POOL + 9, -8, WIDTH + 8); slab(-0.32, POOL + 0.32, -8, -0.32); slab(-0.32, POOL + 0.32, WIDTH + 0.32, WIDTH + 8)
  for (const [x, z, w, d] of [[-0.16, WIDTH / 2, 0.32, WIDTH + 0.64], [POOL + 0.16, WIDTH / 2, 0.32, WIDTH + 0.64], [POOL / 2, -0.16, POOL, 0.32], [POOL / 2, WIDTH + 0.16, POOL, 0.32]]) { add(new BoxGeometry(w, 0.5, d), edge, x, -0.12, z); add(new BoxGeometry(w * 1.004, 0.1, d * 1.004), gutter, x, 0.03, z) }

  /* 레인 줄: 부표를 꿴 줄. 물결에 맞춰 살짝 흔들린다. */
  const floats = Math.round(POOL / (software ? 0.34 : 0.17)), rope = new InstancedMesh(keep(new CylinderGeometry(0.062, 0.062, (POOL / floats) * 0.8, software ? 6 : 9)), keep(createWet(uniforms)(solid({ roughness: 0.35 }))), floats * (LANES + 1)), matrix = new Matrix4(), turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2), one = new Vector3(1, 1, 1), shade = new Color()
  for (let line = 0, n = 0; line <= LANES; line++) for (let i = 0; i < floats; i++, n++) {
    const x = ((i + 0.5) / floats) * POOL, ends = x < 5 || x > POOL - 5
    rope.setMatrixAt(n, matrix.compose(new Vector3(x, 0.012 + 0.012 * Math.sin(i * 1.7 + line), Math.min(WIDTH - 0.05, Math.max(0.05, line * LANE))), turn, one))
    rope.setColorAt(n, shade.set(ends ? '#e0282f' : Math.floor(i / (software ? 3 : 6)) % 2 ? '#f5f8fa' : line === 0 || line === LANES ? '#1f9a58' : '#1a63c4'))
  }
  rope.frustumCulled = false; scene.add(rope)

  /* 출발대 */
  const steel = keep(solid({ color: '#dfe6ea', roughness: 0.3, metalness: 0.25 })), pad = keep(solid({ color: '#152a4c', roughness: 0.8 }))
  const many = (geometry, material, set) => { const mesh = new InstancedMesh(keep(geometry), material, LANES * 2); for (let i = 0; i < LANES * 2; i++) { const s = i < LANES ? -1 : 1, [dx, y, tilt] = set(s); mesh.setMatrixAt(i, matrix.compose(new Vector3((s < 0 ? -0.62 : POOL + 0.62) + dx, y, laneZ(i % LANES)), turn.setFromAxisAngle(new Vector3(0, 0, 1), tilt), one)) } mesh.frustumCulled = false; scene.add(mesh); piles.push(mesh) }
  many(new BoxGeometry(0.34, BLOCK_TOP - 0.1, 0.3), steel, (s) => [s * 0.05, BLOCK_TOP / 2, 0]); many(new BoxGeometry(0.78, 0.07, 0.58), pad, (s) => [0, BLOCK_TOP - 0.035, s * 0.06]); many(new BoxGeometry(0.05, 0.17, 0.5), steel, (s) => [s * 0.33, BLOCK_TOP + 0.06, s * 0.5])
  const sign = keep(new PlaneGeometry(0.3, 0.44))
  for (let lane = 0; lane < LANES; lane++) {
    const number = keep(paint(96, 140, (ctx, w, h) => { ctx.fillStyle = '#f6f9fb'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#10264a'; ctx.font = `104px ${TITLE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lane + 1, w / 2, h / 2 + 6) })); text.push(number)
    const face = keep(new MeshBasicMaterial({ map: number, color: '#d5dde4' }))
    for (const [x, way] of [[-0.67, 1], [-0.67, -1], [POOL + 0.67, -1]]) { const plate = new Mesh(sign, face); plate.position.set(x + way * 0.176, BLOCK_TOP / 2 - 0.02, laneZ(lane)); plate.rotation.y = (way * Math.PI) / 2; scene.add(plate) }
  }

  /* 배영 깃발 */
  const flags = [], tint = [], cloth = ['#f6c12f', '#e2465c', '#f5f8fa', '#1a63c4']
  for (const x of [5, POOL - 5]) for (let i = 0, count = Math.round(WIDTH / 0.42); i < count; i++) { const z = (i + 0.12) * (WIDTH / count), sag = (at) => 2.25 - 0.28 * Math.sin((at / WIDTH) * Math.PI); flags.push(x, sag(z), z, x, sag(z + 0.3), z + 0.3, x, sag(z + 0.15) - 0.34, z + 0.15); shade.set(cloth[i % 4]); for (let k = 0; k < 3; k++) tint.push(shade.r, shade.g, shade.b) }
  const pennants = new BufferGeometry(); pennants.setAttribute('position', new Float32BufferAttribute(flags, 3)); pennants.setAttribute('color', new Float32BufferAttribute(tint, 3))
  add(pennants, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }))
  for (const x of [5, POOL - 5]) for (const z of [-0.45, WIDTH + 0.45]) add(new CylinderGeometry(0.03, 0.03, 2.4, 8), steel, x, 1.2, z)

  /* 관중석, 전광판, 지붕 */
  const crowd = keep(crowdMap()); crowd.wrapS = RepeatWrapping
  const seats = keep(new MeshBasicMaterial({ map: crowd, color: '#9fb0c4' })), wall = keep(new MeshBasicMaterial({ color: '#0d1a2c' }))
  const stand = (x, z, long, yaw, high = 5.4) => { const geometry = new PlaneGeometry(long, high), uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (long / 13)); const mesh = add(geometry, seats, x, 1.6 + high / 2, z); mesh.rotation.order = 'YXZ'; mesh.rotation.set(-0.5, yaw, 0); const front = add(new PlaneGeometry(long, 2), wall, x, 0.9, z); front.rotation.y = yaw; front.position.addScaledVector(new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 1.35); return front }
  stand(POOL / 2, -8.4, 44, 0); stand(POOL / 2, WIDTH + 8.4, 44, Math.PI); stand(POOL + 9.6, WIDTH / 2, 30, -Math.PI / 2); stand(-9.6, WIDTH / 2, 30, Math.PI / 2)
  const boards = keep(paint(2048, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0a2350'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#f6c12f'; ctx.fillRect(0, h - 8, w, 8)
    ctx.textBaseline = 'middle'; ctx.font = `74px ${TITLE}`; ['IAN AQUATICS', '50M FREESTYLE', 'LIVE'].forEach((word, i) => { ctx.fillStyle = i === 1 ? '#f6c12f' : '#ffffff'; ctx.fillText(word, [60, 780, 1560][i], h / 2 - 2) })
    ctx.save(); ctx.translate(1900, 60); ctx.scale(38, 38); drawEmblem(ctx, 'ian', '#f6c12f'); ctx.restore()
  })); text.push(boards); boards.wrapS = RepeatWrapping
  const led = keep(new MeshBasicMaterial({ map: boards, color: '#d8e2ee' }))
  const board = (x, z, long, yaw) => { const geometry = new PlaneGeometry(long, 0.85), uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (long / 13.6)); const mesh = add(geometry, led, x, 0.75, z); mesh.rotation.y = yaw; return mesh }
  const words = [board(POOL + 6.4, WIDTH / 2, 26, -Math.PI / 2), board(-6.4, WIDTH / 2, 26, Math.PI / 2), board(POOL / 2, -5, 34, 0), board(POOL / 2, WIDTH + 5, 34, Math.PI)]
  // 얼굴을 가까이 잡을 때는 글자 없는 판으로 바꿔, 글자가 몸에 잘리지 않게 한다.
  const quiet = keep(new MeshBasicMaterial({ map: keep(paint(16, 128, (ctx, w, h) => { ctx.fillStyle = '#1f5596'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, h - 8, w, 8) })), color: '#ffffff' }))
  const roof = add(new PlaneGeometry(70, 60), new MeshBasicMaterial({ color: '#0c1521' }), POOL / 2, 9.6, WIDTH / 2); roof.rotation.x = Math.PI / 2
  const lamps = new InstancedMesh(keep(new BoxGeometry(2.4, 0.08, 1)), keep(new MeshBasicMaterial({ color: '#ffffff' })), 77); let lit = 0
  for (let i = -2; i < 9; i++) for (let j = -2; j < 5; j++) lamps.setMatrixAt(lit++, matrix.makeTranslation(i * 3.4 + 1.7, 9.4, j * 4.4 + 0.8))
  scene.add(lamps)

  /* 물 위에 깔리는 방송 그래픽: 레인마다 국기와 이름, 끝나면 등수 */
  const plates = SWIMMERS.map((swimmer, lane) => {
    let rank = null
    const label = keep(paint(512, 128, (ctx, w, h) => {
      ctx.fillStyle = 'rgba(8,26,58,.86)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = swimmer.player ? '#f6c12f' : '#ffffff'; ctx.fillRect(0, 0, 92, h)
      ctx.fillStyle = '#0a1f44'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `92px ${TITLE}`; ctx.fillText(rank ?? lane + 1, 46, h / 2 + 6)
      drawFlag(ctx, swimmer.id, 112, 27, 108, 74); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = `76px ${TITLE}`; ctx.fillText(swimmer.name.toUpperCase(), 240, h / 2 + 5, 262)
    })); text.push(label)
    const mesh = add(new PlaneGeometry(2.05, 0.51), new MeshBasicMaterial({ map: label, transparent: true, opacity: 0, depthWrite: false }), 0, 0.09, laneZ(lane))
    mesh.rotation.order = 'YXZ'; mesh.rotation.set(-Math.PI / 2, -Math.PI / 2, 0); mesh.visible = false
    return { mesh, rank(value) { if (value !== rank) { rank = value; label.redraw() } } }
  })

  return {
    uniforms, wet: createWet(uniforms), plates, keep, add, text,
    hush(on) { for (const one of words) one.material = on ? quiet : led; wall.color.set(on ? '#2a66ad' : '#0d1a2c') },
    /** 글꼴이 늦게 도착하면 글자 그림을 다시 그린다. */
    rewrite() { for (const one of text) one.redraw() },
    dispose() { for (const pile of [rope, lamps, ...piles]) pile.dispose(); for (const one of new Set(made)) one.dispose() },
  }
}
