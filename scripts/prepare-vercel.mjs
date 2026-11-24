import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";
await mkdir(".vercel/output", { recursive: true });
await rm(".vercel/output/static", { recursive: true, force: true });
await rm(".vercel/output/functions", { recursive: true, force: true });
await cp("dist", ".vercel/output/static", { recursive: true });
for (const name of [
  "kakao-config",
  "kakao-login",
  "kakao-callback",
  "session",
  "logout",
  "community",
  "weather",
  "share",
  "route",
  "cron/reminders",
  "cron/youth",
  "image",
]) {
  const dir = `.vercel/output/functions/api/${name}.func`;
  await mkdir(dir, { recursive: true });
  if (["community", "share", "cron/reminders", "cron/youth", "image"].includes(name))
    await cp("server/supabase-ca.crt", dir + "/supabase-ca.crt");
  await build({
    entryPoints: [
      name === "weather"
        ? "server/weather.mjs"
        : name === "community"
          ? "server/community.mjs"
          : name === "share"
            ? "server/share.mjs"
            : name === "route"
              ? "server/ride-route.mjs"
              : name === "cron/reminders"
                ? "server/push.mjs"
                : name === "cron/youth"
                  ? "server/youth-feed.mjs"
                  : name === "image"
                    ? "server/image.mjs"
                    : "server/kakao.mjs",
    ],
    outfile: dir + "/handler.mjs",
    bundle: true,
    platform: "node",
    target: "node22",
    format: "esm",
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
  });
  await writeFile(
    dir + "/.vc-config.json",
    JSON.stringify({
      runtime: "nodejs22.x",
      handler: "handler.mjs",
      launcherType: "Nodejs",
      shouldAddHelpers: true,
      regions: ["icn1"],
    }),
  );
}
await writeFile(
  ".vercel/output/config.json",
  JSON.stringify(
    {
      version: 3,
      crons: [
        { path: "/api/cron/reminders", schedule: "0 0 * * *" },
        // 08:30 KST, before the 09:00 reminders.
        { path: "/api/cron/youth", schedule: "30 23 * * *" },
      ],
      routes: [
        { src: "^/p/([0-9a-fA-F-]{36})/?$", dest: "/api/share?id=$1" },
        { handle: "filesystem" },
        { src: "/api/.*", status: 404 },
        { src: "/.*", dest: "/index.html" },
      ],
    },
    null,
    2,
  ),
);
console.log("Vercel app, Kakao login and Supabase community API prepared.");
