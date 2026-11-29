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
const { homeInvitations, homeStories, homeNews, inTimeSlot, homeCompanionList } = await import(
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

test("time picks sort meetings into lunch, right after work, weekend and today (Korea time)", () => {
  const at = (startsAt) => ({ startsAt });
  const now = Date.parse("2026-12-01T09:00:00+09:00"); // Tuesday
  assert.equal(inTimeSlot(at("2026-12-02T12:00:00+09:00"), "lunch", now), true);
  assert.equal(
    inTimeSlot(at("2026-12-05T12:00:00+09:00"), "lunch", now),
    false,
    "Saturday lunch is weekend",
  );
  assert.equal(inTimeSlot(at("2026-12-02T18:30:00+09:00"), "after-work", now), true);
  assert.equal(inTimeSlot(at("2026-12-02T21:30:00+09:00"), "after-work", now), false);
  assert.equal(inTimeSlot(at("2026-12-06T14:00:00+09:00"), "weekend", now), true);
  assert.equal(inTimeSlot(at("2026-12-01T19:00:00+09:00"), "today", now), true);
  assert.equal(
    inTimeSlot(at("2026-12-01T19:00:00Z"), "today", now),
    false,
    "UTC evening is the next Korean day",
  );
  assert.equal(
    inTimeSlot({ ...at("2026-12-02T12:00:00+09:00"), order: { scheduleTbd: true } }, "lunch", now),
    false,
  );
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
  const { policyFits, weeklyQuestion } = await import(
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
  const q = (id, title, createdAt) => ({ id, title, createdAt });
  assert.equal(
    weeklyQuestion([
      q("a", "[이번 주 질문] 혼밥하기 좋은 곳", "2026-11-23T00:00:00Z"),
      q("b", "[이번 주 질문] 퇴근길 산책 코스", "2026-11-30T00:00:00Z"),
      q("c", "그냥 글", "2026-12-01T00:00:00Z"),
    ]).id,
    "b",
  );
  assert.equal(weeklyQuestion([q("c", "그냥 글", "2026-12-01T00:00:00Z")]), null);
});

test("bento clock counts down to 18:00 on weekdays and counts open meetings otherwise", async () => {
  const { workClock } = await import(
    "data:text/javascript;base64," + Buffer.from(output.outputFiles[0].text).toString("base64")
  );
  const at = (iso) => Date.parse(iso);
  assert.deepEqual(workClock([], at("2026-11-30T15:20:00+09:00")), {
    label: "퇴근까지",
    value: "2h 40m",
  });
  assert.deepEqual(workClock([], at("2026-11-30T17:35:00+09:00")), {
    label: "퇴근까지",
    value: "25m",
  });
  const tonight = { startsAt: "2026-11-30T19:00:00+09:00", endsAt: "2026-11-30T21:00:00+09:00" };
  const past = { startsAt: "2026-11-30T12:00:00+09:00", endsAt: "2026-11-30T13:00:00+09:00" };
  assert.deepEqual(workClock([tonight, past], at("2026-11-30T18:10:00+09:00")), {
    label: "오늘 남은 약속",
    value: "1개",
  });
  const sunday = { startsAt: "2026-12-06T14:00:00+09:00", endsAt: "2026-12-06T16:00:00+09:00" };
  assert.deepEqual(workClock([sunday], at("2026-12-05T10:00:00+09:00")), {
    label: "이번 주말 약속",
    value: "1개",
  });
});

test("bento features the program most people go to, counts days in Korea time and only real grapes", async () => {
  const { featuredProgram, daysUntil, grapesOf } = await import(
    "data:text/javascript;base64," + Buffer.from(output.outputFiles[0].text).toString("base64")
  );
  const prog = (id, count, end, start) => ({
    id,
    startsAt: start,
    external: { registrationEnd: end },
    companions: { count },
  });
  const a = prog("a", 0, "2026-12-03", "2026-12-07T19:00:00+09:00");
  const b = prog("b", 2, "2026-12-05", "2026-12-08T19:00:00+09:00");
  const c = prog("c", 0, "2026-12-01", "2026-12-09T19:00:00+09:00");
  const day = Date.parse("2026-11-29T12:00:00+09:00");
  assert.equal(featuredProgram([a, b, c, { id: "meet", startsAt: "x" }], day).id, "b");
  assert.equal(featuredProgram([a, c], day).id, "c");
  assert.equal(featuredProgram([{ id: "meet" }], day), null);
  // A closed program never beats one still open, even with more people going.
  const closed = prog("z", 5, "2026-11-20", "2026-12-01T19:00:00+09:00");
  assert.equal(featuredProgram([closed, a], day).id, "a");
  // 23:30 KST on Nov 29 is still Nov 29 in Korea.
  assert.equal(daysUntil("2026-12-03", Date.parse("2026-11-29T23:30:00+09:00")), 4);
  assert.equal(daysUntil("2026-11-29", Date.parse("2026-11-29T00:10:00+09:00")), 0);
  const now = Date.parse("2026-11-29T12:00:00+09:00");
  const mine = [
    { id: "done", status: "open", endsAt: "2026-11-28T20:00:00+09:00" },
    { id: "cancelled", status: "cancelled", endsAt: "2026-11-28T20:00:00+09:00" },
    { id: "official", status: "open", external: {}, endsAt: "2026-11-28T20:00:00+09:00" },
    { id: "later", status: "open", endsAt: "2026-12-01T20:00:00+09:00" },
  ];
  assert.deepEqual(
    grapesOf(mine, now).map((e) => e.id),
    ["done"],
  );
});
