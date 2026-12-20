// 사진에서 배경을 지워 주인공만 남긴다(누끼).
// 평소에는 분할 모델이 만든 결과를 keepMainParts로 다듬어 쓰고,
// 모델을 못 쓸 때(오프라인·구형 기기)만 가장자리 색 기준의 removeBackground로 대신한다.
// 후자는 책상·바닥처럼 단순한 배경에서만 깔끔하다.

/**
 * RGBA 픽셀 배열의 배경을 투명하게 만든다. 결과가 믿을 만하면 true,
 * 거의 다 지워졌거나 거의 안 지워졌으면 아무것도 바꾸지 않고 false.
 */
export function removeBackground(px, w, h) {
  const n = w * h
  const bucket = (p) => ((px[p * 4] >> 4) << 8) | ((px[p * 4 + 1] >> 4) << 4) | (px[p * 4 + 2] >> 4)

  // 1) 가장자리 픽셀의 색 분포 = 배경색 후보
  const hist = new Uint32Array(4096)
  let borderN = 0
  const count = (p) => { hist[bucket(p)]++; borderN++ }
  for (let x = 0; x < w; x++) { count(x); count((h - 1) * w + x) }
  for (let y = 1; y < h - 1; y++) { count(y * w); count(y * w + w - 1) }

  const bgLike = new Uint8Array(4096)
  const minCount = Math.max(2, borderN * 0.004)
  for (let b = 0; b < 4096; b++) {
    if (hist[b] < minCount) continue
    const r = b >> 8, g = (b >> 4) & 15, bl = b & 15
    for (let dr = -1; dr <= 1; dr++) for (let dg = -1; dg <= 1; dg++) for (let db = -1; db <= 1; db++) {
      const rr = r + dr, gg = g + dg, bb = bl + db
      if (rr >= 0 && rr < 16 && gg >= 0 && gg < 16 && bb >= 0 && bb < 16) bgLike[(rr << 8) | (gg << 4) | bb] = 1
    }
  }

  // 2) 가장자리에서 시작해 배경색과 비슷한 픽셀을 이어서 칠한다
  const bg = new Uint8Array(n)
  const stack = new Int32Array(n)
  let sp = 0
  const visitBg = (p) => { if (!bg[p] && bgLike[bucket(p)]) { bg[p] = 1; stack[sp++] = p } }
  for (let x = 0; x < w; x++) { visitBg(x); visitBg((h - 1) * w + x) }
  for (let y = 1; y < h - 1; y++) { visitBg(y * w); visitBg(y * w + w - 1) }
  while (sp) {
    const p = stack[--sp], x = p % w
    if (x > 0) visitBg(p - 1)
    if (x < w - 1) visitBg(p + 1)
    if (p >= w) visitBg(p - w)
    if (p < n - w) visitBg(p + w)
  }

  return keepBig(px, w, h, bg, stack, true, 0.3)
}

/**
 * 이미 배경이 투명해진 RGBA에서 흐릿한 찌꺼기를 지우고 가장 큰 덩어리 하나만 남긴다.
 * 장난감이 여러 개 찍혀도 가장 크게(앞에) 나온 주인공만 병사가 된다.
 */
export function keepMainParts(px, w, h) {
  const n = w * h, bg = new Uint8Array(n)
  for (let p = 0; p < n; p++) if (px[p * 4 + 3] < 96) bg[p] = 1
  return keepBig(px, w, h, bg, new Int32Array(n), false, 1)
}

// 배경이 아닌 덩어리 중 가장 큰 것의 ratio배 이상인 것만 남긴다. hardEdge면 경계 한 줄을 반투명으로 부드럽게 한다.
function keepBig(px, w, h, bg, stack, hardEdge, ratio) {
  const n = w * h
  let sp = 0
  const label = new Int32Array(n)
  const sizes = [0]
  for (let start = 0; start < n; start++) {
    if (bg[start] || label[start]) continue
    const id = sizes.length
    let size = 0
    label[start] = id
    stack[sp++] = start
    while (sp) {
      const p = stack[--sp], x = p % w
      size++
      const visit = (q) => { if (!bg[q] && !label[q]) { label[q] = id; stack[sp++] = q } }
      if (x > 0) visit(p - 1)
      if (x < w - 1) visit(p + 1)
      if (p >= w) visit(p - w)
      if (p < n - w) visit(p + w)
    }
    sizes.push(size)
  }
  const biggest = Math.max(...sizes)
  let kept = 0
  const keep = new Uint8Array(n)
  for (let p = 0; p < n; p++) {
    if (label[p] && sizes[label[p]] >= biggest * ratio) { keep[p] = 1; kept++ }
  }
  if (kept < n * 0.015 || kept > n * 0.92) return false

  for (let p = 0; p < n; p++) {
    if (!keep[p]) { px[p * 4 + 3] = 0; continue }
    if (!hardEdge) continue
    const x = p % w
    const edge = (x > 0 && !keep[p - 1]) || (x < w - 1 && !keep[p + 1]) || (p >= w && !keep[p - w]) || (p < n - w && !keep[p + w])
    if (edge) px[p * 4 + 3] = 130
  }
  return true
}
