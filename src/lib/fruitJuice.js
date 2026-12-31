/**
 * 과즙. 알갱이의 두께를 작은 그림판에 더해 맑은 액체 한 겹을 만들고, 뒤 그림을 굴절시켜 비춰 보인다.
 * 두께가 0으로 스러지는 가장자리는 저절로 투명해진다. 얇은 막, 실, 크기가 제각각인 방울, 안개, 과육 알갱이로 이루어진다.
 */
import { AdditiveBlending, BufferGeometry, Color, CustomBlending, DynamicDrawUsage, Float32BufferAttribute, FramebufferTexture, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, OneFactor, PlaneGeometry, Points, RawShaderMaterial, Scene, UnsignedByteType, Vector2, Vector4, WebGLRenderTarget } from 'three'
import { STUDIO } from './fruitModel.js'

const MAX = 2000, MIST = 900, BITS = 420
// 묽은 즙의 색. 붉은 과일도 피가 아니라 분홍빛 과즙으로 보이게 밝게 잡는다.
const JUICE = { watermelon: '#ff8089', orange: '#ffa733', lemon: '#fff07a', kiwi: '#c8e35a', pomegranate: '#ff5f8d', strawberry: '#ff7b83', blueberry: '#b26bd0', gold: '#ffd066', bulb: '#ffffff' }
// 함께 튀는 알갱이: [색, 크기, 개수, 모양(0 과육, 1 씨, 2 석류알)]
const CHUNKS = {
  watermelon: [['#ff5a5f', 3.4, 9, 0], ['#241410', 3.1, 5, 1]], orange: [['#ff9a1f', 2.9, 10, 0]], lemon: [['#ffe95c', 2.6, 9, 0]], kiwi: [['#a9cc3a', 2.7, 6, 0], ['#17120f', 1.5, 9, 1]],
  pomegranate: [['#e8174b', 4.6, 9, 2]], strawberry: [['#ff5b52', 3, 9, 0], ['#e8bd55', 1.3, 7, 1]], blueberry: [['#7c4a9c', 2.6, 7, 0]], gold: [['#ffc64d', 2.8, 9, 0]],
}
const tintOf = (hex) => new Color().setStyle(hex, '')
const TINTS = Object.fromEntries(Object.entries(JUICE).map(([kind, hex]) => [kind, tintOf(hex)]))
const LIQUID = Object.fromEntries(Object.entries(JUICE).map(([kind, hex]) => [kind, new Color(hex)])) // 빛 계산용(선형)
const PIECES = Object.fromEntries(Object.entries(CHUNKS).map(([kind, list]) => [kind, list.map(([hex, size, amount, shape]) => ({ tint: tintOf(hex), size, amount, shape }))]))

export function createJuice(renderer, scene) {
  const deep = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'), gain = deep ? 1 : 0.05
  const target = new WebGLRenderTarget(4, 4, { type: deep ? HalfFloatType : UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })
  const column = () => new Float32Array(MAX), px = column(), py = column(), vx = column(), vy = column(), size = column(), weight = column(), life = column(), full = column(), color = new Float32Array(MAX * 3)
  // 다음 방울까지 이어진 실: 벌어진 거리와 벌어지는 속도. 가늘어지면 끊어져 둥근 방울이 된다.
  const lx = column(), ly = column(), lu = column(), lv = column(), columns = [px, py, vx, vy, size, weight, life, full, lx, ly, lu, lv]
  const cloud = (max) => ({ max, count: 0, x: new Float32Array(max), y: new Float32Array(max), u: new Float32Array(max), v: new Float32Array(max), life: new Float32Array(max), size: new Float32Array(max), tint: new Float32Array(max * 4), turn: new Float32Array(max) })
  const mist = cloud(MIST), bits = cloud(BITS)
  let count = 0

  const quad = new PlaneGeometry(2, 2), blobs = new InstancedBufferGeometry()
  blobs.setAttribute('position', quad.attributes.position); blobs.setIndex(quad.index)
  const slot = (geometry, name, amount, items, Kind = InstancedBufferAttribute) => { const attribute = new Kind(new Float32Array(amount * items), items); attribute.setUsage(DynamicDrawUsage); geometry.setAttribute(name, attribute); return attribute }
  const place = slot(blobs, 'place', MAX, 4), pull = slot(blobs, 'pull', MAX, 4), heavy = slot(blobs, 'heavy', MAX, 1)
  const field = new Mesh(blobs, new RawShaderMaterial({
    glslVersion: GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor, uniforms: { gain: { value: gain } },
    // place = 자리, 굵기, 늘어난 길이 / pull = 방향, 색 / heavy = 두께 배율(막은 아주 얇다)
    vertexShader: `precision highp float; in vec3 position; in vec4 place, pull; in float heavy; uniform mat4 viewMatrix, projectionMatrix; out vec2 at; out vec4 tint; flat out float stretch;
      void main(){ at=position.xy; stretch=place.w/place.z; at.x*=1.+stretch; vec2 e=vec2(cos(pull.x),sin(pull.x)); vec2 p=at*place.z; tint=vec4(pull.yzw,heavy*place.z); gl_Position=projectionMatrix*viewMatrix*vec4(place.xy+e*p.x+vec2(-e.y,e.x)*p.y,0.,1.); }`,
    fragmentShader: `precision highp float; in vec2 at; in vec4 tint; flat in float stretch; uniform float gain; out vec4 result;
      void main(){ vec2 q=at; float k=clamp(q.x,-stretch,stretch), u=stretch>.01?k/stretch:1.; q.x-=k; float long_=min(1.,stretch*.5), w=mix(1.,.72+.28*u*u,long_), d=dot(q,q)/(w*w); if(d>1.) discard;
        // 이어진 실은 마디에서 두 토막이 겹치므로 끝을 옅게 해 매끈하게 잇는다.
        float f=(1.-d)*sqrt(1.-d)*w*tint.w*gain*mix(1.,1.-.52*smoothstep(.55,1.,abs(u)),long_); result=vec4(tint.rgb*f,f); }`,
  }))
  field.frustumCulled = false
  const pool = new Scene(); pool.add(field)

  let behind = null
  const uniforms = { field: { value: target.texture }, back: { value: null }, texel: { value: new Vector2(1, 1) }, reach: { value: 1 }, bend: { value: new Vector2() }, power: { value: 1 }, gain: { value: gain }, area: { value: new Vector4(0, 0, 1, 1) } }
  const surface = new Mesh(quad, new RawShaderMaterial({
    glslVersion: GLSL3, uniforms, transparent: true, depthTest: false, depthWrite: false,
    // 즙이 있는 네모 안만 칠한다.
    vertexShader: 'precision highp float; in vec3 position; uniform vec4 area; out vec2 uv; void main(){ uv=mix(area.xy,area.zw,position.xy*.5+.5); gl_Position=vec4(uv*2.-1.,0.,1.); }',
    fragmentShader: `precision highp float; in vec2 uv; out vec4 result; uniform sampler2D field, back; uniform vec2 texel, bend; uniform float power, reach, gain; ${STUDIO}
      float thick(vec2 p){ return texture(field,p).a/gain; }
      void main(){ vec4 f=texture(field,uv); float t=f.a/gain; if(t<.02) discard;
        vec2 g=vec2(thick(uv+vec2(texel.x,0.))-thick(uv-vec2(texel.x,0.)),thick(uv+vec2(0.,texel.y))-thick(uv-vec2(0.,texel.y)))/reach;
        vec3 n=normalize(vec3(-g*1.15,1.)), tint=clamp(f.rgb/f.a,.01,1.); float nv=n.z, body=smoothstep(.02,.55,t); vec3 r=vec3(2.*nv*n.xy,2.*nv*nv-1.);
        // 두꺼울수록 색이 짙어지는 맑은 액체. 뒤에 있는 과일이 휘어져 비친다.
        vec3 bg=pow(texture(back,uv-n.xy*bend*min(t,5.)).rgb,vec3(2.2)), clear=exp(log(tint)*min(t,7.)*.17);
        float glow=1.-exp(-t*.30), slant=clamp(abs(n.x)*.95-n.y*.30,0.,1.); vec3 lit=tint*glow*(.16+1.75*slant*slant)*(.25+.75*power);
        float fres=.025+.6*pow(1.-nv,4.); vec3 shine=vec3(1.,.985,.96)*studio(r,.97)*fres*smoothstep(.12,1.1,t)*power;
        vec3 seen=bg*clear+pow(film(lit+min(shine,vec3(3.))),vec3(2.2)); result=vec4(pow(seen,vec3(1./2.2)),body); }`,
  }))
  surface.frustumCulled = false; surface.renderOrder = 20; surface.visible = false

  const swarm = (list, blending, vertexShader, fragmentShader) => {
    const shape = new BufferGeometry(), spot = slot(shape, 'position', list.max, 3, Float32BufferAttribute), tint = slot(shape, 'tint', list.max, 4, Float32BufferAttribute), turn = slot(shape, 'turn', list.max, 1, Float32BufferAttribute), scale = { value: 2 }, light = { value: 1 }
    const points = new Points(shape, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { scale, power: light }, transparent: true, depthTest: false, depthWrite: false, blending, vertexShader, fragmentShader }))
    points.frustumCulled = false
    return { list, points, spot, tint, turn, scale, light }
  }
  const POINT = 'precision highp float; in vec3 position; in vec4 tint; in float turn; uniform mat4 modelViewMatrix, projectionMatrix; uniform float scale; out vec4 c; flat out float a; void main(){ c=tint; a=turn; gl_PointSize=max(1.5,scale*position.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,0.,1.); }'
  const haze = swarm(mist, AdditiveBlending, POINT, 'precision highp float; in vec4 c; out vec4 result; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float g=(1.-d)*(1.-d)*c.a; result=vec4(c.rgb*g,g); }')
  // 과육·씨·석류알. c.a에 모양을 담는다.
  const crumbs = swarm(bits, 1, POINT, `precision highp float; in vec4 c; flat in float a; uniform float power; out vec4 result;
    void main(){ vec2 q=(gl_PointCoord-.5)*2.; q.y=-q.y; vec2 p=vec2(cos(a)*q.x+sin(a)*q.y,cos(a)*q.y-sin(a)*q.x); float th=atan(p.y,p.x), kind=floor(c.a+.5), r;
      if(kind<.5) r=length(p*vec2(1.,1.45))*(1.25+.16*sin(th*3.+a*5.)+.10*sin(th*5.-a*9.)); else if(kind<1.5) r=length(vec2(p.x*1.1,p.y*1.9/(1.-p.x*.45))); else r=length(p*vec2(1.08,1.3))*(1.1+.06*cos(th*3.));
      float edge=1.-smoothstep(.80,1.,r); if(edge<=0.) discard; float h=sqrt(max(0.,1.-r*r)); vec3 n=normalize(vec3(q*.9,h+.15)); float back=max(0.,abs(n.x)-.35)*1.3, top=max(0.,dot(n,vec3(-.3,.55,.78)));
      vec3 col=c.rgb*(.58+.50*top+back*.6); if(kind>1.5) col=mix(col,vec3(1.,.72,.74),.30*(1.-h)); col+=vec3(1.)*smoothstep(.93,.985,dot(n,normalize(vec3(-.42,.60,.68))))*.75; result=vec4(col*power,edge*(kind<.5?.86:1.)); }`)
  haze.points.renderOrder = 21; crumbs.points.renderOrder = 19
  scene.add(crumbs.points, surface, haze.points)

  const drop = (x, y, u, v, thickness, seconds, tint, link, heft = 1) => {
    if (count >= MAX) return
    px[count] = x; py[count] = y; vx[count] = u; vy[count] = v; size[count] = thickness; weight[count] = heft; life[count] = full[count] = seconds; color.set([tint.r, tint.g, tint.b], count * 3)
    lx[count] = ly[count] = 0.001; lu[count] = link ? link[0] : 0; lv[count] = link ? link[1] : 0; count++
  }
  /** 속도가 조금씩 다른 방울을 한 줄로 잇는다. at(k)는 k번째 방울의 속도, thick(k)는 굵기. */
  const string = (x, y, n, at, thick, seconds, tint) => {
    for (let j = 0; j < n; j++) { const [u, v] = at(j), next = j < n - 1 ? at(j + 1) : null; drop(x, y, u, v, thick(j), seconds, tint, next && [next[0] - u, next[1] - v]) }
  }
  const speck = (list, x, y, u, v, seconds, tint, white, wide, last = 1) => {
    if (list.count >= list.max) return
    const i = list.count++
    list.x[i] = x; list.y[i] = y; list.u[i] = u; list.v[i] = v; list.life[i] = seconds; list.size[i] = wide; list.turn[i] = Math.random() * 6.283
    list.tint.set([tint.r + (1 - tint.r) * white, tint.g + (1 - tint.g) * white, tint.b + (1 - tint.b) * white, last], i * 4)
  }
  const flow = (list, dt, drag, weightOf) => {
    const keep = Math.exp(-drag * dt), { x, y, u, v, life: left, size: wide, tint, turn } = list
    for (let i = 0; i < list.count; i++) {
      left[i] -= dt
      if (left[i] <= 0) { const last = --list.count; for (const values of [x, y, u, v, left, wide, turn]) values[i] = values[last]; tint.copyWithin(i * 4, last * 4, last * 4 + 4); i--; continue }
      u[i] *= keep; v[i] = v[i] * keep - weightOf * dt; x[i] += u[i] * dt; y[i] += v[i] * dt; turn[i] += (3 + (i % 5)) * dt
    }
  }
  const pour = ({ list, points, spot, tint, turn, light }, power, alphaOf) => {
    const d = spot.array, t = tint.array
    for (let i = 0; i < list.count; i++) { d[i * 3] = list.x[i]; d[i * 3 + 1] = list.y[i]; d[i * 3 + 2] = list.size[i] * Math.min(1, list.life[i] * 5); t[i * 4] = list.tint[i * 4]; t[i * 4 + 1] = list.tint[i * 4 + 1]; t[i * 4 + 2] = list.tint[i * 4 + 2]; t[i * 4 + 3] = alphaOf(i) }
    turn.array.set(list.turn.subarray(0, list.count))
    for (const attribute of [spot, tint, turn]) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, list.count * attribute.itemSize); attribute.needsUpdate = true }
    points.geometry.setDrawRange(0, list.count); points.visible = list.count > 0; light.value = power
  }

  return {
    /** 칼이 지나간 자리: x, y는 단면 한가운데, r은 반지름, along은 칼 방향, across는 갈라지는 방향 */
    splash({ x, y, r, along, across, vx: bx, vy: by, kind, spread, rich = 1 }) {
      const tint = LIQUID[kind], fog = TINTS[kind], rand = (a, b) => a + Math.random() * (b - a), k = 1.16 * (r / 42) ** 0.62, fling = (r / 42) ** 0.9, thin = Math.max(0.3, 1 - count / MAX) * rich
      const beads = () => 0.55 + 2.3 * Math.random() ** 4 // 작은 방울은 많고 큰 방울은 드물다
      for (let i = 0; i < 13 * thin; i++) {
        // 갈라진 틈에 잠깐 펼쳐지는 아주 얇은 막
        const edge = rand(-0.95, 0.95), side = rand(-0.9, 0.9), w = side * spread
        drop(x + along[0] * edge * r * 0.9, y + along[1] * edge * r * 0.9, bx + across[0] * w + along[0] * edge * 60 * fling, by + across[1] * w + along[1] * edge * 60 * fling, rand(8, 15) * k, rand(0.22, 0.5), tint, null, rand(0.05, 0.11))
      }
      const strands = Math.round(20 * thin)
      for (let i = 0; i < strands; i++) {
        // 두 반쪽을 잇는 실: 양끝은 반쪽을 따라가고, 가운데는 늘어나 끊어진다.
        const edge = Math.cos(rand(0.02, 0.98) * Math.PI), lean = (rand(-55, 55) + edge * rand(20, 90)) * fling, pull = rand(0.4, 1.2), lift = rand(-10, 60) * fling, sag = rand(-46, 46) * fling, fat = 0.45 + Math.random() ** 3 * 1.1
        string(x + along[0] * edge * r * 0.95, y + along[1] * edge * r * 0.95, 7, (j) => { const u = j / 3 - 1, w = u * spread * pull, bow = (1 - u * u) * sag; return [bx + across[0] * w + along[0] * (lean + bow), by + across[1] * w + along[1] * (lean + bow) + lift * (1 - u * u)] }, (j) => (0.8 + 0.9 * Math.abs(j / 3 - 1) ** 2) * k * fat * rand(0.8, 1.3), rand(0.45, 0.85), tint)
      }
      const jets = Math.round(32 * thin)
      for (let i = 0; i < jets; i++) {
        // 단면 둘레에서 솟는 왕관: 가는 물줄기가 휘며 뻗다가 방울로 흩어진다.
        const side = i % 2 ? 1 : -1, edge = Math.cos(rand(0, 1) * Math.PI), reach = rand(0.35, 1), out = (edge * rand(130, 330) + rand(-40, 40)) * reach * fling, off = side * rand(50, 230) * reach * fling, bend = rand(-90, 90) * fling, fat = 0.45 + Math.random() ** 2 * 0.9
        string(x + along[0] * edge * r * 0.97, y + along[1] * edge * r * 0.97, 7, (j) => { const u = 0.18 + 0.82 * j / 6; return [bx + along[0] * out * u + across[0] * (off * u + bend * u * u), by + along[1] * out * u + across[1] * (off * u + bend * u * u) + (75 * u - 20 * u * u) * fling] }, (j) => (j === 6 ? rand(1.1, 2.1) : (1.5 - j * 0.17) * rand(0.75, 1.3)) * k * fat, rand(0.5, 0.95), tint)
      }
      for (let i = 0; i < 58 * thin; i++) { const a = rand(-0.9, 0.9), way = Math.random() < 0.72 ? 1 : -1, fast = rand(90, 620) * fling; drop(x + along[0] * r * rand(-0.8, 1), y + along[1] * r * rand(-0.8, 1), bx + (along[0] * Math.cos(a) * way + across[0] * Math.sin(a)) * fast, by + (along[1] * Math.cos(a) * way + across[1] * Math.sin(a)) * fast + rand(0, 90), beads() * k, rand(0.45, 1.1), tint) }
      for (let i = 0; i < 92 * thin; i++) { const a = rand(0, 6.283), fast = rand(15, 430) * fling; speck(mist, x + along[0] * r * rand(-1, 1), y + along[1] * r * rand(-1, 1), bx + Math.cos(a) * fast + along[0] * 110, by + Math.sin(a) * fast, rand(0.25, 0.75), fog, rand(0.1, 0.5), rand(1, 2.4), rand(0.25, 0.9)) }
      // 고운 안개는 크고 옅은 점으로 깐다.
      for (let i = 0; i < 12 * thin; i++) { const a = rand(0, 6.283), fast = rand(20, 210) * fling; speck(mist, x + along[0] * r * rand(-0.8, 0.8), y + along[1] * r * rand(-0.8, 0.8), bx + Math.cos(a) * fast, by + Math.sin(a) * fast, rand(0.3, 0.6), fog, 0.1, rand(20, 44) * k, 0.05) }
      for (const piece of PIECES[kind] ?? []) for (let i = 0; i < piece.amount * 1.7 * Math.min(1, thin); i++) { const a = rand(0, 6.283), fast = rand(40, 330) * fling, edge = rand(-0.85, 0.85); speck(bits, x + along[0] * edge * r, y + along[1] * edge * r, bx + Math.cos(a) * fast * 0.6 + along[0] * edge * fast, by + Math.sin(a) * fast * 0.6 + along[1] * edge * fast + 60, rand(0.7, 1.3), piece.tint, rand(0, 0.18), piece.size * rand(1.3, 2.7) * k, piece.shape) }
    },
    /** 전구가 깨지며 흩어지는 유리 가루 */
    shards(x, y, bx, by) { for (let i = 0; i < 130; i++) { const a = Math.random() * 6.283, fast = 60 + Math.random() * 560; speck(mist, x, y, bx + Math.cos(a) * fast, by + Math.sin(a) * fast, 0.4 + Math.random() * 0.7, TINTS.bulb, 1, 1.5 + Math.random() ** 3 * 6) } },

    step(dt) {
      const drag = Math.exp(-1.5 * dt)
      for (let i = 0; i < count; i++) {
        life[i] -= dt
        if (life[i] <= 0) { count--; for (const values of columns) values[i] = values[count]; color.copyWithin(i * 3, count * 3, count * 3 + 3); i--; continue }
        vx[i] *= drag; vy[i] = vy[i] * drag - 640 * dt; px[i] += vx[i] * dt; py[i] += vy[i] * dt
        lu[i] *= drag; lv[i] *= drag; lx[i] += lu[i] * dt; ly[i] += lv[i] * dt
      }
      flow(mist, dt, 3.4, 260); flow(bits, dt, 0.9, 700)
    },
    resize(width, height, ratio, unit) {
      const k = Math.min(1, 1.4 / ratio), wide = Math.round(width * ratio), high = Math.round(height * ratio)
      target.setSize(Math.max(4, Math.round(wide * k)), Math.max(4, Math.round(high * k)))
      // 기울기는 화면 크기와 상관없이 같은 거리(u)에서 잰다.
      const reach = 1.5 / k / ratio / unit
      uniforms.texel.value.set(1.5 / target.width, 1.5 / target.height); uniforms.reach.value = reach * 2; uniforms.bend.value.set(2.6 * unit / width, 2.6 * unit / height)
      haze.scale.value = crumbs.scale.value = unit * ratio
      behind?.dispose(); behind = new FramebufferTexture(wide, high); behind.minFilter = behind.magFilter = LinearFilter; uniforms.back.value = behind
    },
    /** 본 화면을 그리기 전에 두께 그림판을 먼저 채운다. */
    prepare(camera, power) {
      surface.visible = count > 0; uniforms.power.value = power
      pour(haze, 1, (i) => Math.min(1, mist.life[i] * 3) * mist.tint[i * 4 + 3] * Math.max(power, 0.8)); pour(crumbs, power, (i) => bits.tint[i * 4 + 3])
      if (!count) return
      const p = place.array, q = pull.array, h = heavy.array
      let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity
      for (let i = 0; i < count; i++) {
        const o = i * 4, c = i * 3, fade = Math.min(1, life[i] / (full[i] * 0.5)), long = Math.hypot(lx[i], ly[i]), film = weight[i] < 0.5
        // 늘어난 만큼 가늘어지고, 너무 가늘어지면 끊겨 둥근 방울로 돌아간다. 막은 번지며 옅어진다.
        let wide = size[i] * 1.75 * (0.35 + 0.65 * fade) * Math.max(0.42, 1 / Math.sqrt(1 + long / (size[i] * 7))), half = long / 2, x = px[i] + lx[i] / 2, y = py[i] + ly[i] / 2
        if (long > size[i] * (9 + (i * 7) % 9) || (lu[i] === 0 && lv[i] === 0)) { lu[i] = lv[i] = 0; half = 0; x = px[i]; y = py[i]; wide = size[i] * 1.45 * (0.35 + 0.65 * fade) }
        if (film) wide = size[i] * (1.9 - 0.9 * fade)
        const pad = wide + half
        if (x - pad < left) left = x - pad; if (x + pad > right) right = x + pad; if (y - pad < low) low = y - pad; if (y + pad > high) high = y + pad
        p[o] = x; p[o + 1] = y; p[o + 2] = wide; p[o + 3] = half; q[o] = Math.atan2(ly[i], lx[i]); q[o + 1] = color[c]; q[o + 2] = color[c + 1]; q[o + 3] = color[c + 2]; h[i] = film ? weight[i] * fade : weight[i]
      }
      for (const attribute of [place, pull, heavy]) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, count * attribute.itemSize); attribute.needsUpdate = true }
      blobs.instanceCount = count
      const w = camera.right - camera.left, t = camera.top - camera.bottom, unit = (value) => Math.min(1, Math.max(0, value))
      uniforms.area.value.set(unit((left - camera.left) / w), unit((low - camera.bottom) / t), unit((right - camera.left) / w), unit((high - camera.bottom) / t))
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(pool, camera); renderer.setRenderTarget(null)
    },
    /** 과일까지 그린 화면을 떠 두면 액체가 그 그림을 굴절시킨다. */
    refract() { if (count) renderer.copyFramebufferToTexture(behind) },
    clear() { count = mist.count = bits.count = 0 },
    dispose() { target.dispose(); behind?.dispose(); quad.dispose(); blobs.dispose(); field.material.dispose(); surface.material.dispose(); for (const { points } of [haze, crumbs]) { points.geometry.dispose(); points.material.dispose() } },
  }
}
