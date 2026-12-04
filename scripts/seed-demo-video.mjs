// Demo people, meetings, room chat and posts for recording the intro video.
// Every subject starts with DEMO_PREFIX so `--cleanup` can remove exactly these rows later.
//   local preview:  node scripts/seed-demo-video.mjs --db <local test url> --test
//   production:     node --env-file=.env.local scripts/seed-demo-video.mjs --prod   (owner-approved only)
import pg from "pg";
import { validateOperation } from "../server/community-validation.mjs";

const args = process.argv.slice(2);
const prod = args.includes("--prod");
const test = args.includes("--test");
const url = prod ? process.env.DATABASE_URL : args[args.indexOf("--db") + 1];
if (!url) throw Error("Pass --db <url> or --prod");
const PREFIX = test ? "qa:demo:" : "demo:video:";
const pool = new pg.Pool({
  connectionString: prod ? url.replace(/sslmode=[^&]+/, "sslmode=no-verify") : url,
  max: 3,
});
const request = async (who, op, data = {}) =>
  (
    await pool.query("SELECT eoulleong.request($1,false,$2,$3,$4::jsonb) AS r", [
      PREFIX + who,
      test,
      op,
      JSON.stringify(validateOperation(op, data)),
    ])
  ).rows[0].r;

const kst = (offsetDays, hm) => {
  const d = new Date(Date.now() + 9 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);
  return `${d}T${hm}:00+09:00`;
};
let n = 0;
const id = () =>
  `00000000-0000-4000-8000-${(Date.now() % 1e8).toString().padStart(8, "0")}${String(++n).padStart(4, "0")}`;

const people = {
  haneul: { name: "하늘", avatar: "apricot", accessory: "wave", mood: "새로운 걸 해볼래요" },
  saebom: { name: "새봄", avatar: "grape", accessory: "meal", mood: "편하게 이야기할래요" },
  bori: { name: "보리", avatar: "sage", accessory: "book", mood: "편하게 이야기할래요" },
  maru: { name: "마루", avatar: "sage", accessory: "walk", mood: "조용히 듣고 싶어요" },
  sogeum: { name: "소금", avatar: "apricot", accessory: "walk", mood: "새로운 걸 해볼래요" },
  bada: { name: "바다", avatar: "grape", accessory: "wave", mood: "조용히 듣고 싶어요" },
  daon: { name: "다온", avatar: "grape", accessory: "book", mood: "편하게 이야기할래요" },
};
const persona = (k) => ({ ...people[k], nameMode: "nickname" });
const self = { mode: "self" };
const ride = (mode, area, time, seats) => ({
  mode,
  area,
  time,
  sameGender: false,
  gender: "",
  ...(seats ? { seats } : {}),
});

const places = {
  station: {
    id: "okcheon-station",
    name: "옥천역",
    address: "충북 옥천군 옥천읍 옥천로 1624",
    lat: 36.298060336852,
    lng: 127.565597314127,
  },
  center: {
    id: "okcheon-youth-center",
    name: "청년이랑",
    address: "충북 옥천군 옥천읍 중앙로 73",
    lat: 36.3037347497847,
    lng: 127.5702108659,
  },
  park: {
    id: "hyangsu-park",
    name: "향수공원",
    address: "충북 옥천군 옥천읍 삼양리 125",
    lat: 36.3078892113468,
    lng: 127.572651670236,
  },
  gym: {
    id: "okcheon-gym",
    name: "옥천국민체육센터",
    address: "충북 옥천군 옥천읍 동부로 39-1",
    lat: 36.306316552331,
    lng: 127.578104732191,
  },
};

async function cleanup() {
  const like = PREFIX + "%";
  const r = await pool.query(
    `WITH u AS (SELECT id FROM eoulleong.users WHERE subject LIKE $1)
     SELECT (SELECT count(*) FROM u) AS users`,
    [like],
  );
  console.log(
    "demo users found:",
    r.rows[0].users,
    "— cleanup must be run with the owner's approval",
  );
}

if (args.includes("--cleanup")) {
  await cleanup();
  await pool.end();
  process.exit(0);
}

for (const k of Object.keys(people)) {
  await request(k, "bootstrap");
  await request(k, "profile.name", { name: people[k].name });
}

const meetings = [
  {
    host: "saebom",
    join: [
      ["haneul", ride("passenger", "대전 동구", "20:30")],
      ["bori", self],
    ],
    event: {
      title: "퇴근하고 생선국수 한 그릇",
      description: "옥천 왔으면 생선국수랑 도리뱅뱅은 먹어 봐야죠. 처음 오는 분도 편하게 와요.",
      activity: "같이 저녁 먹기",
      startsAt: kst(1, "18:40"),
      endsAt: kst(1, "20:00"),
      meetingPoint: "옥천역 앞에서 만나서 같이 가요",
      meetingLocation: places.station,
      capacity: 4,
      cost: "각자 계산 · 1인 1만 원 안팎",
      rideTimes: ["20:30"],
    },
    chat: [
      ["saebom", "안녕하세요! 내일 6시 40분에 옥천역 1번 출구 앞에서 봐요 🙂"],
      ["haneul", "옥천 온 지 3개월인데 생선국수 처음이에요. 기대돼요!"],
      ["bori", "도리뱅뱅 꼭 시켜요. 저 조금 늦으면 먼저 시작해 주세요"],
    ],
  },
  {
    host: "bori",
    join: [
      ["haneul", ride("passenger", "대전 동구", "21:00")],
      ["maru", ride("driver", "대전 동구", "21:00", 2)],
      ["sogeum", self],
    ],
    event: {
      title: "보드게임 한 판, 처음이어도 괜찮아요",
      description: "규칙은 같이 배우면서 해요. 청년이랑 2층 세미나실에서 만나요.",
      activity: "보드게임 한 판",
      startsAt: kst(2, "19:00"),
      endsAt: kst(2, "21:00"),
      meetingPoint: "청년이랑 2층 세미나실",
      meetingLocation: places.center,
      capacity: 6,
      cost: "무료 · 음료 각자",
      rideTimes: ["21:00"],
    },
    chat: [
      ["bori", "금요일 7시예요! 할리갈리랑 루미큐브 챙겨 갈게요"],
      ["maru", "저 대전 동구 쪽으로 차 가져가요. 같은 방향이면 같이 가요"],
      ["haneul", "저 동구 살아요! 함께 귀가 신청해 둘게요"],
    ],
  },
  {
    host: "maru",
    join: [
      ["bada", self],
      ["daon", self],
    ],
    event: {
      title: "일요일 아침 향수공원 한 바퀴",
      description: "천천히 한 시간 걷고 근처에서 커피 한 잔 해요.",
      activity: "동네 한 바퀴",
      startsAt: kst(4, "10:00"),
      endsAt: kst(4, "11:30"),
      meetingPoint: "향수공원 입구",
      meetingLocation: places.park,
      capacity: 8,
      cost: "커피값 각자",
      rideTimes: ["11:30"],
    },
    chat: [["maru", "날 추우니까 따뜻하게 입고 오세요!"]],
  },
  {
    host: "sogeum",
    join: [
      ["bada", self],
      ["saebom", ride("passenger", "대전 서구", "21:00")],
    ],
    event: {
      title: "퇴근 후 배드민턴 한 게임",
      description: "라켓은 여분 있어요. 실력 상관없이 땀 한번 빼요.",
      activity: "같이 운동하기",
      startsAt: kst(6, "19:30"),
      endsAt: kst(6, "21:00"),
      meetingPoint: "옥천국민체육센터 체육관",
      meetingLocation: places.gym,
      capacity: 6,
      cost: "코트 이용료 1인 2,000원",
      rideTimes: ["21:00"],
    },
    chat: [["sogeum", "실내화만 챙겨 오시면 돼요!"]],
  },
];

const created = [];
for (const m of meetings) {
  const res = await request(m.host, "event.create", {
    clientId: id(),
    persona: persona(m.host),
    plan: self,
    event: m.event,
  });
  const gatheringId = res?.event?.id || res?.id || res?.gatheringId;
  if (!gatheringId)
    throw Error("event.create returned no id: " + JSON.stringify(res).slice(0, 300));
  for (const [who, plan] of m.join)
    await request(who, "event.join", { gatheringId, persona: persona(who), plan });
  for (const [who, body] of m.chat)
    await request(who, "message.send", { gatheringId, body, clientId: id() });
  created.push({ title: m.event.title, gatheringId });
}

// 같이 가요 on the real 〈탑〉 listing, if it is published in this database.
const tap = await pool.query(
  "SELECT id FROM eoulleong.official_programs WHERE slug='okcheon-arts-2026-12-12-tap' AND is_test=$1 AND status='published'",
  [test],
);
if (tap.rows[0])
  for (const [who, note] of [
    ["haneul", "현대무용 처음인데 같이 봐요"],
    ["daon", "끝나고 커피 한 잔 해요"],
    ["bada", ""],
  ])
    await request(who, "program.go", { programId: tap.rows[0].id, persona: persona(who), note });

const posts = [
  [
    "haneul",
    "story",
    "옥천 온 지 3개월 됐어요. 퇴근하면 늘 바로 대전 가는 기차를 탔는데, 이번 주엔 옥천에서 저녁 먹어 보려고요. 다들 퇴근하고 뭐 하세요?",
    [
      ["saebom", "내일 생선국수 모임 같이 가요! 아직 자리 있어요"],
      ["bori", "금요일 보드게임도 와요 ㅎㅎ"],
    ],
  ],
  [
    "bada",
    "story",
    "향수공원 해 질 무렵 산책길 진짜 예뻐요. 일요일 아침에도 같이 걸어요.",
    [["maru", "일요일 10시 모임 열어 뒀어요!"]],
  ],
  [
    "sogeum",
    "wish",
    "로컬푸드 반찬, 혼자 사니까 한 팩이 너무 많아요. 같이 주문해서 나눌 분 계세요?",
    [["daon", "저요! 나물 반찬 좋아요"]],
  ],
  [
    "daon",
    "story",
    "청년이랑 공유주방 써 보신 분? 다음엔 거기서 같이 저녁 해 먹어도 좋겠어요.",
    [],
  ],
];
for (const [who, category, body, comments] of posts) {
  const post = await request(who, "board.create", {
    clientId: id(),
    category,
    title: "",
    body,
    persona: persona(who),
  });
  for (const [c, text] of comments)
    await request(c, "board.comment.create", {
      postId: post.id,
      clientId: id(),
      body: text,
      persona: persona(c),
    });
  for (const liker of ["haneul", "saebom", "bori", "maru"].filter((x) => x !== who).slice(0, 3))
    await request(liker, "board.like", { postId: post.id, liked: true });
}
console.log(
  JSON.stringify(
    { prefix: PREFIX, meetings: created, posts: posts.length, tap: !!tap.rows[0] },
    null,
    2,
  ),
);
await pool.end();
