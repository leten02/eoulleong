// Remove only this local browser fixture's isolated rows; never real members.
import { readFile, unlink } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { database } from "../server/community-db.mjs";
const { prefix } = JSON.parse(await readFile("output/.qa-fixture.local.json", "utf8"));
if (!/^qa:browser:[a-f0-9]{10}:$/.test(prefix)) throw Error("Invalid test scope");
for (const id of spawnSync("lsof", ["-tiTCP:5185", "-sTCP:LISTEN"], { encoding: "utf8" })
  .stdout.trim()
  .split(/\s+/)
  .filter(Boolean)) {
  const command = spawnSync("ps", ["-p", id, "-o", "args="], { encoding: "utf8" }).stdout;
  if (!command.includes("community-browser-fixture.mjs"))
    throw Error("Port belongs to another process");
  process.kill(Number(id), "SIGKILL");
}
const sql = await database(process.env.DATABASE_URL);
await sql.begin(async (tx) => {
  const p = [prefix + "%"];
  const member = "SELECT id FROM eoulleong.users WHERE subject LIKE $1 AND is_test";
  const post = "SELECT id FROM eoulleong.posts WHERE is_test AND author_id IN(" + member + ")";
  await tx.unsafe(`DELETE FROM eoulleong.greeting_messages WHERE post_id IN(${post})`, p);
  await tx.unsafe(`DELETE FROM eoulleong.post_availability WHERE post_id IN(${post})`, p);
  await tx.unsafe(`DELETE FROM eoulleong.post_plans WHERE post_id IN(${post})`, p);
  await tx.unsafe(`DELETE FROM eoulleong.post_comments WHERE post_id IN(${post})`, p);
  await tx.unsafe(`DELETE FROM eoulleong.post_likes WHERE post_id IN(${post})`, p);
  await tx.unsafe(`DELETE FROM eoulleong.posts WHERE id IN(${post})`, p);
  await tx.unsafe(
    "DELETE FROM eoulleong.audit WHERE actor_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1 AND is_test)",
    p,
  );
  for (const table of ["return_proposals", "messages"])
    await tx.unsafe(
      `DELETE FROM eoulleong.${table} WHERE gathering_id IN(SELECT id FROM eoulleong.gatherings WHERE is_test AND host_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1 AND is_test))`,
      p,
    );
  await tx.unsafe(
    "DELETE FROM eoulleong.return_plans WHERE participation_id IN(SELECT id FROM eoulleong.participations WHERE user_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1 AND is_test))",
    p,
  );
  await tx.unsafe(
    "DELETE FROM eoulleong.participations WHERE user_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1 AND is_test)",
    p,
  );
  await tx.unsafe(
    "DELETE FROM eoulleong.gatherings WHERE host_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1 AND is_test)",
    p,
  );
  await tx.unsafe(
    "DELETE FROM eoulleong.rate_limits WHERE user_id IN(SELECT id FROM eoulleong.users WHERE subject LIKE $1 AND is_test)",
    p,
  );
  await tx.unsafe("DELETE FROM eoulleong.users WHERE subject LIKE $1 AND is_test", p);
});
await sql.end();
for (const name of ["a", "b", "admin", "fixture", "event"])
  await unlink(`output/.qa-${name}.local.json`).catch(() => {});
console.log("Browser test server and isolated records cleaned");
