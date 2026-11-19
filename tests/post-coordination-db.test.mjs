import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
import { validateOperation } from "../server/community-validation.mjs";
import { coordinate } from "../server/coordination-ai.mjs";
const url = process.env.COORDINATION_TEST_DB;
test(
  "post coordination consent, quorum, stale AI result and atomic confirmation",
  { skip: !url },
  async (t) => {
    const parsed = new URL(url);
    assert.ok(
      ["127.0.0.1", "localhost"].includes(parsed.hostname) &&
        parsed.pathname.startsWith("/eoulleong_orders_test_"),
    );
    const db = new pg.Pool({ connectionString: url, max: 5 });
    try {
      await db.query(
        "CREATE TABLE public.eoulleong_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz DEFAULT now())",
      );
      for (const file of (await readdir("server/migrations"))
        .filter((n) => n.endsWith(".sql"))
        .sort())
        for (const sql of (await readFile("server/migrations/" + file, "utf8"))
          .split("-- migrate-breakpoint")
          .map((s) => s.trim())
          .filter(Boolean))
          await db.query(sql);
      const request = async (who, op, data = {}, internal = false) =>
        (
          await db.query(
            "SELECT eoulleong.request($1,false,true,$2,$3::jsonb) AS data",
            [
              who,
              op,
              JSON.stringify(internal ? data : validateOperation(op, data)),
            ],
          )
        ).rows[0].data;
      const persona = { name: "모집자", avatar: "grape" },
        day = (days) =>
          new Date(Date.now() + days * 86400000).toISOString().slice(0, 10) +
          "T09:00:00.000Z";
      const slots = [day(1), day(2)],
        makePost = async () =>
          (
            await request("qa:coord:host", "board.create", {
              category: "story",
              body: "같이 산책해요",
              clientId: crypto.randomUUID(),
              persona,
            })
          ).id;
      const postId = await makePost(),
        start = {
          postId,
          title: "같이 걷는 저녁",
          activity: "동네 한 바퀴",
          minimum: 2,
          capacity: 6,
          duration: 60,
          slots,
          consent: true,
        };
      await t.test(
        "only author starts; owner explicitly supplies availability; no identity exposed",
        async () => {
          await assert.rejects(
            () => request("qa:coord:other", "plan.start", start),
            /올린 사람/,
          );
          let { plan } = await request("qa:coord:host", "plan.start", start);
          assert.equal(plan.responses, 1);
          assert.equal(plan.mine.length, 2);
          const again = await request("qa:coord:host", "plan.start", start);
          assert.equal(again.plan.revision, 1);
          const publicData = await request(null, "plan.get", { postId });
          assert.equal(publicData.plan.mine.length, 0);
          assert.equal(JSON.stringify(publicData).includes("qa:coord"), false);
        },
      );
      await t.test(
        "votes are idempotent; only valid slots can be supplied; another person cannot coordinate",
        async () => {
          await assert.rejects(
            () =>
              request("qa:coord:other", "plan.vote", {
                postId,
                slots: [day(3)],
                consent: true,
              }),
            /후보 시간/,
          );
          const first = await request("qa:coord:other", "plan.vote", {
            postId,
            slots: [slots[0]],
            consent: true,
          });
          const again = await request("qa:coord:other", "plan.vote", {
            postId,
            slots: [slots[0]],
            consent: true,
          });
          assert.equal(first.plan.revision, again.plan.revision);
          await assert.rejects(
            () => request("qa:coord:other", "plan.prepare", { postId }, true),
            /글을 올린/,
          );
        },
      );
      await t.test(
        "new availability invalidates an in-flight model result and previous recommendation",
        async () => {
          const { plan } = await request(
            "qa:coord:host",
            "plan.prepare",
            { postId },
            true,
          );
          const recommendation = await coordinate(plan, {});
          await request("qa:coord:other", "plan.vote", {
            postId,
            slots: [],
            consent: false,
          });
          await assert.rejects(
            () =>
              request(
                "qa:coord:host",
                "plan.save",
                { postId, revision: plan.revision, recommendation },
                true,
              ),
            /의향이 바뀌/,
          );
        },
      );
      let candidate;
      await t.test(
        "no quorum and unchecked physical conditions prevent publication",
        async () => {
          let { plan } = await request(
            "qa:coord:host",
            "plan.prepare",
            { postId },
            true,
          );
          let recommendation = await coordinate(plan, {});
          assert.equal(recommendation.mode, "waiting");
          await request(
            "qa:coord:host",
            "plan.save",
            { postId, revision: plan.revision, recommendation },
            true,
          );
          const confirm = {
            postId,
            revision: plan.revision,
            startsAt: slots[0],
            meetingPoint: "확인한 공개 장소",
            meetingLocation: null,
            cost: "각자 부담",
            placeChecked: true,
            costChecked: true,
            persona,
          };
          await assert.rejects(
            () => request("qa:coord:host", "plan.confirm", confirm),
            /최소 인원/,
          );
          await request("qa:coord:other", "plan.vote", {
            postId,
            slots: [slots[0]],
            consent: true,
          });
          ({ plan } = await request(
            "qa:coord:host",
            "plan.prepare",
            { postId },
            true,
          ));
          recommendation = await coordinate(plan, {});
          await request(
            "qa:coord:host",
            "plan.save",
            { postId, revision: plan.revision, recommendation },
            true,
          );
          candidate = { ...confirm, revision: plan.revision };
          await assert.rejects(
            () =>
              request("qa:coord:host", "plan.confirm", {
                ...candidate,
                placeChecked: false,
              }),
            /실제 장소/,
          );
          await assert.rejects(
            () => request("qa:coord:other", "plan.confirm", candidate),
            /글을 올린/,
          );
        },
      );
      await t.test(
        "concurrent confirmation makes one gathering; intentions are never automatic attendance",
        async () => {
          const [a, b] = await Promise.all([
            request("qa:coord:host", "plan.confirm", candidate),
            request("qa:coord:host", "plan.confirm", candidate),
          ]);
          assert.equal(a.plan.meeting.id, b.plan.meeting.id);
          assert.equal(a.plan.meeting.count, 1);
          assert.equal(a.plan.joined, true);
          const before = await request("qa:coord:other", "plan.get", {
            postId,
          });
          assert.equal(before.plan.joined, false);
          await request("qa:coord:other", "event.join", {
            gatheringId: a.plan.meeting.id,
            persona: { name: "참여자", avatar: "sage" },
            plan: { mode: "self" },
          });
          assert.equal(
            (await request("qa:coord:other", "plan.get", { postId })).plan
              .joined,
            true,
          );
          const room = await request("qa:coord:other", "snapshot", {
            gatheringId: a.plan.meeting.id,
          });
          assert.equal(room.members.length, 2);
          await request('qa:coord:other','plan.update',{gatheringId:a.plan.meeting.id,plan:{mode:'self'}});
          await request("qa:coord:other", "message.send", {
            gatheringId: a.plan.meeting.id,
            body: "약속 확정 후 참여했어요",
            clientId: crypto.randomUUID(),
          });
          assert.equal(
            (
              await request("qa:coord:host", "snapshot", {
                gatheringId: a.plan.meeting.id,
              })
            ).messages.length,
            1,
          );
          await assert.rejects(
            () =>
              request("qa:coord:other", "plan.vote", {
                postId,
                slots: [],
                consent: false,
              }),
            /조율이 끝/,
          );
        },
      );
      await t.test(
        "host can add a time without changing others' choices; retries do not duplicate it",
        async () => {
          const id = await makePost();
          await request("qa:coord:host", "plan.start", {
            ...start,
            postId: id,
          });
          await request("qa:coord:other", "plan.vote", {
            postId: id,
            slots: [slots[0]],
            consent: true,
          });
          await assert.rejects(
            () =>
              request("qa:coord:other", "plan.extend", {
                postId: id,
                startsAt: day(3),
                consent: true,
              }),
            /글을 올린/,
          );
          const a = await request("qa:coord:host", "plan.extend", {
            postId: id,
            startsAt: day(3),
            consent: true,
          });
          const b = await request("qa:coord:host", "plan.extend", {
            postId: id,
            startsAt: day(3),
            consent: true,
          });
          assert.equal(a.plan.slots.length, 3);
          assert.equal(a.plan.revision, b.plan.revision);
          assert.equal(
            (await request("qa:coord:other", "plan.get", { postId: id })).plan
              .mine.length,
            1,
          );
        },
      );
      await t.test(
        "test scope and deleted/cancelled posts remain protected",
        async () => {
          await assert.rejects(
            () =>
              db.query(
                "SELECT eoulleong.request(NULL,false,false,'plan.get',$1::jsonb)",
                [JSON.stringify({ postId })],
              ),
            /볼 수 없는/,
          );
          const id = await makePost();
          await request("qa:coord:host", "plan.start", {
            ...start,
            postId: id,
          });
          await request("qa:coord:host", "plan.cancel", { postId: id });
          await assert.rejects(
            () =>
              request("qa:coord:other", "plan.vote", {
                postId: id,
                slots: [slots[0]],
                consent: true,
              }),
            /조율이 끝/,
          );
          await request("qa:coord:host", "board.delete", { postId: id });
          await assert.rejects(
            () => request(null, "plan.get", { postId: id }),
            /삭제/,
          );
          const rights = (
            await db.query(
              "SELECT has_table_privilege('anon','eoulleong.post_availability','SELECT') AS allowed",
            )
          ).rows[0];
          assert.equal(rights.allowed, false);
        },
      );
    } finally {
      await db.end();
    }
  },
);
