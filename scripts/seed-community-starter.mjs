// Editorial examples, never fake registrations, attendance, reviews or engagement.
// Dry run: node scripts/seed-community-starter.mjs
// Apply: node --env-file=.env.local scripts/seed-community-starter.mjs --apply
// Archive only owned examples: add --remove (no account/other content deletion).
import { createHash } from "node:crypto";
import pg from "pg";
import { readFile } from "node:fs/promises";
import { database } from "../server/community-db.mjs";
import { validateOperation } from "../server/community-validation.mjs";

const subject = "system:policy-editorial";
const entries = JSON.parse(
  await readFile(new URL("../server/data/community-starter-v1.json", import.meta.url), "utf8"),
);
const uuidFor = (key) => {
  const bytes = createHash("sha256")
    .update("eoulleong:starter-v1:" + key)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const h = bytes.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const records = entries.map((entry) =>
  validateOperation("board.create", {
    clientId: uuidFor(entry.key),
    category: entry.category,
    title: "[예시] " + entry.title,
    body:
      entry.body + "\n\n운영팀이 준비한 대화 예시예요. 실제 모임 모집이나 방문 후기가 아닙니다.",
    persona: {
      name: entry.name,
      avatar: entry.avatar,
      accessory: "wave",
      nameMode: "nickname",
      mood: "",
    },
  }),
);
if (!process.argv.includes("--apply")) {
  console.log(
    JSON.stringify(
      {
        mode: "dry-run",
        virtualAuthors: records.length,
        newAccounts: 0,
        posts: records.map((r) => ({ author: r.persona.name, title: r.title })),
        fakeLikes: 0,
        fakeComments: 0,
        fakeAttendance: 0,
      },
      null,
      2,
    ),
  );
} else {
  const url = new URL(process.env.DATABASE_URL);
  const isolatedLocal =
    ["localhost", "127.0.0.1"].includes(url.hostname) &&
    url.pathname.startsWith("/eoulleong_orders_test_");
  let sql;
  if (isolatedLocal) {
    const client = new pg.Client({ connectionString: url.href, ssl: false });
    await client.connect();
    const unsafe = async (text, values = []) => (await client.query(text, values)).rows;
    sql = {
      unsafe,
      begin: async (work) => {
        await client.query("BEGIN");
        try {
          const result = await work({ unsafe });
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      },
      end: () => client.end(),
    };
  } else sql = await database(process.env.DATABASE_URL);
  try {
    await sql.begin(async (tx) => {
      const [owner] = await tx.unsafe("SELECT id,is_test FROM eoulleong.users WHERE subject=$1", [
        subject,
      ]);
      if (!owner || owner.is_test)
        throw Error("Existing public editorial account required; no accounts will be created");
      const [before] = await tx.unsafe("SELECT count(*)::int AS n FROM eoulleong.users");
      const result = [];
      for (const record of records) {
        const [existing] = await tx.unsafe(
          "SELECT id,deleted_at FROM eoulleong.posts WHERE author_id=$1 AND client_id=$2",
          [owner.id, record.clientId],
        );
        if (process.argv.includes("--remove")) {
          if (existing)
            await tx.unsafe(
              "UPDATE eoulleong.posts SET deleted_at=COALESCE(deleted_at,now()),updated_at=now() WHERE id=$1 AND author_id=$2",
              [existing.id, owner.id],
            );
          result.push({ title: record.title, archived: !!existing });
          continue;
        }
        if (existing) {
          result.push({ title: record.title, id: existing.id, created: false });
          continue;
        }
        const [row] = await tx.unsafe(
          "SELECT eoulleong.request($1,true,false,'board.create',$2::jsonb) AS post",
          [subject, JSON.stringify(record)],
        );
        result.push({ title: record.title, id: row.post.id, created: true });
      }
      const [after] = await tx.unsafe("SELECT count(*)::int AS n FROM eoulleong.users");
      if (before.n !== after.n) throw Error("Account count changed; rolling back");
      console.log(
        JSON.stringify(
          {
            mode: process.argv.includes("--remove") ? "archive" : "apply",
            newAccounts: 0,
            posts: result,
            fakeLikes: 0,
            fakeComments: 0,
            fakeAttendance: 0,
          },
          null,
          2,
        ),
      );
    });
  } finally {
    await sql.end();
  }
}
