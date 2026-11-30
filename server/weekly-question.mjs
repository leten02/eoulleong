// 포동이's question of the week: one light, answerable-in-a-line question per Korean week.
// Posted by the daily youth cron; a stable client id per week keeps retries from duplicating it.
import { createHash } from "node:crypto";
import { validateOperation } from "./community-validation.mjs";
import { kstClock } from "./kst.mjs";

export const PREFIX = "[이번 주 질문]";
export const questions = [
  "퇴근하고 옥천에서 제일 자주 가는 곳은 어디예요?",
  "옥천에서 혼밥하기 편한 밥집 하나만 알려 주세요.",
  "점심시간에 30분 남으면 뭐 하세요?",
  "옥천에 처음 왔을 때 제일 낯설었던 건 뭐였어요?",
  "퇴근길에 걷기 좋은 길 있어요?",
  "요즘 퇴근하고 제일 하고 싶은 거 하나는요?",
  "옥천에서 커피 맛있는 곳, 한 군데만요.",
  "대전에서 출퇴근하는 분들, 기차와 차 중 뭐가 나아요?",
  "주말에 옥천에 남아 있으면 주로 뭐 해요?",
  "같이 하면 덜 어색할 것 같은 활동은 뭐예요?",
  "옥천에서 비 오는 날 가기 좋은 곳은요?",
  "이번 주 나를 버티게 한 작은 일 하나는요?",
  "옥천에 있었으면 하는 가게나 공간이 있어요?",
  "운동 같이 할 사람 있으면 뭐부터 해 보고 싶어요?",
  "혼자 사는 분들, 장 보기 제일 편한 곳은 어디예요?",
  "올해 옥천에서 가장 좋았던 순간은요?",
  "퇴근 후 1시간만 있다면 뭘 배우고 싶어요?",
  "옥천 사람만 아는 숨은 명소를 알려 주세요.",
  "회사 말고 옥천에서 아는 사람이 생긴 계기가 있어요?",
  "다음 주에 해 보고 싶은 약속 하나를 적어 볼까요?",
];

/** Monday (Korea time) that starts the week containing `now`, as YYYY-MM-DD. */
export function weekOf(now = Date.now()) {
  const d = kstClock(now);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 86400000).toISOString().slice(0, 10);
}
export function questionFor(week) {
  const n = Math.round(Date.parse(week + "T00:00:00Z") / (7 * 86400000));
  return questions[((n % questions.length) + questions.length) % questions.length];
}
export function clientIdForWeek(week) {
  const h = createHash("sha1").update(`weekly-question:${week}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Posts this week's question once. `query(text, params)` returns rows. */
export async function runWeeklyQuestion(query, { now = Date.now() } = {}) {
  const week = weekOf(now);
  const title = `${PREFIX} ${questionFor(week)}`;
  const data = validateOperation("board.create", {
    category: "story",
    title,
    body: "한 줄이면 충분해요. 답글로 편하게 남겨 주세요. 별명으로 쓰여서 직장은 보이지 않아요.",
    persona: { name: "포동이", avatar: "grape" },
    clientId: clientIdForWeek(week),
  });
  const [row] = await query(
    "SELECT eoulleong.request($1,false,false,'board.create',$2::jsonb) AS post",
    ["system:podongi", JSON.stringify(data)],
  );
  return { week, title, id: row?.post?.id || null };
}
