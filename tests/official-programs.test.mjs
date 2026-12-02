import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { officialProgram } from "../server/official-programs.mjs";
import { validateOperation } from "../server/community-validation.mjs";
const source = JSON.parse(
  await readFile(new URL("../server/data/ok-youth-20261128.json", import.meta.url), "utf8"),
);
const bundle = await build({
  entryPoints: ["src/meetings/official-programs.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const { programRecruiting, programRegistration, programQuota, programDeadline } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
const home = await build({
  entryPoints: ["src/home/home-feed.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const { homeInvitations } = await import(
  "data:text/javascript;base64," + Buffer.from(home.outputFiles[0].text).toString("base64")
);

test("verified official inputs preserve published quotas and links without fabricating applications", () => {
  const rows = source.programs.map(officialProgram);
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map((p) => p.capacity),
    [4, 10, 30],
  );
  assert.equal(new Set(rows.map((p) => p.slug)).size, 3);
  assert.ok(
    rows.every(
      (p) =>
        p.registrationEnd === "2026-12-03" &&
        p.applyUrl.startsWith("https://form.naver.com/response/"),
    ),
  );
  assert.ok(rows.every((p) => !("count" in p) && !("participants" in p) && !("remaining" in p)));
  for (const change of [
    { applyUrl: "javascript:alert(1)" },
    { sourceUrl: "https://instagram.com.evil.test/x" },
    { meetingLocation: { ...rows[0].meetingLocation, lat: NaN } },
    { registrationEnd: "2026-02-30" },
    { endsAt: rows[0].startsAt },
    { capacity: 0 },
  ])
    assert.throws(() => officialProgram({ ...source.programs[0], ...change }));
  // A performance or open class may publish no headcount; that is stored as unknown, not 0.
  assert.equal(officialProgram({ ...source.programs[0], capacity: null }).capacity, null);
  assert.equal(
    officialProgram({ ...source.programs[0], sourceUrl: "https://www.cpu.ac.kr/lifelong/x" })
      .sourceUrl,
    "https://www.cpu.ac.kr/lifelong/x",
  );
});

test("official recruitment uses Korea's calendar and never presents quota as remaining seats", () => {
  const p = { registrationStart: "2026-11-27", registrationEnd: "2026-12-03" };
  assert.equal(programRegistration(p, Date.parse("2026-11-26T14:59:00Z")), "upcoming");
  assert.equal(programRecruiting(p, Date.parse("2026-11-26T15:00:00Z")), true);
  assert.equal(programRecruiting(p, Date.parse("2026-12-03T14:59:00Z")), true);
  assert.equal(programRegistration(p, Date.parse("2026-12-03T15:00:00Z")), "closed");
  assert.equal(programQuota(4), "모집 4명 · 신청 현황은 공식 안내에서");
  assert.ok(!programQuota(4).includes("남음"));
  const event = {
    status: "open",
    source: "external",
    count: 0,
    capacity: 4,
    endsAt: "2026-12-07T21:00:00+09:00",
    startsAt: "2026-12-07T19:00:00+09:00",
    external: p,
  };
  assert.equal(homeInvitations([event], Date.parse("2026-11-28T12:00:00+09:00")).length, 1);
  // Registration closed, program not started: still listed so people can find companions.
  assert.equal(homeInvitations([event], Date.parse("2026-12-04T12:00:00+09:00")).length, 1);
  assert.equal(homeInvitations([event], Date.parse("2026-12-07T19:30:00+09:00")).length, 0);
});

test("public meeting creation cannot promote itself into an official listing", () => {
  const p = source.programs[0];
  const input = validateOperation("event.create", {
    clientId: crypto.randomUUID(),
    persona: { name: "청년", avatar: "grape" },
    plan: { mode: "self" },
    event: {
      ...p,
      source: "external",
      external: { publisher: "청년이랑" },
      capacity: 4,
      rideTimes: ["21:30"],
    },
  });
  assert.equal(input.event.source, undefined);
  assert.equal(input.event.external, undefined);
});

test("application deadline reads D-n, 오늘 마감 or 마감 in Korean days", () => {
  const at = Date.parse("2026-11-29T23:30:00+09:00");
  assert.equal(programDeadline({ registrationEnd: "2026-12-03" }, at), "D-4");
  assert.equal(programDeadline({ registrationEnd: "2026-11-29" }, at), "오늘 마감");
  assert.equal(programDeadline({ registrationEnd: "2026-11-28" }, at), "마감");
  assert.equal(programDeadline({ registrationEnd: null }, at), null);
});
