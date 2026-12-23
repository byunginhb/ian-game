/* global process */
// 색종이 용사단: 기기에서 배경을 제거한 용사 그림을 보고 병사 정보(이름·속성·능력치·이유)를 만들어 주는 서버 함수.
// OpenRouter 키는 여기(서버)에서만 쓰고 브라우저로 내려보내지 않는다.

const ELEMENTS = ['불', '물', '풀', '전기', '땅', '바람', '곤충', '동물', '독', '강철', '악', '요정', '마법', '용암']
// 2026-12 실측: 젬마가 호출당 약 $0.0001로 제미나이 플래시 라이트의 1/8 비용, 1초 안팎, 영역·말투 품질은 비슷.
// 앞 모델이 안 될 때만 뒤 모델로 넘어간다. ORIGAMI_MODEL 환경변수로 첫 모델을 바꿀 수 있다.
const MODELS = ['google/gemma-4-26b-a4b-it', 'google/gemini-3.1-flash-lite']
const MAX_IMAGE_CHARS = 600_000 // 약 450KB JPEG
const PER_MINUTE = 8

// ponytail: 서버 인스턴스별 메모리 제한이라 느슨하다. 악용이 보이면 공용 저장소(Upstash 등) 기반 제한으로 교체.
const hits = new Map()
function tooMany(ip) {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > PER_MINUTE
}

const systemPrompt = (english) => `너는 어린이 게임 "색종이 용사단"의 병사 감정사야.
아이가 기기에서 오려낸 작품 그림 속 주인공을 전투 병사로 만들어 줘. 주인공은 색종이로 접은 작품일 수도 있고, 인형·말랑이·피규어·캐릭터 장난감·블록 작품·그림일 수도 있어.
사진에서 가장 눈에 띄는 것 하나만 병사로 삼아. 사람 얼굴이 보여도 사람은 병사로 삼지 말고 물건을 골라.

규칙:
- ${english ? 'element만 한국어로 유지하고 이름과 필살기를 포함한 나머지 모든 글은 초등학생이 읽기 쉬운 영어로' : '모든 글은 초등학생이 읽기 쉬운 한국어 해요체로'}, 밝고 칭찬하는 말투로 써. 무섭거나 나쁜 말은 쓰지 마.
- name: 주인공의 모양과 색에서 떠올린 멋진 병사 이름 (12자 이내, 예: "번개 종이학 장군", "말랑 곰돌이 대장"). 아는 캐릭터처럼 보여도 원래 이름을 쓰지 말고 보이는 모습으로 새 이름을 지어.
- intro: 병사 한 줄 소개 (30자 이내).
- element: 주인공이 무엇인지와 색·모양을 보고 고른 속성. 먼저 정체로 골라: 벌레·나비·거미는 곤충, 강아지·고양이·곰·공룡 같은 짐승은 동물, 로봇·자동차·기계·금속은 강철, 날개 달린 요정·공주·유니콘·반짝이는 귀여운 것은 요정, 마법사·마녀·지팡이·별 무늬·유령은 마법, 악당·괴물·뿔이나 송곳니가 있는 무서운 얼굴은 악, 슬라임·끈적한 말랑이·버섯·뱀은 독, 화산·검붉은 바위 무늬는 용암. 정체가 뚜렷하지 않으면 색으로 골라: 빨강·주황은 불, 파랑은 물, 초록은 풀, 노랑은 전기, 갈색·회색은 땅, 흰색·하늘색이나 날개·비행기 모양은 바람. 한 속성에 몰리지 않게 가장 잘 어울리는 것을 골라.
- energy(체력): 크고 두툼하고 튼튼해 보일수록 높아.
- power(공격력): 뾰족하고 날카롭고 색이 강렬할수록 높아.
- defense(방어력): 단단하고 두껍거나 껍질·갑옷·방패 같은 부분이 있을수록 높아.
- speed(스피드): 날씬하고 가볍거나 날개·바퀴·긴 다리가 있을수록 높아. 크고 무거워 보이면 낮아.
- luck(행운): 웃는 표정, 반짝이, 알록달록한 색, 귀여운 무늬가 있을수록 높아.
- skill(기술): 만들기 어렵고 정교하거나, 꾸밈과 표정이 섬세할수록 높아. 종이 작품이면 접는 방법이 어려울수록 높아.
- 여섯 능력치는 40~100 사이 정수. 전부 비슷하게 주지 말고, 잘하는 것은 높게 못하는 것은 낮게 줘서 개성이 드러나게 해.
- energyReason, powerReason, defenseReason, speedReason, skillReason, luckReason, elementReason: 사진에서 실제로 보이는 특징을 근거로 한 이유 한 줄씩 (35자 이내). 인형이면 폭신함, 말랑이면 말랑함처럼 재질에 맞는 말을 써. 종이가 아닌데 접었다고 하지 마.
- ultimate: 속성과 모양에 어울리는 필살기 이름 (14자 이내).
- box: 주인공이 차지하는 영역. [위, 왼쪽, 아래, 오른쪽] 순서로 0~1000 사이 정수 (사진 전체가 1000).`

const str = { type: 'string' }
const int = { type: 'integer' }
const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'intro', 'element', 'energy', 'power', 'defense', 'speed', 'skill', 'luck', 'energyReason', 'powerReason', 'defenseReason', 'speedReason', 'skillReason', 'luckReason', 'elementReason', 'ultimate', 'box'],
  properties: {
    name: str, intro: str, element: { type: 'string', enum: ELEMENTS },
    energy: int, power: int, defense: int, speed: int, skill: int, luck: int,
    energyReason: str, powerReason: str, defenseReason: str, speedReason: str, skillReason: str, luckReason: str, elementReason: str,
    ultimate: str, box: { type: 'array', items: int },
  },
}

const text = (v, max, fallback) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback)
const stat = (v) => Math.min(100, Math.max(40, Math.round(Number(v)) || 60))

// 모델이 돌려준 값을 그대로 믿지 않고 게임이 쓸 수 있는 모양으로 다듬는다.
export function sanitize(raw, english = false) {
  const b = Array.isArray(raw?.box) ? raw.box.map(Number) : []
  const inRange = b.length === 4 && b.every((n) => Number.isFinite(n) && n >= 0 && n <= 1000)
  // 모델이 가끔 위·아래(또는 좌·우)를 같은 값으로 준다. 틀린 축만 전체로 넓히고 나머지 축은 살린다.
  const rows = inRange && b[0] < b[2] ? [b[0], b[2]] : [0, 1000]
  const cols = inRange && b[1] < b[3] ? [b[1], b[3]] : [0, 1000]
  return {
    name: text(raw?.name, 16, english ? 'Mystery Hero' : '이름 없는 용사'),
    intro: text(raw?.intro, 40, english ? 'A hero from your photo.' : '사진에서 태어난 용사예요.'),
    element: ELEMENTS.includes(raw?.element) ? raw.element : '바람',
    energy: stat(raw?.energy), power: stat(raw?.power), defense: stat(raw?.defense), speed: stat(raw?.speed), skill: stat(raw?.skill), luck: stat(raw?.luck),
    energyReason: text(raw?.energyReason, 50, english ? 'Looks tough.' : '튼튼해 보여요.'),
    powerReason: text(raw?.powerReason, 50, english ? 'A powerful shape.' : '힘이 느껴지는 모양이에요.'),
    defenseReason: text(raw?.defenseReason, 50, english ? 'Looks sturdy.' : '몸이 단단해 보여요.'),
    speedReason: text(raw?.speedReason, 50, english ? 'Light and quick.' : '가볍고 날쌔 보여요.'),
    skillReason: text(raw?.skillReason, 50, english ? 'Made with care.' : '정성이 가득 느껴져요.'),
    luckReason: text(raw?.luckReason, 50, english ? 'A cheerful sight.' : '보고 있으면 기분이 좋아져요.'),
    elementReason: text(raw?.elementReason, 50, english ? 'The colors and shape match.' : '색과 모양이 잘 어울려요.'),
    ultimate: text(raw?.ultimate, 18, english ? 'Sparkle Storm' : '반짝반짝 대폭풍'),
    box: [rows[0], cols[0], rows[1], cols[1]],
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })

  // 다른 사이트가 이 주소를 몰래 불러 쓰는 것을 막는다.
  // 브라우저는 POST에 항상 Origin을 붙이므로, 없거나 다르면 거절한다.
  let originHost = ''
  try { originHost = new URL(req.headers.origin).host } catch { /* 없거나 잘못된 origin */ }
  if (!originHost || originHost !== req.headers.host) return res.status(403).json({ error: 'origin' })

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'
  if (tooMany(ip)) return res.status(429).json({ error: 'rate' })

  const english = req.body?.locale === 'en'
  const image = req.body?.image
  if (typeof image !== 'string' || !image.startsWith('data:image/jpeg;base64,') || image.length > MAX_IMAGE_CHARS) {
    return res.status(400).json({ error: 'image' })
  }
  const key = process.env.OPENROUTER_API_KEY
  if (!key) return res.status(503).json({ error: 'not-configured' })

  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        models: process.env.ORIGAMI_MODEL ? [process.env.ORIGAMI_MODEL, ...MODELS] : MODELS, stream: false, max_tokens: 900, temperature: 0.9, reasoning: { enabled: false },
        provider: { require_parameters: true, max_price: { prompt: 0.3, completion: 2 } },
        response_format: { type: 'json_schema', json_schema: { name: 'paper_soldier', strict: true, schema } },
        messages: [
          { role: 'system', content: systemPrompt(english) },
          { role: 'user', content: [{ type: 'image_url', image_url: { url: image } }] },
        ],
      }),
    })
    if (!r.ok) return res.status(502).json({ error: 'provider' })
    const data = await r.json()
    const content = data?.choices?.[0]?.message?.content
    if (typeof content !== 'string') return res.status(502).json({ error: 'provider' })
    return res.status(200).json(sanitize(JSON.parse(content), english))
  } catch {
    return res.status(502).json({ error: 'provider' })
  }
}
