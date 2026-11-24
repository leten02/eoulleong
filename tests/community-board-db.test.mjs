import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
import { validateOperation } from "../server/community-validation.mjs";
const url = process.env.BOARD_TEST_DB;
test(
  "community feed and policies on an isolated PostgreSQL database",
  { skip: !url },
  async (t) => {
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
      const request = async (who, op, data = {}) =>
        (
          await pool.query("SELECT eoulleong.request($1,$2,true,$3,$4::jsonb) AS result", [
            who,
            who === "qa:board:admin",
            op,
            JSON.stringify(validateOperation(op, data)),
          ])
        ).rows[0].result;
      const postData = (category = "story", body = "옥천에서 나누는 이야기") => ({
        category,
        body,
        persona: { name: "포동", avatar: "grape" },
        clientId: crypto.randomUUID(),
      });
      const data = postData();
      let id, policyId;
      await t.test("public feed is available and creation retry does not duplicate", async () => {
        assert.equal((await request(null, "board.feed")).posts.length, 0);
        id = (await request("qa:board:alice", "board.create", data)).id;
        assert.equal((await request("qa:board:alice", "board.create", data)).id, id);
        const feed = await request(null, "board.feed");
        assert.equal(feed.posts.length, 1);
        assert.equal(feed.posts[0].canEdit, false);
        assert.equal(feed.posts[0].liked, false);
        assert.equal(JSON.stringify(feed).includes("qa:board"), false);
      });
      await t.test("own edits work and another member cannot edit or delete", async () => {
        await assert.rejects(
          () =>
            request("qa:board:bob", "board.update", { ...data, postId: id, body: "남의 글 변경" }),
          /수정할 수 없는/,
        );
        await assert.rejects(
          () => request("qa:board:bob", "board.delete", { postId: id }),
          /내 글/,
        );
        await request("qa:board:alice", "board.update", {
          ...data,
          postId: id,
          body: "수정한 이야기",
        });
        assert.equal(
          (await request(null, "board.thread", { postId: id })).post.body,
          "수정한 이야기",
        );
      });
      await t.test("policy writes are enforced by server role", async () => {
        const policy = {
          ...postData("policy"),
          title: "[테스트] 정책 안내",
          policy: {
            eligibility: "테스트 조건",
            sourceUrl: "https://www.oc.go.kr/",
            applyUrl: "",
            deadline: "2026-11-30",
            contact: "공식 공고 확인",
          },
        };
        await assert.rejects(() => request("qa:board:alice", "board.create", policy), /운영자/);
        policyId = (await request("qa:board:admin", "board.create", policy)).id;
        await assert.rejects(
          () => request("qa:board:alice", "board.update", { ...policy, postId: policyId }),
          /수정할 수 없는/,
        );
        const feed = await request(null, "board.feed", { category: "policy" });
        assert.equal(feed.posts.length, 1);
        assert.equal(feed.posts[0].policy.sourceUrl, "https://www.oc.go.kr/");
        // 전체 피드에도 정책이 일반 글처럼 섞여 나온다.
        const all = await request(null, "board.feed", { category: "all" });
        assert.ok(all.posts.some((post) => post.id === policyId));
        await request("qa:board:admin", "board.update", {
          ...policy,
          postId: policyId,
          title: "[테스트] 수정한 정책",
        });
      });
      await t.test("likes are idempotent and can be removed", async () => {
        let result = await request("qa:board:bob", "board.like", { postId: id, liked: true });
        assert.equal(result.likes, 1);
        assert.equal(result.liked, true);
        result = await request("qa:board:bob", "board.like", { postId: id, liked: true });
        assert.equal(result.likes, 1);
        result = await request("qa:board:bob", "board.like", { postId: id, liked: false });
        assert.equal(result.likes, 0);
      });
      await t.test(
        "reply create/retry/edit/delete enforces ownership and updates counts",
        async () => {
          const comment = {
            postId: id,
            body: "저도 좋아요",
            clientId: crypto.randomUUID(),
            persona: { name: "다른이웃", avatar: "sage" },
          };
          const reply = await request("qa:board:bob", "board.comment.create", comment);
          assert.equal(
            (await request("qa:board:bob", "board.comment.create", comment)).id,
            reply.id,
          );
          await assert.rejects(
            () =>
              request("qa:board:alice", "board.comment.update", {
                postId: id,
                commentId: reply.id,
                body: "수정",
              }),
            /내 답글/,
          );
          await request("qa:board:bob", "board.comment.update", {
            postId: id,
            commentId: reply.id,
            body: "시간도 맞춰봐요",
          });
          let thread = await request(null, "board.thread", { postId: id });
          assert.equal(thread.comments[0].body, "시간도 맞춰봐요");
          assert.equal(thread.post.commentCount, 1);
          await request("qa:board:bob", "board.comment.delete", {
            postId: id,
            commentId: reply.id,
          });
          thread = await request(null, "board.thread", { postId: id });
          assert.equal(thread.comments.length, 0);
          assert.equal(thread.post.commentCount, 0);
        },
      );
      await t.test("reply pagination shows newest first without duplicate pages", async () => {
        for (let i = 0; i < 32; i++)
          await request("qa:board:reply" + (i % 2), "board.comment.create", {
            postId: id,
            body: "답글 " + i,
            clientId: crypto.randomUUID(),
            persona: { name: "이웃", avatar: "grape" },
          });
        const first = await request(null, "board.thread", { postId: id });
        assert.equal(first.comments.length, 30);
        assert.equal(first.comments[0].body, "답글 31");
        const next = await request(null, "board.thread", { postId: id, cursor: first.nextCursor });
        assert.equal(next.comments.length, 2);
        assert.equal(new Set([...first.comments, ...next.comments].map((c) => c.id)).size, 32);
      });
      await t.test("feed cursor, category and literal search work together", async () => {
        for (let i = 0; i < 24; i++)
          await request(
            "qa:board:writer" + Math.floor(i / 6),
            "board.create",
            postData("wish", "같이 주문 테스트 " + i),
          );
        const first = await request(null, "board.feed");
        assert.equal(first.posts.length, 20);
        assert.ok(first.nextCursor);
        const next = await request(null, "board.feed", { cursor: first.nextCursor });
        assert.equal(new Set([...first.posts, ...next.posts].map((p) => p.id)).size, 26); // 24 + 이야기 1 + 정책 1
        assert.equal(
          (await request(null, "board.feed", { category: "wish", query: "테스트 23" })).posts
            .length,
          1,
        );
      });
      await t.test("a saved Podongi look shows on that person's posts and replies", async () => {
        const look = {
          face: "bright",
          hat: "beanie",
          glasses: "",
          top: "stripe",
          neck: "",
          shoes: "sneakers",
        };
        await assert.rejects(() => request(null, "profile.look", { avatar: "sage", look }), /AUTH/);
        const saved = await request("qa:board:alice", "profile.look", {
          avatar: "sage",
          accessory: "book",
          look,
        });
        // The account color travels with the look, so every place draws the same Podongi.
        const worn = { ...look, tone: "sage" };
        assert.deepEqual(saved.look, worn);
        assert.equal(saved.lastPersona.avatar, "sage");
        assert.equal(saved.lastPersona.accessory, "book");
        const boot = await request("qa:board:alice", "bootstrap");
        assert.deepEqual(boot.me.look, worn);
        // Posting saves that post's character as the account default, as the composer does.
        const fresh = (
          await request("qa:board:alice", "board.create", {
            ...postData(),
            persona: { name: "포동", avatar: "sage", accessory: "book" },
          })
        ).id;
        const mine = (await request(null, "board.feed")).posts.find((p) => p.id === fresh);
        assert.deepEqual(mine.author.look, worn);
        const thread = await request(null, "board.thread", { postId: fresh });
        assert.deepEqual(thread.post.author.look, worn);
        // Policies are the operator team's posts; they keep the plain staff character.
        const policy = (await request(null, "board.feed", { category: "policy" })).posts[0];
        assert.equal(policy.author.look, undefined);
      });
      await t.test(
        "a balance-game poll counts one vote per person and shows everywhere",
        async () => {
          const created = await request("qa:board:admin", "board.create", {
            ...postData("story", "토요일 보드게임, 뭐부터 할까요?"),
            poll: { options: ["할리갈리", "루미큐브"] },
          });
          assert.deepEqual(
            created.poll.options.map((o) => o.label),
            ["할리갈리", "루미큐브"],
          );
          await assert.rejects(
            () => request(null, "board.vote", { postId: created.id, choice: 0 }),
            /AUTH/,
          );
          await assert.rejects(
            () => request("qa:board:alice", "board.vote", { postId: created.id, choice: 2 }),
            /고를 수 있는/,
          );
          await request("qa:board:alice", "board.vote", { postId: created.id, choice: 0 });
          await request("qa:board:bob", "board.vote", { postId: created.id, choice: 1 });
          // Changing your mind moves the vote rather than adding one.
          const changed = await request("qa:board:alice", "board.vote", {
            postId: created.id,
            choice: 1,
          });
          assert.deepEqual(
            changed.options.map((o) => o.count),
            [0, 2],
          );
          assert.equal(changed.total, 2);
          assert.equal(changed.mine, 1);
          const guest = (await request(null, "board.feed")).posts.find((p) => p.id === created.id);
          assert.equal(guest.poll.total, 2);
          assert.equal(guest.poll.mine, null);
          const thread = await request("qa:board:bob", "board.thread", { postId: created.id });
          assert.equal(thread.post.poll.mine, 1);
          const plain = (await request(null, "board.feed")).posts.find((p) => !p.poll);
          assert.equal(plain.poll, undefined);
          assert.throws(
            () =>
              validateOperation("board.create", {
                ...postData(),
                poll: { options: ["같은 답", "같은 답"] },
              }),
            /겹쳐요/,
          );
          await assert.rejects(
            () =>
              request("qa:board:admin", "board.create", {
                ...postData(),
                poll: { options: ["가", "나"], gatheringId: crypto.randomUUID() },
              }),
            /연결할 모임/,
          );
        },
      );
      await t.test("only operators see the member dashboard, with nicknames only", async () => {
        await assert.rejects(() => request(null, "admin.stats"), /AUTH/);
        await assert.rejects(() => request("qa:board:bob", "admin.stats"), /운영자만/);
        const stats = await request("qa:board:admin", "admin.stats");
        assert.ok(stats.members.total >= 3);
        assert.equal(stats.members.today, stats.members.total);
        assert.ok(stats.week.posts >= 26);
        assert.ok(stats.week.comments >= 32);
        assert.equal(stats.recent.length, Math.min(stats.members.total, 30));
        const alice = stats.recent.find((m) => m.name === "포동");
        assert.deepEqual(Object.keys(alice).sort(), [
          "avatar",
          "id",
          "joinedAt",
          "lastSeen",
          "name",
          "verified",
        ]);
        assert.equal(JSON.stringify(stats).includes("qa:board"), false);
        // Editorial accounts that post policies are not members.
        await pool.query("SELECT eoulleong.request('system:feed',true,true,'bootstrap','{}')");
        const again = await request("qa:board:admin", "admin.stats");
        assert.equal(again.members.total, stats.members.total);
        assert.equal(again.recent.length, stats.recent.length);
        // Live data and test data never mix.
        const live = (
          await pool.query(
            "SELECT eoulleong.request('qa:board:admin',true,false,'admin.stats','{}') AS result",
          )
        ).rows[0].result;
        assert.equal(live.members.total, 0);
      });
      await t.test("test scope is private and deleting a post hides its thread", async () => {
        const publicFeed = (
          await pool.query("SELECT eoulleong.request(NULL,false,false,'board.feed','{}') AS result")
        ).rows[0].result;
        assert.equal(publicFeed.posts.length, 0);
        await request("qa:board:admin", "board.delete", { postId: id });
        await assert.rejects(() => request(null, "board.thread", { postId: id }), /삭제/);
        await assert.rejects(
          () =>
            request("qa:board:bob", "board.comment.create", {
              postId: id,
              body: "삭제된 글",
              clientId: crypto.randomUUID(),
              persona: { name: "이웃", avatar: "sage" },
            }),
          /삭제/,
        );
      });
    } finally {
      await pool.end();
    }
  },
);
