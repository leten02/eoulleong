// E2E plumbing: an isolated local database, the preview server and a headless browser (gstack browse).
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { validateOperation } from "../../server/community-validation.mjs";
import { upsertOfficialPrograms } from "../../server/official-programs.mjs";

export const PORT = Number(process.env.E2E_PORT) || 5198;
export const U = `http://127.0.0.1:${PORT}`;
const PG = process.env.E2E_PG || "postgres://orders_test@127.0.0.1:55439";
export const DB = `${PG}/eoulleong_orders_test_e2e`;
const BROWSE =
  process.env.BROWSE_BIN || join(homedir(), ".claude/skills/gstack/browse/dist/browse");
// Browse accepts the workspace and /private/tmp; macOS tmpdir() can point outside both.
export const OUT = join(process.cwd(), "output", "e2e");
mkdirSync(OUT, { recursive: true });
const browserEnv = { ...process.env, BROWSE_STATE_FILE: join(OUT, "browse.json") };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- environment ----------
export async function prepare({ build = true } = {}) {
  if (!existsSync(BROWSE))
    throw Error(`gstack browse not found at ${BROWSE}. Set BROWSE_BIN or run gstack setup.`);
  const admin = new pg.Client({ connectionString: PG + "/postgres", ssl: false });
  try {
    await admin.connect();
  } catch (e) {
    throw Error(`Local Postgres not reachable at ${PG} (${e.message}). Set E2E_PG.`);
  }
  await admin.query(
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='eoulleong_orders_test_e2e' AND pid<>pg_backend_pid()",
  );
  await admin.query("DROP DATABASE IF EXISTS eoulleong_orders_test_e2e");
  await admin.query("CREATE DATABASE eoulleong_orders_test_e2e");
  await admin.end();
  const db = new pg.Client({ connectionString: DB, ssl: false });
  await db.connect();
  await db.query(
    "DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; END $$",
  );
  await db.end();
  run("node", ["scripts/e2e/migrate-local.mjs"], { DATABASE_URL: DB }, "migrations");
  if (build) run("pnpm", ["-s", "build"], {}, "build");
  const server = spawn("node", ["scripts/preview-shared-orders.mjs", "--seed"], {
    env: { ...process.env, PREVIEW_PORT: String(PORT), ORDER_TEST_DB: DB },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  for (let i = 0; i < 60; i++) {
    if (
      await fetch(U + "/").then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    if (server.exitCode !== null) throw Error("Preview server stopped:\n" + log);
    await sleep(500);
  }
  return { stop: () => server.kill(), log: () => log };
}
function run(cmd, args, env, label) {
  const r = spawnSync(cmd, args, { env: { ...process.env, ...env }, encoding: "utf8" });
  if (r.status !== 0) throw Error(`${label} failed:\n${r.stdout}\n${r.stderr}`);
}

// ---------- data fixtures (local test DB only) ----------
export async function fixtures() {
  const pool = new pg.Pool({ connectionString: DB, ssl: false });
  const officialSource = JSON.parse(readFileSync("server/data/ok-youth-20261128.json", "utf8"));
  const officialSql = {
    begin: async (work) => {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const result = await work({
          unsafe: async (q, args = []) => (await c.query(q, args)).rows,
        });
        await c.query("COMMIT");
        return result;
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    },
  };
  const fixtureDay = (n) =>
    new Date(Date.now() + 9 * 3600000 + n * 86400000).toISOString().slice(0, 10);
  const official = await upsertOfficialPrograms(
    officialSql,
    officialSource.programs.map((p, i) => ({
      ...p,
      registrationStart: fixtureDay(-1),
      registrationEnd: fixtureDay(3),
      startsAt: fixtureDay(6 + i) + "T19:00:00+09:00",
      endsAt: fixtureDay(6 + i) + "T21:00:00+09:00",
    })),
    true,
  );
  const r = async (subject, op, data) =>
    (
      await pool.query("SELECT eoulleong.request($1,false,true,$2,$3::jsonb) AS data", [
        subject,
        op,
        JSON.stringify(validateOperation(op, data)),
      ])
    ).rows[0].data;
  for (const a of ["guest", "host", "other", "admin"])
    await pool.query("SELECT eoulleong.request($1,false,true,'bootstrap','{}'::jsonb)", [
      "qa:preview:" + a,
    ]);
  const p = (name, avatar = "grape") => ({
    name,
    avatar,
    accessory: "wave",
    nameMode: "nickname",
    mood: "",
  });
  const day = (n) => new Date(Date.now() + 9 * 3600000 + n * 86400000).toISOString().slice(0, 10);
  const self = { mode: "self" };
  const event = (title, activity, n, extra = {}) => ({
    title,
    description: "",
    activity,
    startsAt: day(n) + "T19:30:00+09:00",
    endsAt: day(n) + "T20:30:00+09:00",
    meetingPoint: "옥천체육센터",
    capacity: 4,
    cost: "각자 부담",
    rideTimes: ["20:50"],
    ...extra,
  });
  const ex = await r("qa:preview:other", "event.create", {
    clientId: crypto.randomUUID(),
    persona: p("마루", "sage"),
    plan: self,
    event: event("퇴근하고 배드민턴 한 게임", "같이 운동하기", 1, {
      description: "라켓 없어도 빌려 드려요.",
      cost: "코트 이용료 1인 2,000원",
    }),
  });
  const ord = await r("qa:preview:host", "order.create", {
    clientId: crypto.randomUUID(),
    persona: p("모아"),
    plan: self,
    event: {
      ...event("한정판 수제 도시락 · 메뉴 골라요", "같이 저녁 먹기", 60),
      meetingPoint: "옥천신문사",
      capacity: 30,
      cost: "메뉴 3가지",
      rideTimes: ["20:00"],
    },
    order: {
      kind: "split",
      item: "수제 도시락 1개",
      unit: "개",
      unitPrice: 7000,
      minimum: 3,
      maximum: 20,
      supplier: "옥천 반찬가게",
      scheduleTbd: true,
      options: [
        { name: "불고기", price: 8000 },
        { name: "제육", price: 7500 },
        { name: "비건", price: 7000 },
      ],
    },
  });
  // 함께 귀가: guest needs a car, other drives the same way at the same time.
  const ride = await r("qa:preview:host", "event.create", {
    clientId: crypto.randomUUID(),
    persona: p("모아"),
    plan: self,
    event: event("저녁 산책하고 같이 귀가", "동네 한 바퀴", 2, {
      meetingPoint: "옥천역",
      rideTimes: ["21:00"],
    }),
  });
  const way = { area: "옥천읍", time: "21:00", gender: "", sameGender: false };
  await r("qa:preview:guest", "event.join", {
    gatheringId: ride.id,
    persona: p("동동"),
    plan: { mode: "passenger", ...way },
  });
  await r("qa:preview:other", "event.join", {
    gatheringId: ride.id,
    persona: p("마루", "sage"),
    plan: { mode: "driver", seats: 2, ...way },
  });
  // A meeting guest joined that already happened, for the review (후기) flow.
  const past = await r("qa:preview:other", "event.create", {
    clientId: crypto.randomUUID(),
    persona: p("마루", "sage"),
    plan: self,
    event: event("어제 함께한 보드게임", "보드게임 한 판", 3),
  });
  await r("qa:preview:guest", "event.join", {
    gatheringId: past.id,
    persona: p("동동"),
    plan: self,
  });
  await pool.query(
    "UPDATE eoulleong.gatherings SET starts_at=now()-interval '1 day',ends_at=now()-interval '23 hours' WHERE id=$1",
    [past.id],
  );
  // A meeting the host will cancel from the screen.
  const cancel = await r("qa:preview:host", "event.create", {
    clientId: crypto.randomUUID(),
    persona: p("모아"),
    plan: self,
    event: event("주말 산책 한 바퀴", "동네 한 바퀴", 4, { meetingPoint: "옥천 향수공원" }),
  });
  await r("qa:preview:guest", "event.join", {
    gatheringId: cancel.id,
    persona: p("동동"),
    plan: self,
  });
  await pool.query("UPDATE eoulleong.users SET verification='verified'");
  // Start every scenario with an empty bell: only notifications the scenarios create should count.
  await pool.query("UPDATE eoulleong.notifications SET read_at=now() WHERE read_at IS NULL");
  await pool.end();
  return {
    ex: ex.id,
    ord: ord.id,
    ride: ride.id,
    past: past.id,
    cancel: cancel.id,
    official: official.map((p) => p.id),
  };
}

// ---------- browser ----------
export function browse(...args) {
  const out = execFileSync(BROWSE, args, { env: browserEnv, encoding: "utf8", timeout: 45000 });
  return out
    .split("\n")
    .filter((l) => !l.startsWith("[browse]"))
    .join("\n")
    .trim();
}
export const js = (expr) => browse("js", expr);
export async function login(actor) {
  browse("goto", `${U}/__test/login?actor=${actor}`);
}
export async function open(hash) {
  // `hash` is the screen path without the leading slash ("room/<id>"); the name is historical.
  const path = hash === "today" ? "" : hash;
  browse("goto", `${U}/${path}?r=${Math.random().toString(36).slice(2)}`);
  await waitFor(
    "document.querySelector('.dock-tab,.home-toolbar,.live-room-layout,dialog[open]')?'ready':''",
    "ready",
  );
}
export const shot = (name) => browse("screenshot", join(OUT, name + ".png"));
// Poll until the expression's value contains `want` (or equals it with exact), then return it.
export async function waitFor(expr, want, { exact = false, timeout = 8000 } = {}) {
  const end = Date.now() + timeout;
  let got = "";
  while (Date.now() < end) {
    got = js(expr);
    if (exact ? got === String(want) : got.includes(String(want))) return got;
    await sleep(300);
  }
  return got;
}
// Click the first element matching selector (and text); a missing target fails the step right away.
export function click(selector, text = "") {
  const r = js(
    `(()=>{const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.textContent.includes(${JSON.stringify(text)}));if(!el)return 'missing';el.click();return 'ok'})()`,
  );
  if (r !== "ok") throw Error(`클릭 대상 없음: ${selector}${text ? ` "${text}"` : ""}`);
}
export function fill(selector, value) {
  const r = js(
    `(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)return 'missing';const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()`,
  );
  if (r !== "ok") throw Error(`입력칸 없음: ${selector}`);
}
export const text = (selector) =>
  `document.querySelector(${JSON.stringify(selector)})?.textContent||''`;
export const overflowScript = readFileSync(new URL("./overflow.js", import.meta.url), "utf8");

// ---------- results ----------
export const results = { pass: 0, fail: 0, failures: [] };
export function check(name, got, want, { exact = false } = {}) {
  const ok = exact ? got === String(want) : String(got).includes(String(want));
  if (ok) {
    results.pass++;
    console.log(`  ✅ ${name}`);
  } else {
    results.fail++;
    results.failures.push(name);
    console.log(
      `  ❌ ${name}\n     기대: ${exact ? "= " : "⊃ "}${want}\n     실제: ${String(got).slice(0, 200)}`,
    );
  }
}
export async function scenario(title, fn) {
  console.log(title);
  try {
    await fn();
  } catch (e) {
    results.fail++;
    results.failures.push(`${title}: ${e.message}`);
    console.log(`  ❌ 중단: ${e.message}`);
    try {
      shot("fail-" + title.split(" ")[0]);
    } catch {}
  }
}
