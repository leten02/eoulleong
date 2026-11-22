// Opens the first 반쪽 주문 (김장철 절임배추 반 상자) as 어울렁 운영팀 and posts a community notice for it.
// Prices are an estimate from public 20kg listings; the final price is announced in the order room once a supplier agrees.
import { database } from "../server/community-db.mjs";
import { validateOperation } from "../server/community-validation.mjs";

if (!process.argv.includes("--publish") || !process.env.DATABASE_URL) {
  throw Error("Run with a configured DATABASE_URL and --publish.");
}
// Host it as an operator's Kakao account so a real person can set the date and confirm the order.
const subject = (process.env.ADMIN_KAKAO_IDS || "")
  .split(",")
  .map((s) => s.trim())
  .find((s) => /^\d{1,24}$/.test(s));
if (!subject) throw Error("Set ADMIN_KAKAO_IDS so the order has a real operator host.");
const persona = {
  name: "어울렁 운영팀",
  avatar: "grape",
  accessory: "wave",
  nameMode: "nickname",
  mood: "",
};
const description = [
  "20kg 한 상자는 혼자 김장하기엔 많아요. 10kg씩 반 상자로 나눠 받아요.",
  "예상 1상자 18,000원이에요(산지 절임배추 20kg 3~4만 원대 기준). 제공자가 정해지면 확정 가격을 이 대기실에서 알려 드려요.",
  "선착 10상자가 차면 마감하고, 받는 날짜는 모인 분들과 함께 정해요. 앱 결제는 없어요.",
].join("\n");
const sql = await database(process.env.DATABASE_URL);
const call = async (tx, op, data) =>
  (
    await tx.unsafe("SELECT eoulleong.request($1,false,false,$2,$3::jsonb) AS data", [
      subject,
      op,
      JSON.stringify(validateOperation(op, data)),
    ])
  )[0].data;
try {
  await sql.begin(async (tx) => {
    const order = await call(tx, "order.create", {
      clientId: "6b1f5d0e-6f3b-4c2e-9a51-1c0d2f8a7e01",
      event: {
        title: "김장철 한정 · 절임배추 반 상자",
        description,
        activity: "같이 저녁 먹기",
        meetingPoint: "옥천신문사",
        capacity: 30,
        cost: "1상자 약 18,000원 예상 · 앱 결제 없음",
      },
      persona,
      plan: { mode: "self" },
      order: {
        kind: "split",
        item: "절임배추 10kg (20kg 한 상자의 반)",
        unit: "상자",
        unitPrice: 18000,
        minimum: 4,
        maximum: 10,
        supplier: "제공자 협의 중",
        scheduleTbd: true,
      },
    });
    const post = await call(tx, "board.create", {
      clientId: "6b1f5d0e-6f3b-4c2e-9a51-1c0d2f8a7e02",
      category: "wish",
      title: "[한정] 김장철 절임배추, 반 상자씩 나눠요",
      body: "20kg 한 상자는 혼자 하기엔 너무 많죠. 10kg씩 반 상자로 나눠 받아요.\n선착 10상자 한정, 다 모이면 바로 마감해요.\n예상 1상자 18,000원 · 받는 곳 옥천신문사 · 날짜는 모이면 함께 정해요.\n홈 > 같이 주문해요에서 신청할 수 있어요.",
      persona,
    });
    console.log("order", order.id, "post", post.id);
  });
} finally {
  await sql.end();
}
