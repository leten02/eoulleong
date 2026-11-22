import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { createCommunityHandler } from "../server/community.mjs";
import { database } from "../server/community-db.mjs";
import { seal } from "../server/kakao.mjs";
const run = randomBytes(6).toString("hex"),
  prefix = `qa:${run}:`,
  sql = await database(process.env.DATABASE_URL);
const env = {
  ...process.env,
  COMMUNITY_ENABLED: "true",
  COMMUNITY_TEST_MODE: "true",
  SESSION_SECRET: randomBytes(32).toString("hex"),
  ADMIN_KAKAO_IDS: prefix + "admin",
  APP_ORIGIN: "http://127.0.0.1:5186",
};
const handler = createCommunityHandler(env),
  server = createServer((req, res) => handler(req, res));
await new Promise((r) => server.listen(5186, "127.0.0.1", r));
let checks = 0;
const check = (value, message) => {
  assert.ok(value, message);
  checks++;
};
async function api(user, op, data = {}, expected = 200) {
  const read = ["bootstrap", "snapshot", "admin.queue"].includes(op),
    url = new URL("/api/community", env.APP_ORIGIN);
  if (read) {
    url.searchParams.set("op", op);
    for (const [k, v] of Object.entries(data)) url.searchParams.set(k, v);
  }
  const res = await fetch(url, {
    method: read ? "GET" : "POST",
    headers: {
      Origin: env.APP_ORIGIN,
      "Content-Type": "application/json",
      ...(user
        ? {
            Cookie:
              "eoulleong_session=" +
              seal({ id: prefix + user, exp: Date.now() + 3600000 }, env.SESSION_SECRET),
          }
        : {}),
    },
    body: read ? undefined : JSON.stringify({ op, data }),
  });
  const result = await res.json();
  assert.equal(
    res.status,
    expected,
    `${op}: ${result.error || JSON.stringify(result).slice(0, 200)}`,
  );
  checks++;
  return result.data || result;
}
const persona = (name) => ({
    name,
    avatar: name === "모모" ? "apricot" : "grape",
    accessory: "wave",
    nameMode: "nickname",
    mood: "",
  }),
  plan = (mode, seats = 0) => ({
    mode,
    area: mode === "self" ? "" : "대전 동구",
    time: mode === "self" ? "" : "20:50",
    gender: "여성",
    sameGender: false,
    seats,
  });
const tomorrow = new Date(Date.now() + 86400000 + 9 * 3600000).toISOString().slice(0, 10),
  event = {
    title: "비공개 검증 모임",
    description: "격리된 자동 검증 자료",
    activity: "같이 저녁 먹기",
    startsAt: tomorrow + "T18:30:00+09:00",
    endsAt: tomorrow + "T20:30:00+09:00",
    meetingPoint: "옥천역 앞",
    meetingLocation: {
      id: "123",
      name: "옥천역 앞",
      address: "충북 옥천군",
      lat: 36.298,
      lng: 127.568,
    },
    capacity: 5,
    cost: "각자 부담",
    rideTimes: ["20:50"],
  };
async function cleanup() {
  await sql.begin(async (tx) => {
    await tx.unsafe(
      "DELETE FROM eoulleong.audit WHERE actor_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1)",
      [prefix + "%"],
    );
    for (const table of ["return_proposals", "messages"])
      await tx.unsafe(
        `DELETE FROM eoulleong.${table} WHERE gathering_id IN(SELECT id FROM eoulleong.gatherings WHERE host_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1))`,
        [prefix + "%"],
      );
    await tx.unsafe(
      "DELETE FROM eoulleong.return_plans WHERE participation_id IN(SELECT id FROM eoulleong.participations WHERE user_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1))",
      [prefix + "%"],
    );
    await tx.unsafe(
      "DELETE FROM eoulleong.participations WHERE user_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1)",
      [prefix + "%"],
    );
    await tx.unsafe(
      "DELETE FROM eoulleong.gatherings WHERE host_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1)",
      [prefix + "%"],
    );
    await tx.unsafe(
      "DELETE FROM eoulleong.rate_limits WHERE user_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1)",
      [prefix + "%"],
    );
    await tx.unsafe("DELETE FROM eoulleong.users WHERE subject LIKE $1", [prefix + "%"]);
  });
}
try {
  await api(null, "snapshot", { gatheringId: randomUUID() }, 401);
  await api(null, "interest.set", { activity: "동네 한 바퀴", interested: true }, 401);
  await api("a", "interest.set", { activity: "동네 한 바퀴", interested: true });
  await api("a", "interest.set", { activity: "동네 한 바퀴", interested: true });
  const ownInterests = (await api("a", "bootstrap")).me.activityInterests;
  check(
    ownInterests.length === 1 && ownInterests[0] === "동네 한 바퀴",
    "interest retry duplicated selection",
  );
  check(
    (await api("b", "bootstrap")).me.activityInterests.length === 0,
    "interest leaked into another account",
  );
  check((await api(null, "bootstrap")).me === null, "public interest disclosure");
  await api("a", "interest.set", { activity: "동네 한 바퀴", interested: false });
  check(
    (await api("a", "bootstrap")).me.activityInterests.length === 0,
    "interest removal did not persist",
  );

  const clientId = randomUUID(),
    createData = { event, clientId, persona: persona("단풍"), plan: plan("driver", 1) };
  const g = await api("a", "event.create", createData);
  check(
    (await api("a", "event.create", createData)).id === g.id,
    "create retry duplicated meeting",
  );
  await api("outsider", "snapshot", { gatheringId: g.id }, 403);
  check(
    JSON.stringify((await api("a", "snapshot", { gatheringId: g.id })).event.meetingLocation) ===
      JSON.stringify(
        (await api(null, "bootstrap")).events.find((e) => e.id === g.id).meetingLocation,
      ),
    "venue differs between room and public event",
  );
  check(
    (await api("b", "bootstrap")).events.find((e) => e.id === g.id).meetingLocation.lat ===
      event.meetingLocation.lat,
    "venue coordinates did not persist for another account",
  );
  await api("b", "event.join", {
    gatheringId: g.id,
    persona: persona("모모"),
    plan: plan("passenger"),
  });
  await api("c", "event.join", {
    gatheringId: g.id,
    persona: persona("여울"),
    plan: plan("passenger"),
  });
  let room = await api("a", "snapshot", { gatheringId: g.id });
  check(room.members.length === 3, "join persistence");
  const bid = room.members.find((m) => m.name === "모모").id,
    cid = room.members.find((m) => m.name === "여울").id;
  const msgData = {
    gatheringId: g.id,
    clientId: randomUUID(),
    body: "안녕하세요. 옥천역에서 만나요.",
  };
  await api("b", "message.send", msgData);
  await api("b", "message.send", msgData);
  room = await api("a", "snapshot", { gatheringId: g.id });
  check(
    room.messages.length === 1 && room.messages[0].name === "모모",
    "shared chat and idempotency",
  );
  check(!room.messages[0].isMine, "sender ownership");
  await api("c", "message.delete", { gatheringId: g.id, messageId: room.messages[0].id }, 403);
  await api("outsider", "message.send", { ...msgData, clientId: randomUUID() }, 403);
  await api("a", "proposal.create", { gatheringId: g.id, peerId: bid }, 409);
  for (const name of ["a", "b", "c"])
    await api(name, "verification.request", { workplace: "검증용 비공개 근무처" });
  await api("b", "admin.queue", {}, 403);
  const queue = await api("admin", "admin.queue");
  for (const user of queue.requests)
    await api("admin", "verification.review", {
      userId: user.id,
      decision: "verified",
      note: "테스트 계정의 격리 검증",
    });
  room = await api("a", "snapshot", { gatheringId: g.id });
  const exposed = JSON.stringify({ ...room, me: undefined });
  check(
    !exposed.includes("검증용 비공개 근무처") &&
      !exposed.includes(prefix) &&
      !exposed.includes("gender"),
    "private data exposed",
  );
  const q = await api("a", "proposal.create", { gatheringId: g.id, peerId: bid });
  await api(
    "c",
    "proposal.respond",
    { gatheringId: g.id, proposalId: q.id, decision: "accept" },
    403,
  );
  const first = await api("a", "proposal.respond", {
    gatheringId: g.id,
    proposalId: q.id,
    decision: "accept",
    peerAccepted: true,
    passengerAccepted: true,
  });
  check(first.status === "pending", "single acceptance finalized ride");
  let bro = await api("b", "snapshot", { gatheringId: g.id });
  check(!bro.proposals[0].myAccepted && bro.proposals[0].peerAccepted, "acceptance ownership");
  const second = await api("b", "proposal.respond", {
    gatheringId: g.id,
    proposalId: q.id,
    decision: "accept",
  });
  check(second.status === "accepted", "mutual acceptance failed");
  await api("a", "proposal.create", { gatheringId: g.id, peerId: cid }, 409);
  check(
    (
      await api("b", "proposal.respond", {
        gatheringId: g.id,
        proposalId: q.id,
        decision: "accept",
      })
    ).status === "accepted",
    "idempotent acceptance",
  );
  await api("a", "plan.update", { gatheringId: g.id, plan: plan("driver", 1) });
  check(
    (await api("b", "snapshot", { gatheringId: g.id })).proposals.length === 0,
    "changed plans retained consent",
  );
  const q1 = await api("a", "proposal.create", { gatheringId: g.id, peerId: bid }),
    q2 = await api("a", "proposal.create", { gatheringId: g.id, peerId: cid });
  await api("a", "proposal.respond", { gatheringId: g.id, proposalId: q1.id, decision: "accept" });
  await api("a", "proposal.respond", { gatheringId: g.id, proposalId: q2.id, decision: "accept" });
  const attempts = await Promise.allSettled([
    api("b", "proposal.respond", { gatheringId: g.id, proposalId: q1.id, decision: "accept" }),
    api("c", "proposal.respond", { gatheringId: g.id, proposalId: q2.id, decision: "accept" }),
  ]);
  check(
    attempts.filter((x) => x.status === "fulfilled").length === 1,
    "concurrent ride overbooked",
  );
  room = await api("a", "snapshot", { gatheringId: g.id });
  check(
    room.proposals.filter((q) => q.status === "accepted").length === 1,
    "seat capacity invariant",
  );
  const confirmed = room.proposals[0];
  await api("a", "proposal.respond", {
    gatheringId: g.id,
    proposalId: confirmed.id,
    decision: "cancel",
  });
  check(
    (await api("a", "snapshot", { gatheringId: g.id })).proposals.length === 0,
    "cancel did not release consent",
  );
  const cap = await api("a", "event.create", {
    ...createData,
    clientId: randomUUID(),
    event: { ...event, capacity: 2 },
  });
  const joined = await Promise.allSettled(
    ["b", "c"].map((name) =>
      api(name, "event.join", { gatheringId: cap.id, persona: persona(name), plan: plan("self") }),
    ),
  );
  check(
    joined.filter((x) => x.status === "fulfilled").length === 1,
    "concurrent join exceeded capacity",
  );
  check(
    (await api("a", "snapshot", { gatheringId: cap.id })).members.length === 2,
    "capacity count",
  );
  await api("b", "event.cancel", { gatheringId: g.id }, 403);
  await api("b", "event.leave", { gatheringId: g.id });
  await api("b", "snapshot", { gatheringId: g.id }, 403);
  await api("a", "event.cancel", { gatheringId: g.id });
  await api("a", "snapshot", { gatheringId: g.id }, 403);
  for (let batch = 0; batch < 3; batch++)
    await Promise.all(Array.from({ length: 12 }, (_, i) => api(i % 2 ? "a" : "c", "bootstrap")));
  const reflection = await api("a", "event.create", { ...createData, clientId: randomUUID() });
  await api("b", "event.join", {
    gatheringId: reflection.id,
    persona: persona("모모"),
    plan: plan("self"),
  });
  await api(null, "reflection.set", { gatheringId: reflection.id, feeling: "happy" }, 401);
  await api("outsider", "reflection.set", { gatheringId: reflection.id, feeling: "sad" }, 403);
  await api(
    "a",
    "reflection.set",
    { gatheringId: reflection.id, feeling: "happy", endsAt: "2000-01-01" },
    409,
  );
  await sql.unsafe(
    "UPDATE eoulleong.gatherings SET starts_at=now()-interval '3 hours',ends_at=now()-interval '1 hour' WHERE id=$1 AND is_test=true AND host_id IN(SELECT id FROM eoulleong.users WHERE subject=$2)",
    [reflection.id, prefix + "a"],
  );
  await api("a", "reflection.set", { gatheringId: reflection.id, feeling: "happy" });
  await api("b", "reflection.set", {
    gatheringId: reflection.id,
    feeling: "sad",
    userId: "forged",
    avatar: "grape",
  });
  let ar = (await api("a", "bootstrap")).participationRecords.find(
      (r) => r.gatheringId === reflection.id,
    ),
    br = (await api("b", "bootstrap")).participationRecords.find(
      (r) => r.gatheringId === reflection.id,
    );
  check(
    ar.feeling === "happy" && ar.avatar === "grape",
    "self reflection missing or overwritten by peer",
  );
  check(br.feeling === "sad" && br.avatar === "apricot", "per-meeting character not preserved");
  check(
    (await api(null, "bootstrap")).participationRecords.length === 0,
    "reflection disclosed publicly",
  );
  check(
    !(await api("a", "snapshot", { gatheringId: reflection.id })).members.some(
      (m) => "feeling" in m || "reflection_feeling" in m,
    ),
    "reflection disclosed to peers",
  );
  await api("b", "event.create", {
    ...createData,
    clientId: randomUUID(),
    persona: persona("여울"),
  });
  check(
    (await api("b", "bootstrap")).participationRecords.find((r) => r.gatheringId === reflection.id)
      .avatar === "apricot",
    "later character changed earlier reflection",
  );
  await api("b", "reflection.set", { gatheringId: reflection.id, feeling: "happy" });
  check(
    (await api("b", "bootstrap")).participationRecords.find((r) => r.gatheringId === reflection.id)
      .feeling === "happy",
    "reflection edit not persisted",
  );
  await api("b", "reflection.set", { gatheringId: reflection.id, feeling: null });
  br = (await api("b", "bootstrap")).participationRecords.find(
    (r) => r.gatheringId === reflection.id,
  );
  check(br.feeling === null && br.recordedAt === null, "reflection clear not persisted");
  const publicRows = await sql.unsafe(
    "SELECT count(*)::int AS n FROM eoulleong.gatherings WHERE is_test=false AND title=$1",
    [event.title],
  );
  check(publicRows[0].n === 0, "test events in public feed");
  const permissions = await sql.unsafe(
    "SELECT has_schema_privilege('anon','eoulleong','USAGE') AS anon,has_function_privilege('anon','eoulleong.request(text,boolean,boolean,text,jsonb)','EXECUTE') AS rpc",
  );
  check(!permissions[0].anon && !permissions[0].rpc, "anonymous database access");
  await writeFile(
    "output/community-verification.json",
    JSON.stringify(
      { provider: "Supabase", checks, result: "passed", testedAt: new Date().toISOString() },
      null,
      2,
    ),
  );
  console.log(`Supabase multi-user verification passed: ${checks} checks`);
} finally {
  await cleanup();
  await new Promise((r) => server.close(r));
  await sql.end({ timeout: 5 });
}
