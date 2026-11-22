import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { database } from "../server/community-db.mjs";
const sql = await database(process.env.DATABASE_URL);
await sql.begin(async (tx) => {
  await tx.unsafe("SELECT pg_advisory_xact_lock(735204611)");
  await tx.unsafe(
    "CREATE TABLE IF NOT EXISTS public.eoulleong_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())",
  );
});
for (const name of (await readdir("server/migrations")).filter((n) => n.endsWith(".sql")).sort()) {
  const source = await readFile("server/migrations/" + name, "utf8"),
    checksum = createHash("sha256").update(source).digest("hex");
  const applied = await sql.unsafe(
    "SELECT checksum FROM public.eoulleong_migrations WHERE name=$1",
    [name],
  );
  if (applied.length) {
    if (applied[0].checksum !== checksum) throw Error("Applied migration changed: " + name);
    console.log("Already applied " + name);
    continue;
  }
  const statements = source
    .split("-- migrate-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);
  // A non-interactive transaction keeps a failed migration from partially changing the schema.
  // A transaction lock serializes concurrent builds (works through the transaction pooler); the loser re-checks and skips.
  // lock_timeout makes a schema change stuck behind live traffic fail fast instead of at the statement timeout.
  const done = await sql.begin(async (tx) => {
    await tx.unsafe("SELECT pg_advisory_xact_lock(735204611)");
    await tx.unsafe("SET LOCAL lock_timeout='5s'");
    if ((await tx.unsafe("SELECT 1 FROM public.eoulleong_migrations WHERE name=$1", [name])).length)
      return false;
    for (const statement of statements) await tx.unsafe(statement);
    await tx.unsafe("INSERT INTO public.eoulleong_migrations(name,checksum) VALUES($1,$2)", [
      name,
      checksum,
    ]);
    return true;
  });
  console.log((done ? "Applied " : "Already applied ") + name);
}

await sql.end({ timeout: 5 });
