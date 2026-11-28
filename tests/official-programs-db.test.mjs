import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
import { upsertOfficialPrograms } from "../server/official-programs.mjs";
const url = process.env.PROGRAM_TEST_DB;
test(
  "official programs stay separate from internal RSVPs, respect scope and import idempotently",
  { skip: !url },
  async () => {
    const parsed = new URL(url);
    assert.ok(
      ["127.0.0.1", "localhost"].includes(parsed.hostname) &&
        parsed.pathname.startsWith("/eoulleong_orders_test_"),
    );
    const pool = new pg.Pool({ connectionString: url, max: 2 });
    try {
      await pool.query(
        "CREATE TABLE public.eoulleong_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())",
      );
      for (const file of (await readdir("server/migrations"))
        .filter((n) => n.endsWith(".sql"))
        .sort())
        for (const statement of (await readFile("server/migrations/" + file, "utf8"))
          .split("-- migrate-breakpoint")
          .map((s) => s.trim())
          .filter(Boolean))
          await pool.query(statement);
      const sql = {
        begin: async (work) => {
          const c = await pool.connect();
          try {
            await c.query("BEGIN");
            const value = await work({
              unsafe: async (q, args = []) => (await c.query(q, args)).rows,
            });
            await c.query("COMMIT");
            return value;
          } catch (e) {
            await c.query("ROLLBACK");
            throw e;
          } finally {
            c.release();
          }
        },
      };
      const source = JSON.parse(await readFile("server/data/ok-youth-20261128.json", "utf8"))
        .programs[0];
      const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
      const program = {
        ...source,
        slug: "test-official",
        registrationStart: day(-1),
        registrationEnd: day(2),
        startsAt: day(5) + "T19:00:00+09:00",
        endsAt: day(5) + "T21:00:00+09:00",
      };
      const first = await upsertOfficialPrograms(sql, [program], true);
      const again = await upsertOfficialPrograms(sql, [program], true);
      assert.equal(first[0].id, again[0].id);
      const req = async (subject, scope, op, data = {}) =>
        (
          await pool.query("SELECT eoulleong.request($1,false,$2,$3,$4::jsonb) AS data", [
            subject,
            scope,
            op,
            JSON.stringify(data),
          ])
        ).rows[0].data;
      const boot = await req("qa:official", true, "bootstrap");
      assert.equal(boot.externalEvents.length, 1);
      assert.equal(boot.externalEvents[0].source, "external");
      assert.equal(Object.hasOwn(boot.externalEvents[0], "count"), false);
      assert.equal(boot.externalEvents[0].capacity, 4);
      assert.ok(!boot.events.some((e) => e.id === first[0].id));
      assert.ok(!boot.mine.some((e) => e.id === first[0].id));
      assert.equal((await req(null, false, "bootstrap")).externalEvents.length, 0);
      await assert.rejects(
        req("qa:official", true, "event.join", {
          gatheringId: first[0].id,
          persona: { name: "청년", avatar: "grape" },
          plan: { mode: "self" },
        }),
      );
      assert.equal(
        (
          await pool.query(
            "SELECT count(*)::int AS n FROM eoulleong.participations WHERE gathering_id=$1",
            [first[0].id],
          )
        ).rows[0].n,
        0,
      );
      // 같이 가요: companions find each other; 포동이 opens one thread; this is not an application.
      const go = (who, name, note = "") =>
        req(who, true, "program.go", {
          programId: first[0].id,
          persona: { name, avatar: "grape", accessory: "wave" },
          note,
        });
      await assert.rejects(req(null, true, "program.go", { programId: first[0].id }), /AUTH/);
      const mine = await go("qa:official", "새봄", "혼자 가기 어색해요");
      assert.equal(mine.count, 1);
      assert.equal(mine.me.name, "새봄");
      assert.ok(mine.threadId);
      const other = await go("qa:official:2", "마루");
      assert.equal(other.count, 2);
      assert.equal(other.threadId, mine.threadId, "one thread per program");
      assert.equal(
        (await go("qa:official:2", "마루", "같이 들어가요")).count,
        2,
        "retry is an edit",
      );
      const seen = (await req("qa:official", true, "bootstrap")).externalEvents[0].companions;
      assert.deepEqual(
        seen.people.map((p) => p.name),
        ["새봄", "마루"],
      );
      assert.equal(JSON.stringify(seen).includes("qa:official"), false, "no subjects leak");
      assert.equal((await req(null, true, "bootstrap")).externalEvents[0].companions.me, null);
      const thread = await req("qa:official", true, "board.thread", { postId: mine.threadId });
      assert.equal(thread.post.author.name, "포동이");
      assert.equal(thread.post.program.companions, 2);
      assert.match(thread.post.body, /신청은 공식 폼에서 각자/);
      const bell = await req("qa:official", true, "notify.list");
      assert.ok(JSON.stringify(bell).includes("마루 님도 같이 가요"));
      assert.equal(
        (await req("qa:official:2", true, "program.leave", { programId: first[0].id })).count,
        1,
      );
      // Registration closing does not end companion search; the event ending does.
      await pool.query(
        "UPDATE eoulleong.official_programs SET registration_end=current_date-1 WHERE id=$1",
        [first[0].id],
      );
      assert.equal((await go("qa:official:3", "하늘")).count, 2);
      await pool.query("UPDATE eoulleong.official_programs SET status='cancelled' WHERE id=$1", [
        first[0].id,
      ]);
      assert.equal((await req("qa:official", true, "bootstrap")).externalEvents.length, 0);
      for (const role of ["anon", "authenticated"])
        assert.equal(
          (
            await pool.query(
              "SELECT has_table_privilege($1,'eoulleong.official_programs','SELECT') AS allowed",
              [role],
            )
          ).rows[0].allowed,
          false,
        );
    } finally {
      await pool.end();
    }
  },
);
