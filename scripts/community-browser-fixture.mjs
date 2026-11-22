import weather from "../server/weather.mjs";
import { createServer } from "vite";
import { randomBytes } from "node:crypto";
import { writeFile, unlink } from "node:fs/promises";
import { createCommunityHandler } from "../server/community.mjs";
import { createHandler, seal } from "../server/kakao.mjs";
import { database, dispatchDatabase } from "../server/community-db.mjs";
const prefix = "qa:browser:" + randomBytes(5).toString("hex") + ":",
  secret = randomBytes(32).toString("hex");
const base = {
  ...process.env,
  SESSION_SECRET: secret,
  COMMUNITY_ENABLED: "true",
  COMMUNITY_TEST_MODE: "true",
  APP_ORIGIN: "http://127.0.0.1:5185",
  ADMIN_KAKAO_IDS: prefix + "admin",
};
for (const [name, domain] of [
  ["a", "127.0.0.1"],
  ["b", "localhost"],
  ["admin", "127.0.0.1"],
])
  await writeFile(
    `output/.qa-${name}.local.json`,
    JSON.stringify([
      {
        name: "eoulleong_session",
        value: seal({ id: prefix + name, exp: Date.now() + 7200000 }, secret),
        domain,
        path: "/",
        httpOnly: true,
        secure: false,
        sameSite: "Lax",
      },
    ]),
    { mode: 0o600 },
  );
const server = await createServer({
  configFile: false,
  server: { host: true, port: 5185, strictPort: true },
  define: { "import.meta.env.VITE_COMMUNITY_MODE": JSON.stringify("live") },
  plugins: [
    {
      name: "isolated-community-qa",
      configureServer(s) {
        s.middlewares.use((req, res, next) => {
          if (!req.url?.startsWith("/api/")) return next();
          if (!["127.0.0.1:5185", "localhost:5185"].includes(req.headers.host)) {
            res.statusCode = 403;
            res.end();
            return;
          }
          const env = { ...base, APP_ORIGIN: "http://" + req.headers.host };
          const h =
            req.url.split("?")[0] === "/api/weather"
              ? weather
              : req.url.split("?")[0] === "/api/community"
                ? createCommunityHandler(env)
                : createHandler(env);
          void h(req, res).catch(() => {
            res.statusCode = 500;
            res.end();
          });
        });
      },
    },
  ],
});
await server.listen();
await writeFile("output/.qa-fixture.local.json", JSON.stringify({ prefix }), { mode: 0o600 });
console.log("Supabase browser test ready on 5185; isolated test identities only.");
async function close() {
  await server.close();
  const sql = await database(base.DATABASE_URL);
  await sql.begin(async (tx) => {
    const qa = "(SELECT id FROM eoulleong.users WHERE subject LIKE $1)",
      qaPosts = `(SELECT id FROM eoulleong.posts WHERE author_id IN${qa})`,
      qaGatherings = `(SELECT id FROM eoulleong.gatherings WHERE host_id IN${qa})`;
    // Community posts, coordination and shared orders reference users and gatherings, so remove them first.
    for (const statement of [
      `DELETE FROM eoulleong.post_availability WHERE user_id IN${qa} OR post_id IN${qaPosts}`,
      `DELETE FROM eoulleong.post_plans WHERE post_id IN${qaPosts} OR gathering_id IN${qaGatherings}`,
      `DELETE FROM eoulleong.post_likes WHERE user_id IN${qa} OR post_id IN${qaPosts}`,
      `DELETE FROM eoulleong.post_comments WHERE author_id IN${qa} OR post_id IN${qaPosts}`,
      `DELETE FROM eoulleong.posts WHERE author_id IN${qa}`,
      `DELETE FROM eoulleong.shared_order_reservations WHERE user_id IN${qa} OR gathering_id IN${qaGatherings}`,
      `DELETE FROM eoulleong.shared_orders WHERE gathering_id IN${qaGatherings}`,
    ])
      await tx.unsafe(statement, [prefix + "%"]);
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
  await sql.end({ timeout: 3 });
  for (const name of ["a", "b", "admin", "fixture"])
    await unlink(`output/.qa-${name}.local.json`).catch(() => {});
  process.exit();
}
process.on("SIGINT", () => void close());
process.on("SIGTERM", () => void close());
