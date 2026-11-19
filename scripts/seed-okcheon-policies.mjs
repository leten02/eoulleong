// Editorial starter posts. Review the county's pages before changing or adding entries.
import { database } from "../server/community-db.mjs";
import { validateOperation } from "../server/community-validation.mjs";

if (!process.argv.includes("--publish") || !process.env.DATABASE_URL) {
  throw Error("Run with a configured DATABASE_URL and --publish.");
}

const policies = [
  {
    clientId: "5e852934-d48e-404d-a416-6d276e9e7291",
    title: "옥천군 청년 월세 지원",
    body: "옥천군에 거주하는 청년의 월세 부담을 덜어주는 군 사업이에요. 군 안내에는 월 10만 원, 연 최대 120만 원으로 나와 있어요. 다음 모집 일정과 세부 요건은 신청 전에 공식 공고에서 확인해 주세요.",
    eligibility:
      "옥천군 거주 19~39세 청년 중 해당 회차 공고의 요건을 충족하는 사람",
    sourceUrl: "https://www.oc.go.kr/young/contents.do?key=4068",
    contact: "옥천군 성장정책과 043-730-3783",
    cover: "rent",
  },
  {
    clientId: "5e852934-d48e-404d-a416-6d276e9e7292",
    title: "옥천군 일자리센터 취업 상담",
    body: "옥천에서 일을 찾고 있다면 군 일자리센터에 상담을 요청할 수 있어요. 구인 정보와 취업 알선, 동행 면접, 이력서·자기소개서 상담을 지원해요. 연중 전화나 방문으로 문의할 수 있어요.",
    eligibility: "옥천에서 일자리를 찾는 사람과 옥천군 소재 사업체",
    sourceUrl: "https://oc.go.kr/young/contents.do?key=4852",
    contact: "옥천군 경제과 일자리지원팀 043-730-3396",
    cover: "jobs",
  },
  {
    clientId: "5e852934-d48e-404d-a416-6d276e9e7293",
    title: "옥천 청년센터 청년이랑 공간·프로그램",
    body: "옥천군 청년센터에서 프로그램에 참여하거나 공유 작업실과 주방, 다목적 공간을 이용할 수 있어요. 프로그램마다 참여 조건이 다를 수 있으니, 공간 이용 가능 여부와 모집 일정을 먼저 확인해 주세요.",
    eligibility: "옥천군 청년과 청년단체. 세부 이용 기준은 공식 안내 참고.",
    sourceUrl: "https://www.oc.go.kr/young/contents.do?key=4909",
    cover: "youth-center",
  },
];

const sql = await database(process.env.DATABASE_URL);
try {
  await sql.begin(async (tx) => {
    for (const { clientId, title, body, ...policy } of policies) {
      const post = validateOperation("board.create", {
        clientId,
        category: "policy",
        title,
        body,
        policy,
        persona: { name: "어울렁 운영팀", avatar: "grape" },
      });
      const rows = await tx.unsafe(
        "SELECT eoulleong.request('system:policy-editorial',true,false,'board.create',$1::jsonb) AS post",
        [JSON.stringify(post)],
      );
      console.log(title, rows[0].post.id);
    }
  });
} finally {
  await sql.end();
}
