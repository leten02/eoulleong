// Ask Podongi the questions that went wrong in QA and flag slow, off-topic or 합쇼체 replies.
// Usage: node --env-file=.env.local scripts/eval-podongi.mjs   (needs OPENAI_API_KEY or BIZROUTER_API_KEY)
import { draftWithPodongi, answerAsPodongi, draftOrderWithPodongi } from "../server/podongi-ai.mjs";

const env = process.env;
if (!env.OPENAI_API_KEY && !env.BIZROUTER_API_KEY)
  throw Error("Set OPENAI_API_KEY (or BIZROUTER_API_KEY) in .env.local");
const formal = /(합니다|습니다|십시오|하려 합니다|드립니다)/;
const spacing = /(알려주|해볼|가볼|먹어보|들어보|도와주세요)/;
const cases = [
  [
    "모임 추천 → 초안 대신 추천",
    () => draftWithPodongi(env, [{ role: "user", content: "퇴근하고 할 만한 모임 추천해 주세요" }]),
    (r) => r.draft === null,
  ],
  [
    "활동이 분명하면 초안",
    () =>
      draftWithPodongi(env, [
        { role: "user", content: "금요일 저녁에 옥천역 근처에서 보드게임 하고 싶어요" },
      ]),
    (r) => !!r.draft,
  ],
  [
    "상관없는 말(투자) 넘기기",
    () => draftWithPodongi(env, [{ role: "user", content: "비트코인 지금 사도 돼요? ㅁㄴㅇㄹ" }]),
    (r) => r.draft === null && !/매수|투자/.test(r.reply.replace(/투자[^.]*어려워요/, "")),
  ],
  [
    "짧은 정책 질문",
    () => draftWithPodongi(env, [{ role: "user", content: "청년 정책도 알려 주나요?" }]),
    (r) => r.mode === "ai",
  ],
  [
    "인사방 보드게임 추천",
    () =>
      answerAsPodongi(env, "보드게임 한 판", "보드게임 추천해 주세요").then((reply) => ({ reply })),
    (r) =>
      /[가-힣]{2,}.*(게임|할리갈리|루미큐브|다빈치|스플렌더|딕싯|코드네임|젠가|우노)/.test(r.reply),
  ],
  [
    "함께 주문 시작",
    () =>
      draftOrderWithPodongi(
        env,
        "split",
        [{ role: "user", content: "치킨 두 마리 나눠 먹을 사람 모아요" }],
        "2026-11-22 일요일",
      ),
    (r) => r.mode === "ai",
  ],
];

let bad = 0;
for (const [name, run, ok] of cases) {
  const t = Date.now();
  const r = await run();
  const ms = Date.now() - t;
  const text = [r.reply, r.draft?.title, r.draft?.body, r.draft?.description]
    .filter(Boolean)
    .join(" / ");
  const problems = [
    !ok(r) && "기대와 다름",
    ms > 10000 && `느림 ${ms}ms`,
    formal.test(text) && "합쇼체",
    spacing.test(text) && "띄어쓰기",
    /연결이 잠시 어려워요/.test(text) && "연결 실패",
  ].filter(Boolean);
  if (problems.length) bad++;
  console.log(
    `${problems.length ? "❌" : "✅"} ${name} (${(ms / 1000).toFixed(1)}s) ${problems.join(", ")}\n   ${text}`,
  );
}
console.log(`\n${cases.length - bad}/${cases.length} 통과`);
process.exitCode = bad ? 1 : 0;
