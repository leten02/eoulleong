// Review the confirmed source list by default; --apply explicitly writes the authorized records.
import { readFile } from "node:fs/promises";
import { database } from "../server/community-db.mjs";
import { officialProgram, upsertOfficialPrograms } from "../server/official-programs.mjs";
// node scripts/import-official-programs.mjs [server/data/<file>.json] [--apply]
const file = process.argv.slice(2).find((a) => a.endsWith(".json"));
const source = JSON.parse(
  await readFile(
    file
      ? new URL(file, `file://${process.cwd()}/`)
      : new URL("../server/data/ok-youth-20261128.json", import.meta.url),
    "utf8",
  ),
);
const programs = source.programs.map(officialProgram);
if (new Set(programs.map((p) => p.slug)).size !== programs.length)
  throw Error("Duplicate source slug");
if (!process.argv.includes("--apply")) {
  console.log(
    JSON.stringify(
      {
        mode: "read-only review",
        checkedDate: source.checkedDate,
        programs: programs.map((p) => ({
          title: p.title,
          startsAt: p.startsAt,
          deadline: p.registrationEnd,
          source: p.sourceUrl,
          apply: p.applyUrl,
        })),
      },
      null,
      2,
    ),
  );
} else {
  const sql = await database(process.env.DATABASE_URL);
  try {
    const saved = await upsertOfficialPrograms(sql, programs);
    console.log(JSON.stringify({ imported: saved.length, programs: saved }, null, 2));
  } finally {
    await sql.end();
  }
}
