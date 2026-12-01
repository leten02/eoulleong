import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
import { validateOperation } from "../server/community-validation.mjs";
const url = process.env.ADMIN_TEST_DB;
test(
  "admin tools: granting admin, official pinned notices, moderation audit",
  { skip: !url },
  async () => {
    const parsed = new URL(url);
    assert.ok(
      ["127.0.0.1", "localhost"].includes(parsed.hostname) &&
        parsed.pathname.startsWith("/eoulleong_orders_test_"),
    );
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    try {
      for (const role of ["anon", "authenticated"])
        await pool.query(
          `DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='${role}') THEN CREATE ROLE ${role} NOLOGIN; END IF; END $$`,
        );
      await pool.query(
        "CREATE TABLE public.eoulleong_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz DEFAULT now())",
      );
      for (const file of (await readdir("server/migrations"))
        .filter((n) => n.endsWith(".sql"))
        .sort())
        for (const statement of (await readFile("server/migrations/" + file, "utf8"))
          .split("-- migrate-breakpoint")
          .map((s) => s.trim())
          .filter(Boolean))
          await pool.query(statement);
      // Only "qa:admin:root" is an environment admin; everyone else starts as a member.
      const request = async (who, op, data = {}) =>
        (
          await pool.query("SELECT eoulleong.request($1,$2,true,$3,$4::jsonb) AS result", [
            who,
            who === "qa:admin:root",
            op,
            JSON.stringify(validateOperation(op, data)),
          ])
        ).rows[0].result;
      const post = (who, body, extra = {}) =>
        request(who, "board.create", {
          category: "story",
          body,
          persona: { name: "이웃", avatar: "grape" },
          clientId: crypto.randomUUID(),
          ...extra,
        });
      for (const who of ["qa:admin:root", "qa:admin:sebom", "qa:admin:bori"]) {
        await request(who, "bootstrap");
        if (who !== "qa:admin:root")
          await request(who, "profile.name", { name: who.endsWith("sebom") ? "새봄" : "보리" });
      }

      // A member cannot use admin tools.
      await assert.rejects(() => request("qa:admin:sebom", "admin.members"), /운영자/);

      // Find 새봄 by name and grant admin; the grant survives the next request.
      const found = await request("qa:admin:root", "admin.members", { query: "새봄" });
      assert.equal(found.results.length, 1);
      const sebom = found.results[0].id;
      await request("qa:admin:root", "admin.role", { userId: sebom, admin: true });
      assert.equal((await request("qa:admin:sebom", "bootstrap")).me.role, "admin");
      assert.equal((await request("qa:admin:sebom", "bootstrap")).me.role, "admin");
      const admins = (await request("qa:admin:sebom", "admin.members")).admins;
      assert.ok(admins.some((a) => a.id === sebom && a.granted));

      // The environment admin cannot be revoked here, and nobody changes their own role.
      const root = admins.find((a) => !a.granted).id;
      await assert.rejects(
        () => request("qa:admin:sebom", "admin.role", { userId: root, admin: false }),
        /기본 운영자/,
      );
      await assert.rejects(
        () => request("qa:admin:sebom", "admin.role", { userId: sebom, admin: false }),
        /내 권한/,
      );

      // A granted admin posts an official notice and pins it; it shows as 운영팀 above the feed.
      const notice = await post("qa:admin:sebom", "이번 주 모임 장소가 바뀌었어요.", {
        official: true,
      });
      await request("qa:admin:sebom", "admin.post.pin", { postId: notice.id, pinned: true });
      const feed = await request("qa:admin:bori", "board.feed", { category: "all" });
      assert.equal(feed.pinned.length, 1);
      assert.equal(feed.pinned[0].author.name, "운영팀");
      assert.equal(feed.pinned[0].official, true);
      assert.ok(feed.posts.find((p) => p.id === notice.id).pinned);
      // A member asking for an official post gets a normal post.
      const plain = await post("qa:admin:bori", "그냥 글", { official: true });
      assert.equal(
        (await request("qa:admin:bori", "board.thread", { postId: plain.id })).post.official,
        false,
      );

      // Moderation: an admin removes a member's post and comment, and the audit log records it.
      await request("qa:admin:bori", "board.comment.create", {
        postId: notice.id,
        body: "확인했어요",
        persona: { name: "보리", avatar: "sage" },
        clientId: crypto.randomUUID(),
      });
      const recent = await request("qa:admin:sebom", "admin.recent");
      assert.ok(recent.posts.some((p) => p.id === plain.id));
      const comment = recent.comments.find((c) => c.postId === notice.id);
      await request("qa:admin:sebom", "board.delete", { postId: plain.id });
      await request("qa:admin:sebom", "board.comment.delete", {
        postId: notice.id,
        commentId: comment.id,
      });
      const audit = (
        await pool.query(
          "SELECT action FROM eoulleong.audit WHERE action LIKE 'board.%delete' OR action LIKE 'admin.%' ORDER BY id",
        )
      ).rows.map((r) => r.action);
      assert.deepEqual(
        [...new Set(audit)].sort(),
        ["admin.post.pin", "admin.role", "board.comment.delete", "board.delete"].sort(),
      );

      // Funnel totals: three accounts, two gave a name, nobody has joined a meeting yet.
      const { funnel } = await request("qa:admin:root", "admin.stats");
      assert.deepEqual(
        [
          funnel.signedUp,
          funnel.named,
          funnel.joined,
          funnel.repeat,
          funnel.programGo,
          funnel.rides,
        ],
        [3, 2, 0, 0, 0, 0],
      );

      // Trends: 14 daily points for a 7-day view (this period + the previous one), today counts everyone who visited.
      const trends = await request("qa:admin:root", "admin.trends", { days: 7 });
      assert.equal(trends.days.length, 14);
      const today = trends.days.at(-1);
      assert.equal(today.signups, 3);
      assert.equal(today.visitors, 3);
      assert.equal(today.posts, 1, "the deleted post is not counted");
      // The card counts different people over the period, not visits summed per day.
      assert.deepEqual(trends.uniqueVisitors, { now: 3, before: 0 });
      await assert.rejects(() => request("qa:admin:bori", "admin.trends", { days: 7 }), /운영자/);
      assert.ok((await request("qa:admin:root", "admin.members")).admins.every((a) => a.createdAt));

      // Feedback: anyone can send (no login), operators read it with the sender's name.
      await request(null, "feedback.send", {
        kind: "idea",
        body: "퇴근 후 모임이 더 많았으면",
        contact: "a@b.c",
      });
      await request("qa:admin:bori", "feedback.send", {
        kind: "good",
        body: "함께 귀가 좋아요",
        page: "내 어울렁",
      });
      await assert.rejects(() => request("qa:admin:bori", "admin.feedback"), /운영자/);
      const fb = (await request("qa:admin:root", "admin.feedback")).items;
      assert.equal(fb.length, 2);
      assert.equal(fb[0].author, "보리");
      assert.equal(fb[1].signedIn, false);
      assert.equal(fb[1].contact, "a@b.c");

      // Revoking 새봄 takes effect on the next request.
      await request("qa:admin:root", "admin.role", { userId: sebom, admin: false });
      assert.equal((await request("qa:admin:sebom", "bootstrap")).me.role, "member");
      await assert.rejects(() => request("qa:admin:sebom", "admin.recent"), /운영자/);
    } finally {
      await pool.end();
    }
  },
);
