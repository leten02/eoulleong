// Isolated local browser verification only. Never connects to a hosted database.
import { createServer } from "node:http";
import { createRouteHandler } from "../server/ride-route.mjs";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import pg from "pg";
import { createCommunityHandler } from "../server/community.mjs";
import { seal, unseal } from "../server/kakao.mjs";
const connection = process.env.ORDER_TEST_DB;
if (!connection) throw Error("Set ORDER_TEST_DB to a migrated local test database.");
const parsed = new URL(connection);
if (
  !["127.0.0.1", "localhost"].includes(parsed.hostname) ||
  !parsed.pathname.startsWith("/eoulleong_orders_test_")
)
  throw Error("Only an isolated local test database is allowed.");
const pool = new pg.Pool({ connectionString: connection, max: 5 });
const port = Number(process.env.PREVIEW_PORT) || 5189,
  origin = `http://127.0.0.1:${port}`,
  secret = "shared-orders-local-preview-only";
const env = {
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  OPENAI_MODEL: process.env.OPENAI_MODEL,
  BIZROUTER_API_KEY: process.env.BIZROUTER_API_KEY,
  BIZROUTER_MODEL: process.env.BIZROUTER_MODEL,
  DATABASE_URL: "isolated-local-test",
  COMMUNITY_ENABLED: "true",
  COMMUNITY_TEST_MODE: "true",
  APP_ORIGIN: origin,
  SESSION_SECRET: secret,
  ADMIN_KAKAO_IDS: "qa:preview:admin",
};
const request = async (subject, op, data = {}) =>
  (
    await pool.query("SELECT eoulleong.request($1,$2,true,$3,$4::jsonb) AS data", [
      subject,
      subject === "qa:preview:admin",
      op,
      JSON.stringify(data),
    ])
  ).rows[0].data;
if (process.argv.includes("--seed")) {
  const day = new Date(Date.now() + 86400000 + 9 * 3600000).toISOString().slice(0, 10);
  for (const [i, kind] of ["split", "visit"].entries())
    await request("qa:preview:host", "order.create", {
      clientId: `00000000-0000-4000-8000-00000000000${i + 1}`,
      persona: { name: "모아", avatar: "grape", accessory: "wave", nameMode: "nickname", mood: "" },
      plan: { mode: "self" },
      event: {
        title: i ? "함께 받는 식물 분갈이" : "나눠 먹는 저녁 한 상",
        activity: i ? "커피와 수다" : "같이 저녁 먹기",
        startsAt: `${day}T18:30:00+09:00`,
        endsAt: `${day}T19:30:00+09:00`,
        meetingPoint: "옥천읍 · 받는 곳은 대기실에서 안내",
        capacity: 30,
        cost: "예시 · 결제는 앱 밖에서",
        rideTimes: ["19:30"],
      },
      order: {
        kind,
        item: i ? "작은 화분 1개 · 분갈이 흙과 작업 포함" : "1인분 · 밥과 반찬 구성",
        unit: i ? "건" : "인분",
        unitPrice: i ? 12000 : 6000,
        minimum: 3,
        maximum: 8,
        deadline: `${day}T16:00:00+09:00`,
        supplier: "옥천 반찬가게(예시)",
      },
    });
  await request("qa:preview:host", "event.create", {
    clientId: "00000000-0000-4000-8000-000000000003",
    persona: { name: "모아", avatar: "grape", accessory: "book", nameMode: "nickname", mood: "" },
    plan: { mode: "self" },
    event: {
      title: "퇴근하고 보드게임 한 판",
      description: "처음 하는 사람도 함께 규칙을 배워요.",
      activity: "보드게임 한 판",
      startsAt: `${day}T18:30:00+09:00`,
      endsAt: `${day}T19:30:00+09:00`,
      meetingPoint: "옥천읍 · 옥천역 근처 카페",
      capacity: 6,
      cost: "음료 각자 부담",
      rideTimes: ["19:30"],
    },
  });
}
if (process.argv.includes("--seed")) {
  const persona = {
    name: "모아",
    avatar: "grape",
    accessory: "wave",
    nameMode: "nickname",
    mood: "",
  };
  const story = await request("qa:preview:host", "board.create", {
    clientId: "00000000-0000-4000-8000-000000000011",
    category: "story",
    title: "",
    body: "퇴근하고 잠깐 들르기 좋은 곳 있나요?\n옥천에서 조용히 책 읽거나 이야기할 수 있는 곳이 궁금해요.",
    persona,
  });
  await request("qa:preview:other", "board.create", {
    clientId: "00000000-0000-4000-8000-000000000012",
    category: "wish",
    title: "",
    body: "혼자 주문하기엔 많은 메뉴, 나눠 먹고 싶어요.\n어떤 메뉴를 같이 주문해보고 싶으세요?",
    persona: { ...persona, name: "마루", avatar: "sage" },
  });
  await request("qa:preview:admin", "board.create", {
    clientId: "00000000-0000-4000-8000-000000000013",
    category: "policy",
    title: "운영자가 올리는 청년 정책",
    body: "화면 확인용 정책 예시입니다. 실제 지원사업이 아니며 신청할 수 없어요. 운영자는 이곳에 공고를 하나씩 정리할 수 있어요.",
    persona: { ...persona, name: "운영자" },
    policy: {
      eligibility: "예시 · 실제 공고의 거주·나이·근무 조건을 등록해요.",
      sourceUrl: "https://www.oc.go.kr/young/",
      applyUrl: "",
      deadline: "",
      contact: "예시 · 실제 공고 문의처",
    },
  });
  await request("qa:preview:other", "board.comment.create", {
    postId: story.id,
    clientId: "00000000-0000-4000-8000-000000000014",
    body: "저도 궁금해요. 괜찮은 곳 있으면 같이 가봐요.",
    persona: { ...persona, name: "마루", avatar: "sage" },
  });
}
const routeHandler = createRouteHandler({
  SESSION_SECRET: secret,
  KAKAO_REST_API_KEY: process.env.KAKAO_REST_API_KEY,
});
const handler = createCommunityHandler(env, async (_env, subject, _admin, _test, op, data) =>
  request(subject, op, data),
);
const base = resolve("dist"),
  types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".jpg": "image/jpeg",
  };
const json = (res, data) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
};
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname === "/api/community") return await handler(req, res);
    if (url.pathname === "/api/kakao-config")
      return json(res, {
        loginEnabled: true,
        mapsKey: process.env.PREVIEW_MAPS_KEY || "",
        pushKey: process.env.VAPID_PUBLIC_KEY || "",
        previewIdentity: true,
      });
    if (url.pathname === "/api/route") return await routeHandler(req, res);
    if (url.pathname === "/api/image") {
      const id = url.searchParams.get("id");
      const r = /^[0-9a-f-]{36}$/i.test(id || "")
        ? (await pool.query("SELECT mime,bytes FROM eoulleong.post_images WHERE id=$1", [id]))
            .rows[0]
        : null;
      if (!r) {
        res.statusCode = 404;
        return res.end();
      }
      res.setHeader("Content-Type", r.mime);
      return res.end(r.bytes);
    }
    if (url.pathname === "/api/session") {
      const cookie = (req.headers.cookie || "")
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith("eoulleong_session="));
      const session = unseal(cookie?.slice(18) || "", secret);
      return json(res, { user: session ? { id: session.id } : null });
    }
    if (url.pathname === "/api/kakao-login" || url.pathname === "/__test/login") {
      // "newcomer" has no saved profile; a qa_actor cookie lets the in-app login button pick the actor.
      const actors = ["guest", "host", "other", "admin", "newcomer"];
      const fromCookie = (req.headers.cookie || "").match(/(?:^|; )qa_actor=(\w+)/)?.[1];
      const asked = url.searchParams.get("actor") || fromCookie;
      const actor = actors.includes(asked) ? asked : "guest";
      // ?demo=haneul signs in as a person seeded by scripts/seed-demo-video.mjs --test.
      const demo = url.searchParams.get("demo");
      const subject =
        demo && /^[a-z]{2,12}$/.test(demo) ? "qa:demo:" + demo : "qa:preview:" + actor;
      await request(subject, "bootstrap");
      // Every QA actor except "newcomer" already went through the first-login name step.
      if (!subject.startsWith("qa:demo:") && actor !== "newcomer")
        await request(subject, "profile.name", { name: actor });
      res.setHeader(
        "Set-Cookie",
        `eoulleong_session=${seal({ id: subject, exp: Date.now() + 3600000 }, secret)}; Path=/; HttpOnly; SameSite=Lax`,
      );
      res.writeHead(302, { Location: "/?auth=success#today" });
      res.end();
      return;
    }
    if (url.pathname === "/api/logout") {
      res.setHeader("Set-Cookie", "eoulleong_session=; Path=/; Max-Age=0");
      return json(res, { ok: true });
    }
    if (url.pathname.startsWith("/api/")) {
      res.statusCode = 503;
      return json(res, { error: "Local preview has no weather/map provider." });
    }
    let file = resolve(base, "." + decodeURIComponent(url.pathname));
    if (file !== base && !file.startsWith(base + sep)) {
      res.statusCode = 403;
      res.end();
      return;
    }
    try {
      const body = await readFile(file);
      res.setHeader("Content-Type", types[extname(file)] || "application/octet-stream");
      res.end(body);
    } catch {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(await readFile(resolve(base, "index.html")));
    }
  } catch (error) {
    console.error(error.message);
    res.statusCode = 500;
    json(res, { error: "Local preview failed." });
  }
}).listen(port, "127.0.0.1", () => console.log(`Isolated shared-order preview: ${origin}`));
