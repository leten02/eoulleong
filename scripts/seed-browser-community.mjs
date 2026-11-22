import { readFile, writeFile } from "node:fs/promises";
const cookies = {};
for (const user of ["a", "b", "admin"]) {
  const [c] = JSON.parse(await readFile(`output/.qa-${user}.local.json`, "utf8"));
  cookies[user] = c.name + "=" + c.value;
}
async function api(user, op, data = {}) {
  const read = ["bootstrap", "snapshot", "admin.queue"].includes(op),
    url = new URL("http://127.0.0.1:5185/api/community");
  if (read) {
    url.searchParams.set("op", op);
    for (const [k, v] of Object.entries(data)) url.searchParams.set(k, v);
  }
  const r = await fetch(url, {
    method: read ? "GET" : "POST",
    headers: {
      cookie: cookies[user],
      Origin: "http://127.0.0.1:5185",
      "Content-Type": "application/json",
    },
    body: read ? undefined : JSON.stringify({ op, data }),
    signal: AbortSignal.timeout(10000),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  return d.data;
}
const date = new Date(Date.now() + 86400000 + 9 * 3600000).toISOString().slice(0, 10),
  persona = (name, avatar) => ({ name, avatar, accessory: "wave", nameMode: "nickname", mood: "" }),
  plan = (mode) => ({
    mode,
    area: "대전 동구",
    time: "20:50",
    gender: "",
    sameGender: false,
    seats: mode === "driver" ? 1 : 0,
  });
const g = await api("a", "event.create", {
  clientId: crypto.randomUUID(),
  event: {
    title: "퇴근하고 밥 한 끼",
    description: "대기실에서 먼저 인사해요.",
    activity: "같이 저녁 먹기",
    startsAt: date + "T18:30:00+09:00",
    endsAt: date + "T20:30:00+09:00",
    meetingPoint: "옥천역 앞",
    capacity: 8,
    cost: "식사 각자 부담",
    rideTimes: ["20:50"],
  },
  persona: persona("단풍", "grape"),
  plan: plan("driver"),
});
await api("b", "event.join", {
  gatheringId: g.id,
  persona: persona("모모", "apricot"),
  plan: plan("passenger"),
});
for (const [user, body] of [
  ["a", "안녕하세요. 옥천역 앞에서 만나요."],
  ["b", "반가워요. 저도 동구로 돌아가요."],
]) {
  await api(user, "message.send", { gatheringId: g.id, body, clientId: crypto.randomUUID() });
  await api(user, "verification.request", { workplace: "격리 검증용 근무처" });
}
for (const u of (await api("admin", "admin.queue")).requests)
  await api("admin", "verification.review", {
    userId: u.id,
    decision: "verified",
    note: "격리된 테스트 계정 확인",
  });
await writeFile("output/.qa-event.local.json", JSON.stringify(g), { mode: 0o600 });
console.log("Browser test meeting prepared: " + g.id);
// Reproduce overlapping polling on one warm server without query pipelining.
for (let batch = 0; batch < 5; batch++) {
  await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      api(i % 2 ? "a" : "b", i % 3 ? "snapshot" : "bootstrap", i % 3 ? { gatheringId: g.id } : {}),
    ),
  );
}
console.log("60 overlapping database requests completed without hanging");
