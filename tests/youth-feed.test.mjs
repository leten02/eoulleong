import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clientIdFor,
  contentCandidates,
  contentUrl,
  deadlineOf,
  draftsFrom,
  eligibilityOf,
  isOpen,
  numbersMatch,
  politeEverywhere,
  policyCandidates,
  postFor,
  runYouthFeed,
  scopeOf,
} from "../server/youth-feed.mjs";

const chungbuk = Array.from({ length: 14 }, (_, i) => String(43110 + i * 10)).join(",");
const nationwide = Array.from({ length: 200 }, (_, i) => String(11000 + i)).join(",");
const policy = (over = {}) => ({
  plcyNo: "20261101000000000001",
  plcyNm: "충북 청년 월세 지원",
  plcyExplnCn: "충북에 사는 청년에게 월세를 월 20만 원씩 지원해요",
  plcySprtCn: "월 20만 원, 최대 12개월",
  sprvsnInstCdNm: "충청북도 인구청년정책담당관",
  aplyYmd: "20261101 ~ 20261210",
  sprtTrgtMinAge: "19",
  sprtTrgtMaxAge: "39",
  addAplyQlfcCndCn: "충북 거주 무주택 청년",
  aplyUrlAddr: "https://example.go.kr/apply",
  zipCd: chungbuk,
  lclsfNm: "주거",
  frstRegDt: "2026-11-01 10:00:00",
  ...over,
});
const today = "20261124";

test("dates, scope and eligibility come straight from the notice", () => {
  assert.equal(deadlineOf(policy()), "2026-12-10");
  assert.equal(deadlineOf(policy({ aplyYmd: "" })), "");
  assert.equal(isOpen(policy(), today), true);
  assert.equal(isOpen(policy({ aplyYmd: "20261001 ~ 20261020" }), today), false);
  // Always-open notices stay open until the program ends.
  assert.equal(isOpen(policy({ aplyYmd: "", bizPrdEndYmd: "20261231" }), today), true);
  assert.equal(isOpen(policy({ aplyYmd: "", bizPrdEndYmd: "20261101" }), today), false);
  assert.equal(scopeOf(policy()), "충북");
  assert.equal(scopeOf(policy({ zipCd: nationwide })), "전국");
  assert.equal(eligibilityOf(policy()), "만 19~39세. 충북 거주 무주택 청년");
  assert.match(eligibilityOf(policy({ sprtTrgtMinAge: "0", addAplyQlfcCndCn: "" })), /원문/);
});

test("candidates: open, not another region's, 충북 before 전국", () => {
  const list = [
    policy({ plcyNo: "1", zipCd: nationwide, sprvsnInstCdNm: "고용노동부" }),
    policy({ plcyNo: "2" }),
    policy({ plcyNo: "3", sprvsnInstCdNm: "대구광역시 청년정책과", zipCd: nationwide }),
    policy({ plcyNo: "4", aplyYmd: "20261001 ~ 20261020" }),
    // Closing tomorrow is too late to be useful.
    policy({ plcyNo: "5", aplyYmd: "20261101 ~ 20261125" }),
  ];
  assert.deepEqual(
    policyCandidates(list, today).map((p) => p.plcyNo),
    ["2", "1"],
  );
});

test("content: recent, has a public page, not one other region", () => {
  const item = (over) => ({
    bbsSn: "48",
    pstSn: "100",
    pstSeNm: "대외활동",
    pstTtl: "청년 금융 교육 참가자 모집",
    pstWholCn: "<p>온라인으로 참여해요</p>",
    frstRegDt: "2026-11-20 09:00:00",
    ...over,
  });
  const list = [
    item({}),
    item({ pstSn: "101", pstTtl: "강북구 1인가구 청년 프로그램" }),
    item({ pstSn: "102", frstRegDt: "2026-10-01 09:00:00" }),
    item({ pstSn: "103", bbsSn: "54", pstSeNm: "알림" }),
  ];
  assert.deepEqual(
    contentCandidates(list, today).map((c) => c.pstSn),
    ["100"],
  );
  assert.equal(contentUrl(item({})), "https://www.youthcenter.go.kr/bbs03View/48/100");
});

test("a rewrite with a number not in the original is dropped", () => {
  assert.equal(numbersMatch("월 20만 원을 받아요", "월 20만 원, 최대 12개월"), true);
  assert.equal(numbersMatch("월 30만 원을 받아요", "월 20만 원, 최대 12개월"), false);
  assert.equal(numbersMatch("1,000명 모집", "1000명"), true);
  const c = [policy()];
  const picks = [
    { id: c[0].plcyNo, title: "충북 청년 월세", body: "월 50만 원을 드려요. 꼭 신청해요." },
  ];
  assert.equal(draftsFrom("policy", c, picks, 2).length, 0);
  picks[0].body = "충북에 사는 청년이면 월세를 월 20만 원씩 받을 수 있어요.";
  assert.equal(draftsFrom("policy", c, picks, 2)[0].by, "podongi");
  // Unknown ids from the model are ignored.
  assert.equal(
    draftsFrom("policy", c, [{ id: "x", title: "가짜", body: "없는 공고예요." }], 2).length,
    0,
  );
});

test("the post keeps deadline, links and contact from the notice", () => {
  const post = postFor("policy", {
    source: policy(),
    title: "충북 청년 월세 지원",
    body: "충북에 사는 청년이면 월세를 받을 수 있어요.",
    by: "podongi",
  });
  assert.equal(post.category, "policy");
  assert.equal(post.policy.deadline, "2026-12-10");
  assert.equal(post.policy.applyUrl, "https://example.go.kr/apply");
  assert.equal(
    post.policy.sourceUrl,
    "https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/20261101000000000001",
  );
  assert.equal(post.policy.cover, "rent");
  assert.match(post.body, /포동이가 온통청년 공고를 쉬운 말로 정리했어요/);
  assert.equal(post.clientId, clientIdFor("policy", "20261101000000000001"));
  assert.equal(clientIdFor("policy", "1"), clientIdFor("policy", "1"));
  assert.notEqual(clientIdFor("policy", "1"), clientIdFor("content", "1"));
});

test("a run posts up to the limit, skips what was posted, and respects the window", async () => {
  const posted = [];
  let existing = [];
  const query = async (text, params) => {
    if (text.includes("eoulleong.request")) {
      const post = JSON.parse(params[1]);
      posted.push({ author: params[0], ...post });
      return [{ post: { id: "p" + posted.length } }];
    }
    return existing;
  };
  const fetchers = {
    policies: async () => [
      policy({ plcyNo: "a" }),
      policy({ plcyNo: "b" }),
      policy({ plcyNo: "c" }),
    ],
    content: async () => [
      {
        bbsSn: "48",
        pstSn: "9",
        pstSeNm: "대외활동",
        pstTtl: "청년 금융 교육 참가자 모집",
        pstWholCn: "<p>온라인으로 누구나 참여할 수 있는 금융 교육이에요</p>",
        frstRegDt: "2026-11-20 09:00:00",
      },
    ],
  };
  const now = Date.parse("2026-11-24T08:30:00+09:00");
  // No AI key: original wording, at most 2 policies a day.
  let result = await runYouthFeed({}, query, { now, fetchers });
  assert.equal(result.policies.length, 2);
  // Without the model, content is not posted (its body is mostly link buttons).
  assert.equal(result.content.length, 0);
  assert.ok(posted.every((p) => p.body.includes("온통청년 공고 내용을 옮겼어요")));
  assert.deepEqual([...new Set(posted.map((p) => p.author))], ["system:policy-editorial"]);
  // Already posted today (2 recent rows): nothing more today.
  existing = [
    { id: clientIdFor("policy", "a"), recent: true },
    { id: clientIdFor("policy", "b"), recent: true },
  ];
  posted.length = 0;
  result = await runYouthFeed({}, query, { now, fetchers });
  assert.equal(result.policies.length, 0);
  // Next day: "a" and "b" (even if an operator deleted them) are skipped, "c" goes up.
  existing = existing.map((r) => ({ ...r, recent: false }));
  posted.length = 0;
  result = await runYouthFeed({}, query, { now, fetchers });
  assert.deepEqual(
    posted.filter((p) => p.author === "system:policy-editorial").map((p) => p.clientId),
    [clientIdFor("policy", "c")],
  );
});

test("a rewrite that slips out of 해요체 is dropped", () => {
  assert.equal(politeEverywhere("거점공간이에요. 모임을 지원해요."), true);
  assert.equal(politeEverywhere("이용할 수 있는 거점공간이야. 지원을 받을 수 있어요."), false);
  assert.equal(politeEverywhere("지원합니다."), false);
  assert.equal(politeEverywhere("신청해 보세요!"), true);
  const c = [policy()];
  const picks = [
    { id: c[0].plcyNo, title: "충북 청년 월세", body: "월세를 월 20만 원씩 받는 사업이야." },
  ];
  assert.equal(draftsFrom("policy", c, picks, 2).length, 0);
});
