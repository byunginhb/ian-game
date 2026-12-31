/** 과일의 모양과 조명. 통과일과 갈라진 반쪽을 한 셰이더로 그리고, 반쪽은 칼이 지나간 평면에서 정확히 잘린다. */
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, GLSL3, Group, Mesh, RawShaderMaterial, SphereGeometry, Vector4 } from 'three'

/** 반지름 = a + b·y² + c·y + ribs·cos(6φ) + top·e^(-(1-y)·topK) + bottom·e^(-(1+y)·bottomK) */
const SHAPES = {
  watermelon: { a: 1, b: 0.07 },
  orange: { a: 1, b: -0.07, top: -0.05, topK: 40 },
  lemon: { a: 0.88, b: 0.12, top: 0.2, topK: 16, bottom: 0.15, bottomK: 14 },
  kiwi: { a: 0.92, b: 0.15 },
  pomegranate: { a: 1, b: -0.05, ribs: 0.016, top: 0.12, topK: 26 },
  strawberry: { a: 0.86, b: -0.02, c: -0.18, bottom: 0.2, bottomK: 4 },
  blueberry: { a: 1, b: -0.13, top: -0.07, topK: 14 },
  gold: { a: 1, b: -0.05, c: 0.06, top: -0.26, topK: 13, bottom: -0.12, bottomK: 14 },
}

/** 촬영장 조명: 뒤쪽 양옆의 긴 조명 두 줄, 위 조명, 앞쪽 작은 창. 반사 방향만 알면 바로 계산된다. */
export const STUDIO = /* glsl */`
float lamp(vec3 r, vec3 c, vec3 u, vec3 v, vec2 size, float soft){ float z=dot(r,c); if(z<=.02) return 0.; vec2 p=abs(vec2(dot(r,u),dot(r,v)))/z, e=1.-smoothstep(size-soft,size+soft,p); return e.x*e.y; }
float studio(vec3 r, float gloss){ float s=mix(.55,.035,gloss), k=mix(.35,1.,gloss);
  float left=lamp(r,vec3(-.829,.10,-.55),vec3(-.553,0.,.833),vec3(.083,.995,.055),vec2(.15,.95),s);
  float right=lamp(r,vec3(.853,.06,-.518),vec3(.519,0.,.855),vec3(-.051,.998,.031),vec2(.11,.95),s);
  float top=lamp(r,vec3(0.,.94,-.34),vec3(1.,0.,0.),vec3(0.,.34,.94),vec2(.75,.14),s);
  float window=lamp(r,vec3(-.42,.60,.68),vec3(.851,0.,.525),vec3(-.315,.80,-.51),vec2(.17,.24),s);
  return k*(left*10.+right*8.+top*5.+window*1.5); }
vec3 film(vec3 c){ c*=.92; return pow(clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.),vec3(1./2.2)); }
`
const HEAD = 'precision highp float; precision highp int;\n'
const BODY_VERTEX = /* glsl */`
in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; uniform vec4 shape, tips, plane; uniform float ribs;
out vec3 local, bump; out vec3 facing; out vec2 disc; flat out float cap;
float R(vec3 d){ float y=d.y; return shape.x+shape.y*y*y+shape.z*y+ribs*cos(atan(d.z,d.x)*6.)*(1.-y*y)+tips.x*exp(-(1.-y)*tips.y)+tips.z*exp(-(1.+y)*tips.w); }
vec3 slope(vec3 d){ vec3 t=normalize(abs(d.y)<.98?cross(vec3(0,1,0),d):vec3(1,0,0)), b=cross(d,t); float e=.02, r=R(d); return normalize(d*r-t*(R(normalize(d+t*e))-r)/e-b*(R(normalize(d+b*e))-r)/e); }
void main(){
#ifdef HALF
  vec3 n=plane.xyz, up=abs(n.y)<.97?vec3(0,1,0):vec3(0,0,1), b=normalize(up-n*dot(up,n)), t=cross(b,n), q=t*position.x+b*position.y, c=n*plane.w; float k=position.z, rho=.9;
  for(int i=0;i<7;i++){ float r=R(normalize(c+q*rho)); rho=sqrt(max(.02,r*r-plane.w*plane.w)); }
  vec3 p; cap=k>.0005?1.:0.;
  if(cap>.5){ p=c+q*rho*min(1.,1.-(k-.001)); facing=n; disc=position.xy*min(1.,1.-(k-.001)); bump=n; }
  else { vec3 rim=normalize(c+q*rho); float a=acos(clamp(-dot(rim,n),-1.,1.))*(k+1.); vec3 d=normalize(-n*cos(a)+q*sin(a)); p=k>-.0005?c+q*rho:d*R(d); facing=slope(normalize(p)); disc=vec2(0); bump=normalize(p); }
#else
  vec3 d=normalize(position), p=d*R(d); facing=slope(d); cap=0.; disc=vec2(0); bump=d;
#endif
  local=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`
const BODY_FRAGMENT = /* glsl */`
in vec3 local, bump; in vec3 facing; in vec2 disc; flat in float cap; out vec4 result;
uniform mat4 modelViewMatrix; uniform samplerCube skin, skinRelief; uniform sampler2D flesh, fleshRelief; uniform vec4 plane; uniform float power, metal, glow;
void main(){
  vec3 albedo, n; float gloss, through, shiny=0.;
  if(cap>.5){ vec2 uv=.5+disc*.4717; albedo=texture(flesh,uv).rgb; vec4 k=texture(fleshRelief,uv); vec3 up=abs(plane.y)<.97?vec3(0,1,0):vec3(0,0,1), b=normalize(up-plane.xyz*dot(up,plane.xyz)), t=cross(b,plane.xyz); vec3 m=k.xyz*2.-1.; n=normalize(t*m.x+b*m.y+plane.xyz*m.z); gloss=k.a; through=.62; }
  else { vec3 d=normalize(local); albedo=texture(skin,d).rgb; vec4 k=texture(skinRelief,d); n=normalize(normalize(facing)+(k.xyz*2.-1.)-d); gloss=k.a; through=.10; shiny=metal; }
  albedo=pow(albedo,vec3(2.2));
  n=normalize(mat3(modelViewMatrix)*n); float nv=clamp(n.z,0.,1.);
  vec3 r=vec3(2.*nv*n.xy,2.*nv*n.z-1.); if(n.z<=0.) r=vec3(n.xy,-1.);
  float back=max(0.,dot(n,vec3(-.80,.18,-.45))+.18)*1.25+max(0.,dot(n,vec3(.83,.10,-.45))+.16)*1.0, over=max(0.,dot(n,vec3(0.,.92,.05))+.12)*.42, fill=max(0.,dot(n,vec3(-.30,.42,.86))+.08)*.60;
  vec3 light=vec3(back*vec3(1.,.985,.96)+over+fill*vec3(1.,.99,.97));
  float edge=pow(1.-nv,5.), fres=.04+.96*edge*mix(.25,1.,gloss);
  float shineAt=studio(r,gloss);
  vec3 col=albedo*light*(1.-shiny*.75)+albedo*albedo*through*(1.1+.5*back)+albedo*through*.42;
  col+=mix(vec3(fres),albedo*(1.1+edge),shiny)*(shineAt+.05*shiny*(1.+r.y))*mix(1.,.55,shiny);
  col+=albedo*(1.-gloss)*edge*1.5*(.3+back);
  if(shiny>.5) col+=albedo*(.18+.32*smoothstep(-.6,.9,r.y))*.8;
  result=vec4(film(col*power+albedo*glow),1.); }`
const TRIM_VERTEX = /* glsl */`
in vec3 position, normal, color; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 local, facing, tint;
void main(){ local=position; facing=normal; tint=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`
const TRIM_FRAGMENT = /* glsl */`
in vec3 local, facing, tint; out vec4 result; uniform mat4 modelViewMatrix; uniform vec4 plane; uniform float power, metal;
void main(){ if(dot(local,plane.xyz)>plane.w) discard; vec3 n=normalize(mat3(modelViewMatrix)*facing); if(n.z<0.) n=-n; vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);
  float back=max(0.,dot(n,vec3(-.80,.18,-.45))+.35)+max(0.,dot(n,vec3(.83,.10,-.45))+.3), fill=max(0.,dot(n,vec3(-.30,.42,.86)))*.7+.08, edge=pow(1.-n.z,5.); vec3 col=tint*(back+fill)+mix(vec3(.05+.9*edge),tint*1.4,metal)*studio(r,.55)*.6;
  result=vec4(film(col*power),1.); }`
const NOWHERE = [0, 1, 0, 9]

/** 반쪽의 점: (cos, sin, k). k<0은 둥근 껍질, k>0은 단면. 테두리는 두 번 넣어 날카롭게 둔다. */
function halfGeometry(around = 56) {
  const rows = [-1, -0.94, -0.84, -0.72, -0.6, -0.48, -0.36, -0.24, -0.13, -0.05, 0, 0.001, 0.4, 1.001], points = [], index = []
  for (const k of rows) for (let i = 0; i <= around; i++) { const a = (i / around) * Math.PI * 2; points.push(Math.cos(a), Math.sin(a), k) }
  for (let r = 0; r < rows.length - 1; r++) { if (rows[r] === 0) continue; for (let i = 0; i < around; i++) { const a = r * (around + 1) + i, b = a + around + 1; index.push(a, a + 1, b, a + 1, b + 1, b) } }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(index)
}

const srgb = (hex) => new Color(hex).toArray()
/** 꽃받침·꼭지·왕관. 얇은 띠를 휘어서 만든다. */
function strips(list) {
  const points = [], normals = [], colors = [], index = []
  for (const { rows, tint, tip = tint } of list) {
    const base = points.length / 3, wide = rows[0].length
    rows.forEach((row, r) => row.forEach((point, i) => {
      const a = rows[Math.min(r + 1, rows.length - 1)][i], b = rows[Math.max(r - 1, 0)][i], c = row[Math.min(i + 1, wide - 1)], d = row[Math.max(i - 1, 0)]
      const u = a.map((v, j) => v - b[j]), w = c.map((v, j) => v - d[j]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], size = Math.hypot(...n) || 1, t = r / (rows.length - 1)
      points.push(...point); normals.push(...n.map((v) => v / size)); colors.push(...tint.map((v, j) => v + (tip[j] - v) * t))
      if (r && i) { const at = base + r * wide + i; index.push(at, at - 1, at - wide, at - 1, at - wide - 1, at - wide) }
    }))
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setAttribute('normal', new Float32BufferAttribute(normals, 3)).setAttribute('color', new Float32BufferAttribute(colors, 3)).setIndex(index)
}
/** path(t) → [가운데 반지름, 높이, 반너비]인 잎을 둘레에 count장 두른다. */
const leaves = (count, path, tint, tip, wobble = 0) => Array.from({ length: count }, (_, i) => {
  const a = (i / count) * Math.PI * 2 + (i % 2) * wobble, long = 1 - (i % 3) * 0.09
  return { tint, tip, rows: Array.from({ length: 8 }, (__, r) => { const [out, high, half] = path(r / 7, i); return [-1, -0.5, 0, 0.5, 1].map((s) => { const x = out * long, z = s * half, lift = high - (1 - Math.abs(s)) * half * 0.35; return [Math.cos(a) * x - Math.sin(a) * z, lift, Math.sin(a) * x + Math.cos(a) * z] }) }) }
})
const tube = (points, radius, tint, tip) => ({ tint, tip, rows: points.map(([x, y, z], i) => { const thick = radius * (1 - 0.25 * Math.sin((i / points.length) * 3)); return Array.from({ length: 9 }, (_, s) => { const a = (s / 8) * Math.PI * 2; return [x + Math.cos(a) * thick, y, z + Math.sin(a) * thick] }) }) })

const TRIMS = {
  strawberry: () => [...leaves(9, (t) => [0.06 + t * 0.72, 0.67 + Math.sin(t * 2.2) * 0.10 - t * t * 0.20, 0.15 * Math.sin(Math.min(1, t * 1.25 + 0.16) * Math.PI) + 0.004], srgb('#5d9a2c'), srgb('#2e6a14'), 0.14), tube([[0, 0.62, 0], [0.01, 0.8, 0], [0.04, 0.95, 0.01], [0.09, 1.07, 0.02]], 0.05, srgb('#8fb857'), srgb('#5f8a35'))],
  pomegranate: () => leaves(6, (t) => [0.15 + t * 0.10 + t * t * 0.16, 1.0 + t * 0.36, 0.125 * (1 - t * t) + 0.004], srgb('#a8321f'), srgb('#d98a4e')),
  watermelon: () => [tube([[0, 1.02, 0], [0.01, 1.1, 0], [0.05, 1.18, 0.01], [0.12, 1.24, 0.03], [0.2, 1.26, 0.03]], 0.045, srgb('#7d8f43'), srgb('#5c5427'))],
  gold: () => [tube([[0, 0.74, 0], [0.01, 0.9, 0], [0.04, 1.06, 0.01], [0.1, 1.2, 0.02]], 0.04, srgb('#8a5a1c'), srgb('#d8a03c')), { ...leaves(1, (t) => [0.05 + t * 0.52, 0.98 + Math.sin(t * 2.4) * 0.16, 0.15 * Math.sin(Math.min(1, t + 0.08) * Math.PI) + 0.003], srgb('#e2a63a'), srgb('#ffd978'))[0] }],
}

const CORE_FRAGMENT = /* glsl */`
in vec3 local, facing, tint; out vec4 result; uniform mat4 modelViewMatrix; uniform float power, burn;
void main(){ vec3 n=normalize(mat3(modelViewMatrix)*facing); float nv=abs(n.z); vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.); float edge=pow(1.-nv,3.);
  vec3 warm=burn*vec3(1.,.42,.10)*(.03+.16*exp(-dot(local.xy,local.xy)*4.)); float spec=studio(r,.95)*(.07+.9*edge)+edge*.55; vec3 c=film(warm+vec3(spec)*power); result=vec4(c,clamp(.10+max(c.r,max(c.g,c.b)),0.,1.)); }`
const GLOW_FRAGMENT = 'in vec3 local, facing, tint; out vec4 result; uniform float burn; void main(){ float d=length(local.xy); float g=exp(-d*d*7.)*.42+exp(-d*d*75.)*1.1; g*=smoothstep(1.,.75,d)*burn; result=vec4(vec3(1.,.52,.18)*g,g); }'

export function createModels(bakery) {
  const whole = new SphereGeometry(1, 56, 40), half = halfGeometry(), ball = new SphereGeometry(1, 40, 28), power = { value: 1 }
  const trims = new Map(), looks = new Map(), made = new Set()
  const base = (vertexShader, fragmentShader, uniforms, extra) => { const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: HEAD + vertexShader, fragmentShader: HEAD + STUDIO + fragmentShader, uniforms: { power, ...uniforms }, ...extra }); made.add(material); return material }

  function body(kind, cut) {
    const look = bakery.get(kind), { a, b = 0, c = 0, ribs = 0, top = 0, topK = 20, bottom = 0, bottomK = 20 } = SHAPES[kind]
    return base(BODY_VERTEX, BODY_FRAGMENT, {
      shape: { value: new Vector4(a, b, c, 0) }, tips: { value: new Vector4(top, topK, bottom, bottomK) }, ribs: { value: ribs }, plane: { value: new Vector4(...NOWHERE) }, metal: { value: kind === 'gold' ? 1 : 0 }, glow: { value: 0 },
      skin: { value: look.skin.texture }, skinRelief: { value: look.skinRelief.texture }, flesh: { value: look.flesh.texture }, fleshRelief: { value: look.fleshRelief.texture },
    }, cut ? { defines: { HALF: 1 }, side: DoubleSide } : {})
  }
  const trimOf = (kind) => { if (!trims.has(kind)) trims.set(kind, TRIMS[kind] ? strips(TRIMS[kind]()) : null); return trims.get(kind) }

  function build(kind, cut) {
    const group = new Group(), material = body(kind, cut), trim = trimOf(kind)
    const mesh = new Mesh(cut ? half : whole, material); mesh.frustumCulled = false
    group.add(mesh)
    if (trim) { const extra = new Mesh(trim, base(TRIM_VERTEX, TRIM_FRAGMENT, { plane: material.uniforms.plane, metal: { value: kind === 'gold' ? 0.8 : 0 } }, { side: DoubleSide })); extra.frustumCulled = false; group.add(extra) }
    group.userData = { kind, cut, plane: material.uniforms.plane.value, glow: material.uniforms.glow }
    return group
  }

  function buildBulb() {
    const group = new Group(), threads = [], burn = { value: 1 }
    for (let i = 0; i <= 22; i++) { const t = i / 22; threads.push([0, 0.86 + t * 0.62, 0]) }
    const metal = { tint: srgb('#c9ccd2'), tip: srgb('#8b8f98'), rows: threads.map(([, y], i) => { const r = i > 19 ? 0.36 * (1 - (i - 19) / 3.4) : 0.36 + Math.sin(i * 1.9) * 0.035; return Array.from({ length: 21 }, (_, s) => { const a = (s / 20) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r] }) }) }
    // 만지면 안 된다는 표시: 유리와 쇠 사이의 빨간 띠
    const band = { tint: srgb('#d8140c'), tip: srgb('#d8140c'), rows: [0.7, 0.75, 0.8, 0.86].map((y) => Array.from({ length: 21 }, (_, s) => { const a = (s / 20) * Math.PI * 2; return [Math.cos(a) * (0.66 - (y - 0.7) * 1.8), y, Math.sin(a) * (0.66 - (y - 0.7) * 1.8)] })) }
    const plane = { value: new Vector4(...NOWHERE) }, solid = new Mesh(strips([metal, band]), base(TRIM_VERTEX, TRIM_FRAGMENT, { plane, metal: { value: 0.35 } }, { side: DoubleSide }))
    const coil = Array.from({ length: 46 }, (_, i) => { const t = i / 45, x = -0.34 + t * 0.68; return [x, Math.cos(i * 1.45) * 0.05 + 0.10 - Math.sin(t * Math.PI) * 0.12, Math.sin(i * 1.45) * 0.05] })
    const wire = strips([{ tint: [1, 0.8, 0.4], rows: coil.map(([x, y, z]) => [[x, y - 0.02, z], [x, y + 0.02, z]]) }, ...[-1, 1].map((s) => ({ tint: [0.5, 0.4, 0.3], rows: [[s * 0.34, 0.1], [s * 0.2, 0.5], [s * 0.13, 0.86]].map(([x, y]) => [[x - 0.012, y, 0], [x + 0.012, y, 0]]) }))])
    const filament = new Mesh(wire, base(TRIM_VERTEX, 'in vec3 local, facing, tint; out vec4 result; uniform float burn; void main(){ result=vec4(tint*mix(.22,1.3,burn),1.); }', { burn }, { side: DoubleSide }))
    const glassShape = ball.clone(), spot = glassShape.attributes.position
    glassShape.setAttribute('color', new Float32BufferAttribute(new Float32Array(spot.count * 3), 3))
    const glass = new Mesh(glassShape, base(TRIM_VERTEX, CORE_FRAGMENT, { burn }, { transparent: true, depthWrite: false })), halo = new Mesh(glassShape, base('in vec3 position, normal, color; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 local, facing, tint; void main(){ facing=normal; tint=color; local=position; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); float s=length(modelViewMatrix[0].xyz)*2.5; c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }', GLOW_FRAGMENT, { burn }, { transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending }))
    halo.renderOrder = 3; glass.renderOrder = 2
    for (const mesh of [solid, filament, glass, halo]) { mesh.frustumCulled = false; group.add(mesh) }
    group.userData = { kind: 'bulb', burn, geometries: [solid.geometry, wire, glassShape] }
    return group
  }

  const key = (kind, cut) => `${kind}${cut ? '-half' : ''}`
  return {
    power,
    /** 쓰고 난 모형은 돌려받아 다시 쓴다. */
    take(kind, cut = false) {
      const pool = looks.get(key(kind, cut)) ?? [], group = pool.pop() ?? (kind === 'bulb' ? buildBulb() : build(kind, cut))
      looks.set(key(kind, cut), pool); group.visible = true
      return group
    },
    give(group) { const { kind, cut } = group.userData; looks.get(key(kind, cut)).push(group) },
    dispose() { whole.dispose(); half.dispose(); ball.dispose(); for (const trim of trims.values()) trim?.dispose(); for (const pool of looks.values()) for (const group of pool) group.userData.geometries?.forEach((geometry) => geometry.dispose()); for (const material of made) material.dispose() },
  }
}
