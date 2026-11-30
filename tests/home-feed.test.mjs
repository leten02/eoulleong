import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const output = await build({
  entryPoints: ["src/home/home-feed.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const { homeInvitations, homeStories, homeNews, homeNotice, homeCompanionList } = await import(
  "data:text/javascript;base64," + Buffer.from(output.outputFiles[0].text).toString("base64")
);

test("home promotes real, joinable activities and respects an order's deadline and confirmation", () => {
  const now = Date.parse("2026-11-28T18:00:00+09:00");
  const event = {
    id: "meet",
    status: "open",
    count: 1,
    capacity: 4,
    startsAt: "2026-11-29T18:00:00+09:00",
    endsAt: "2026-11-29T19:00:00+09:00",
  };
  const order = {
    ...event,
    id: "order",
    order: {
      deadline: "2026-11-29T16:00:00+09:00",
      quantity: 1,
      minimum: 2,
      maximum: 4,
      confirmedAt: null,
    },
  };
  const input = [
    order,
    { ...event, id: "example", isExample: true },
    { ...event, id: "cancelled", status: "cancelled" },
    { ...event, id: "full", count: 4 },
    { ...event, id: "past", endsAt: "2026-11-27T19:00:00+09:00" },
    event,
    {
      ...order,
      id: "expired-order",
      order: { ...order.order, deadline: "2026-11-28T17:00:00+09:00" },
    },
    {
      ...order,
      id: "confirmed-order",
      order: { ...order.order, confirmedAt: "2026-11-28T17:00:00+09:00" },
    },
  ];
  assert.deepEqual(
    homeInvitations(input, now).map((e) => e.id),
    ["meet", "order"],
  );
  assert.equal(input[0], order);
  assert.deepEqual(homeInvitations([], now), []);
  assert.equal(
    homeInvitations(
      [
        {
          ...order,
          order: { ...order.order, scheduleTbd: true, deadline: "2026-11-01T00:00:00Z" },
          endsAt: "2026-11-01T00:00:00Z",
        },
      ],
      now,
    ).length,
    1,
  );
});

test("home stories exclude policy posts and select a real recap without inventing missing content", () => {
  const post = { category: "story", createdAt: "2026-11-28T09:00:00Z" };
  const latest = { ...post, id: "latest" },
    recap = { ...post, id: "recap", createdAt: "2026-11-27T09:00:00Z", recap: { id: "m" } },
    older = { ...post, id: "older", createdAt: "2026-11-26T09:00:00Z" };
  assert.deepEqual(
    homeStories([
      older,
      { ...latest, id: "policy", category: "policy" },
      latest,
      recap,
      latest,
    ]).map((p) => p.id),
    ["latest", "recap"],
  );
  assert.deepEqual(homeStories([latest]), [latest]);
  assert.deepEqual(homeStories([]), []);
});

test("home news prioritizes Okcheon, omits expired deadlines using Korean time, and preserves eligibility", () => {
  const now = Date.parse("2026-11-28T15:30:00Z"); // already Nov 29 in Korea
  const p = {
    category: "policy",
    createdAt: "2026-11-28T09:00:00Z",
    policy: { deadline: "", eligibility: "만 19~39세, 옥천군 거주자" },
  };
  const input = [
    { ...p, id: "old", title: "옥천 마감 소식", policy: { ...p.policy, deadline: "2026-11-28" } },
    { ...p, id: "local", title: "옥천 청년센터" },
    { ...p, id: "due", title: "옥천 모집", policy: { ...p.policy, deadline: "2026-11-29" } },
    {
      ...p,
      id: "regional",
      title: "충북 소식",
      policy: { deadline: "", eligibility: "충북 청년" },
    },
    { ...p, id: "story", category: "story" },
  ];
  const result = homeNews(input, now);
  assert.deepEqual(
    result.map((p) => p.id),
    ["due", "local", "regional"],
  );
  assert.equal(result[1].policy.eligibility, "만 19~39세, 옥천군 거주자");
  assert.equal(input.length, 5);
});

test("home lists meetings and programs, not group orders", () => {
  const now = Date.parse("2026-12-01T09:00:00+09:00");
  const meet = {
    id: "m",
    status: "open",
    count: 1,
    capacity: 4,
    startsAt: "2026-12-02T19:00:00+09:00",
    endsAt: "2026-12-02T20:00:00+09:00",
  };
  const order = {
    ...meet,
    id: "o",
    order: {
      deadline: "2026-12-02T10:00:00+09:00",
      quantity: 1,
      minimum: 2,
      maximum: 4,
      confirmedAt: null,
    },
  };
  assert.deepEqual(
    homeCompanionList([meet, order], now).map((e) => e.id),
    ["m"],
  );
});

test("policy fit uses the notice's age range and residence, and keeps unclear notices", async () => {
  const { policyFits } = await import(
    "data:text/javascript;base64," + Buffer.from(output.outputFiles[0].text).toString("base64")
  );
  const post = (title, eligibility) => ({ title, policy: { eligibility } });
  const rent = post("옥천군 청년 월세 지원", "옥천군 거주 19~39세 청년");
  const jobs = post("일자리센터 취업 상담", "옥천에서 일자리를 찾는 사람");
  assert.equal(policyFits(rent, { age: 29, home: "okcheon" }), true);
  assert.equal(policyFits(rent, { age: 41, home: "okcheon" }), false);
  assert.equal(
    policyFits(rent, { age: 29, home: "daejeon" }),
    false,
    "Daejeon residents can't get it",
  );
  assert.equal(policyFits(jobs, { age: 29, home: "daejeon" }), true);
  assert.equal(policyFits(post("상담", "청년 누구나"), { age: 52, home: null }), true);
  const q = (id, title, createdAt) => ({
    id,
    title,
    createdAt,
    category: "policy",
    policy: { deadline: "" },
  });
  const today = Date.parse("2026-12-01T09:00:00+09:00");
  assert.equal(
    homeNotice(
      [
        q("old", "[공지] 지난달 안내", "2026-11-01T00:00:00Z"),
        q("new", "[공지] 이번 주 모임 장소 변경", "2026-11-30T00:00:00Z"),
        q("post", "그냥 글", "2026-12-01T00:00:00Z"),
      ],
      today,
    ).id,
    "new",
  );
  assert.equal(homeNotice([q("old", "[공지] 지난달 안내", "2026-11-01T00:00:00Z")], today), null);
});

test("home notices only use operator-only policy posts and omit expired or future notices", () => {
  const now = Date.parse("2026-11-30T10:00:00+09:00");
  const notice = {
    id: "notice",
    category: "policy",
    title: "[공지] 장소 변경",
    createdAt: "2026-11-29T09:00:00Z",
    policy: { deadline: "2026-11-30" },
  };
  assert.equal(homeNotice([notice], now)?.id, "notice");
  assert.equal(homeNotice([{ ...notice, category: "story" }], now), null);
  assert.equal(homeNotice([{ ...notice, policy: { deadline: "2026-11-29" } }], now), null);
  assert.equal(homeNotice([{ ...notice, createdAt: "2026-12-01T09:00:00Z" }], now), null);
  assert.deepEqual(homeNews([notice], now), [], "the same notice is not repeated below");
});
