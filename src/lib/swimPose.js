/** 선수의 자세. 손과 발의 자리만 정하면 팔꿈치와 무릎은 관절 계산(IK)이 맞춘다. */
import { Matrix4, Quaternion, Vector3 } from 'three'
import { LIMB } from './swimBody.js'

export const BLOCK_TOP = 0.7
/** 자세 하나를 이루는 값들. 이 순서대로 섞는다. */
const KEYS = ['y', 'yaw', 'pitch', 'roll', 'spine', 'nod', 'look', 'alx', 'aly', 'alz', 'arx', 'ary', 'arz', 'llx', 'lly', 'llz', 'lrx', 'lry', 'lrz', 'foot', 'point', 'high']
const BASE = { y: LIMB.hip, yaw: Math.PI / 2, pitch: 0, roll: 0, spine: 0, nod: 0, look: 0, alx: 0.075, aly: -0.522, alz: 0.04, arx: 0.075, ary: -0.522, arz: 0.04, llx: 0.03, lly: -0.81, llz: 0, lrx: 0.03, lry: -0.81, lrz: 0, foot: 0, point: 0, high: 0 }

/* 자유형 한 팔의 길(어깨 기준: 바깥, 머리 쪽, 물 쪽). 잡기 → 당기기 → 밀기 → 물 밖으로 되돌리기 */
const PATH = [[0, 0.0, 0.5, 0.02], [0.12, 0.0, 0.49, 0.1], [0.26, 0.05, 0.36, 0.3], [0.4, -0.04, 0.08, 0.43], [0.52, -0.07, -0.2, 0.34], [0.62, 0.0, -0.44, 0.12], [0.7, 0.07, -0.47, -0.06], [0.79, 0.2, -0.24, -0.23], [0.87, 0.24, 0.08, -0.27], [0.94, 0.14, 0.36, -0.17]]
const spot = [0, 0, 0]
function along(at) {
  const f = ((at % 1) + 1) % 1, n = PATH.length
  let i = n - 1; while (PATH[i][0] > f) i--
  const p0 = PATH[(i + n - 1) % n], p1 = PATH[i], p2 = PATH[(i + 1) % n], p3 = PATH[(i + 2) % n]
  const end = i === n - 1 ? 1 : p2[0], k = (f - p1[0]) / (end - p1[0])
  for (let c = 1; c < 4; c++) spot[c - 1] = p1[c] + 0.5 * k * (p2[c] - p0[c] + k * (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c] + k * (3 * (p1[c] - p2[c]) + p3[c] - p0[c])))
  return spot
}
/** 짝수 반 바퀴에서 오른팔이 막 다 저은 상태. 저은 팔이 물속을, 반대 팔이 물 위를 지난다. */
const cycle = (half) => { const q = ((half % 2) + 2) % 2; return q >= 1 ? 0.08 + (q - 1) * 0.6 : 0.68 + q * 0.4 }
const ease = (k) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c) }
/** 세상 기준(앞, 아래)을 몸통 기준(머리 쪽, 가슴 쪽)으로 */
const legs = (pose, side, forward, down) => { const c = Math.cos(pose.pitch), s = Math.sin(pose.pitch); pose[`l${side}y`] = -c * down + s * forward; pose[`l${side}z`] = s * down + c * forward }

/** one: 규칙의 선수, now: 무대 시각(발차기), extra: { ground, cheer, place } */
export function poseFor(one, now, extra = {}) {
  const pose = { ...BASE }, back = one.split !== null || one.d >= 25, beat = now * 13 + one.lane * 1.7
  pose.yaw = back ? -Math.PI / 2 : Math.PI / 2
  if (one.mode === 'stand') {
    // manner: hero(메달을 들고 손 흔들기), wave(손 흔들기), hip(허리에 손)
    const manner = extra.manner ?? 'wave', sway = Math.sin(now * 1.9 + one.lane), hello = Math.sin(now * 7.5 + one.lane)
    pose.y += (extra.ground ?? 0) - 0.02; pose.yaw = extra.yaw ?? pose.yaw; pose.roll = 0.1 + sway * 0.05; pose.nod = -0.02 + sway * 0.03; pose.look = -0.1 - sway * 0.08; pose.spine = -0.03
    // 한쪽 다리에 힘을 빼고 선다
    pose.llx = 0.02; pose.lrx = 0.09; pose.lry = -0.785; pose.lrz = 0.1; pose.lly = -0.8
    pose.arx = 0.2 + hello * 0.06; pose.ary = 0.36; pose.arz = 0.12; pose.high = 0.35
    if (manner === 'hero') { const hop = Math.abs(Math.sin(now * 4.6)) * 0.07 * (extra.hop ?? 0); pose.y += hop; pose.point = hop * 5; pose.ary = 0.47; pose.arx = 0.12 + hello * 0.07; pose.arz = 0.03; pose.alx = 0.1; pose.aly = 0.16; pose.alz = 0.27 } else if (manner === 'hip') { pose.alx = pose.arx; pose.aly = pose.ary; pose.alz = pose.arz; pose.arx = 0.1; pose.ary = -0.36; pose.arz = 0.05; pose.roll *= -1; pose.look *= -1 } else { pose.alx = 0.1; pose.aly = -0.36; pose.alz = 0.06 }
  } else if (one.mode === 'block') {
    const set = ease(one.t / 0.9)
    pose.y = BLOCK_TOP + 0.95 - set * 0.2; pose.pitch = set * 1.78; pose.spine = -set * 0.18; pose.nod = -set * 0.1
    legs(pose, 'l', set * 0.17, 0.81 - set * 0.13); legs(pose, 'r', -set * 0.3, 0.81 - set * 0.2); pose.foot = -pose.pitch
    pose.alx = 0.06; pose.arx = 0.06; pose.aly = -0.5 + set * 0.68; pose.ary = pose.aly; pose.alz = 0.04 + set * 0.46; pose.arz = pose.alz
  } else if (one.mode === 'flight') {
    const k = Math.min(1, one.t / 0.5), reach = ease(k * 2.4)
    pose.y = 1.45 + 0.25 * k - 1.72 * k * k; pose.pitch = 1.5 + 0.52 * k; pose.spine = 0.12 * (1 - k); pose.nod = 0.12
    Object.assign(pose, { alx: -0.1, arx: -0.1, aly: 0.2 + reach * 0.31, ary: 0.2 + reach * 0.31, alz: 0.3 * (1 - reach), arz: 0.3 * (1 - reach), lly: -0.7 - reach * 0.11, lry: -0.7 - reach * 0.11, llz: -0.03, lrz: -0.03, point: reach, high: 1 })
  } else if (one.mode === 'under') {
    const start = back ? 25 : 2.6, end = back ? 30.4 : 6.6, k = Math.min(1, Math.max(0, (one.d - start) / (end - start))), wave = Math.sin(now * 12 + one.lane), deep = back ? 0.62 : 0.72
    pose.y = -0.12 - deep * Math.sin(Math.min(1, (back ? k * 0.75 + 0.25 : k)) * Math.PI) ** 0.7
    pose.pitch = Math.PI / 2 + (back ? 0.1 : 0.32) * (1 - k * 1.6) + wave * 0.05; pose.spine = wave * 0.16; pose.nod = 0.14
    Object.assign(pose, { alx: -0.1, arx: -0.1, aly: 0.51, ary: 0.51, alz: -0.01, arz: -0.01, lly: -0.78, lry: -0.78, llx: -0.03, lrx: -0.03, llz: -0.02 + Math.sin(now * 12 - 1.4 + one.lane) * 0.2, point: 1, high: 1 }); pose.lrz = pose.llz
  } else if (one.mode === 'swim') {
    const half = one.phase / Math.PI, turn = Math.cos((half - 0.5) * Math.PI), breath = Math.max(0, Math.sin((half / 3 - 0.33) * Math.PI)) ** 6
    // 오른팔이 물 밖에 있을 때(짝수 뒤 반 바퀴) 오른쪽 어깨가 올라온다.
    pose.roll = turn * 0.52; pose.y = -0.075 + Math.abs(turn) * 0.012; pose.pitch = Math.PI / 2 - 0.05; pose.spine = -0.05; pose.nod = -0.3
    pose.look = -turn * 0.45 + breath * turn * 0.95
    const right = along(cycle(half)); pose.arx = right[0]; pose.ary = right[1]; pose.arz = right[2]
    const left = along(cycle(half + 1)); pose.alx = left[0]; pose.aly = left[1]; pose.alz = left[2]
    const kick = one.spurting ? 0.2 : 0.15, speed = one.spurting ? 1.5 : 1
    pose.lly = -0.79; pose.lry = -0.79; pose.llz = Math.sin(beat * speed) * kick; pose.lrz = -pose.llz; pose.llx = -0.015; pose.lrx = -0.015; pose.point = 1
  } else if (one.mode === 'turn') {
    const k = one.t / (one.span ?? 0.88), roll = ease((k - 0.05) / 0.72), tuck = Math.sin(Math.min(1, k * 1.05) * Math.PI) ** 0.6, out = ease((k - 0.6) / 0.4)
    pose.y = -0.16 - 0.36 * ease(k); pose.pitch = Math.PI / 2 + roll * Math.PI; pose.spine = tuck * 0.75; pose.nod = tuck * 0.5
    pose.lly = pose.lry = -0.79 + tuck * 0.5; pose.llz = pose.lrz = tuck * 0.36; pose.point = 1 - tuck
    pose.alx = pose.arx = 0.05 - out * 0.15; pose.aly = pose.ary = -0.46 + out * 0.97; pose.alz = pose.arz = 0.12 * (1 - out); pose.high = out
  } else { // 터치하고 벽에 떠 있다
    const settle = ease(one.t / 0.55), rest = Math.sin(now * 2.2 + one.lane) * 0.02, glad = ease((one.t - 0.55) / 0.4) * (extra.cheer ?? 0)
    pose.y = -0.1 - settle * 0.6 + rest + glad * (0.2 + 0.07 * Math.sin(now * 6)); pose.pitch = (Math.PI / 2) * (1 - settle) + 0.12 * settle; pose.nod = -0.1 * settle; pose.yaw = -Math.PI / 2 + glad * (extra.face ?? 1.2)
    pose.arx = 0.02; pose.ary = 0.5 - settle * (0.36 - glad * 0.34); pose.arz = settle * 0.44 * (1 - glad)
    pose.alx = 0.1 + settle * 0.2; pose.aly = 0.1 * (1 - settle) - settle * 0.24 + glad * 0.7; pose.alz = 0.25 * (1 - glad)
    const tread = now * 4 + one.lane; pose.llx = pose.lrx = 0.1; pose.lly = -0.66 + Math.sin(tread) * 0.06; pose.lry = -0.66 - Math.sin(tread) * 0.06; pose.llz = 0.2; pose.lrz = 0.14; pose.point = 0.7; pose.high = glad
  }
  return pose
}
export const mixPose = (from, to, k, out) => { for (const key of KEYS) out[key] = from[key] + (to[key] - from[key]) * k; return out }
/** 벽에서 돌고 나면 방향 값이 바뀌므로, 같은 모습을 새 기준으로 다시 적는다. */
export const reframe = (pose) => ({ ...pose, yaw: pose.yaw - Math.PI, pitch: pose.pitch - Math.PI, roll: pose.roll + Math.PI })

const target = new Vector3(), pole = new Vector3(), upper = new Vector3(), lower = new Vector3(), hinge = new Vector3(), bend = new Vector3(), third = new Vector3(), basis = new Matrix4(), axisX = new Vector3(1, 0, 0), axisY = new Vector3(0, 1, 0), spare = new Quaternion()
/** 두 마디 관절: target까지 뻗되 가운데 마디는 pole 쪽으로 나온다. 꺾인 각도를 돌려준다. */
function solve(a, b) {
  const far = Math.min(a + b - 0.0015, Math.max(0.12, target.length())), dir = target.normalize()
  bend.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize()
  const cos = (a * a + far * far - b * b) / (2 * a * far), sin = Math.sqrt(Math.max(0, 1 - cos * cos))
  upper.copy(dir).multiplyScalar(cos).addScaledVector(bend, sin)
  lower.copy(dir).multiplyScalar(far).addScaledVector(upper, -a).normalize()
  hinge.copy(upper).cross(bend).negate().normalize()
  return Math.acos(Math.min(1, Math.max(-1, upper.dot(lower))))
}

export function applyPose(body, pose, x, z) {
  const { root, twist, joint } = body
  root.position.set(x, pose.y, z); root.rotation.set(pose.pitch, pose.yaw, 0); twist.rotation.y = pose.roll
  joint.spine.rotation.x = pose.spine; joint.chest.rotation.x = pose.spine; joint.neck.rotation.set(pose.nod * 0.5, pose.look * 0.45, 0); joint.head.rotation.set(pose.nod * 0.5, pose.look * 0.55, 0)
  for (const [tag, s] of [['L', 1], ['R', -1]]) {
    const low = tag.toLowerCase()
    target.set(pose[`a${low}x`] * s, pose[`a${low}y`], pose[`a${low}z`]); pole.set(0.72 * s, 0.12 - pose.high * 0.1, -0.7 * (1 - pose.high * 0.9))
    const angle = solve(LIMB.arm, LIMB.fore)
    third.copy(upper).cross(hinge).negate()
    if (s > 0) basis.makeBasis(upper, hinge.negate(), third); else { basis.makeBasis(upper.negate(), hinge, third) }
    joint[`arm${tag}`].quaternion.setFromRotationMatrix(basis); joint[`fore${tag}`].quaternion.setFromAxisAngle(axisY, -s * angle)
    joint[`hand${tag}`].rotation.z = 0

    target.set(pose[`l${low}x`] * s, pose[`l${low}y`], pose[`l${low}z`]); pole.set(0.12 * s, 0.1, 1)
    const knee = solve(LIMB.thigh, LIMB.shin), shin = Math.atan2(-lower.z, -lower.y)
    upper.negate(); third.copy(hinge).cross(upper)
    basis.makeBasis(hinge, upper, third)
    joint[`leg${tag}`].quaternion.setFromRotationMatrix(basis); joint[`shin${tag}`].quaternion.setFromAxisAngle(axisX, knee)
    joint[`foot${tag}`].quaternion.copy(spare.setFromAxisAngle(axisX, (pose.foot - shin) * (1 - pose.point) + 1.15 * pose.point))
  }
}
