import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import pg from "pg";
import { validateOperation } from "../server/community-validation.mjs";
import { createCommunityHandler } from "../server/community.mjs";
import { seal } from "../server/kakao.mjs";
import { draftWithPodongi } from "../server/podongi-ai.mjs";

const url = process.env.GREETING_TEST_DB;
test("Podongi turns a chat message into an editable proposal", async (t) => {
  const draft = {
    title: "옥천역 근처에서 커피",
    body: "퇴근하고 옥천역 근처에서 커피 마실 분을 찾아요.",
    activity: "커피와 수다",
  };
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({ reply: "초안을 정리했어요.", draft }),
          },
        },
      ],
    }),
  );
  const turn = { role: "user", content: "옥천역 근처에서 커피 마실 사람?" };
  const result = await draftWithPodongi({ BIZROUTER_API_KEY: "test-key" }, [
    turn,
  ]);
  const modelRequest = JSON.parse(request.mock.calls[0].arguments[1].body);
  assert.equal(modelRequest.model, "google/gemini-3.5-flash-lite");
  assert.deepEqual(modelRequest.messages[1], turn);
  assert.deepEqual(result.draft, draft);
});

test(
  "greeting rooms follow voting, publish atomically, and keep one opening prompt",
  { skip: !url },
  async () => {
    const parsed = new URL(url);
    assert.ok(
      ["127.0.0.1", "localhost"].includes(parsed.hostname) &&
        parsed.pathname.startsWith("/eoulleong_orders_test_"),
    );
    const db = new pg.Pool({ connectionString: url });
    try {
      await db.query(
        "CREATE TABLE public.eoulleong_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())",
      );
      for (const file of (await readdir("server/migrations"))
        .sort()
        .filter((f) => f.endsWith(".sql"))) {
        for (const sql of (
          await readFile("server/migrations/" + file, "utf8")
        ).split("-- migrate-breakpoint")) {
          if (sql.trim()) await db.query(sql);
        }
      }
      async function call(actor, op, data, internal = false, testScope = true) {
        return (
          await db.query(
            "SELECT eoulleong.request($1,false,$2,$3,$4::jsonb) AS data",
            [
              actor,
              testScope,
              op,
              JSON.stringify(internal ? data : validateOperation(op, data)),
            ],
          )
        ).rows[0].data;
      }
      const host = "qa:greeting:host",
        guest = "qa:greeting:guest";
      const startsAt =
        new Date(Date.now() + 86400000).toISOString().slice(0, 10) +
        "T09:30:00.000Z";
      const secondAt =
        new Date(Date.now() + 172800000).toISOString().slice(0, 10) +
        "T09:30:00.000Z";
      const proposal = {
        clientId: crypto.randomUUID(),
        body: "옥천에서 커피 마실 사람?",
        persona: { name: "모임지기", avatar: "grape" },
        plan: {
          title: "옥천에서 커피",
          activity: "커피와 수다",
          minimum: 2,
          capacity: 6,
          duration: 60,
          consent: true,
          slots: [startsAt, secondAt],
        },
      };
      const stale = {
        ...proposal,
        clientId: crypto.randomUUID(),
        plan: {
          ...proposal.plan,
          slots: ["2001-01-01T09:30:00.000Z", secondAt],
        },
      };
      await assert.rejects(call(host, "greeting.propose", stale), /60일/);
      assert.equal((await call(null, "board.feed", {})).posts.length, 0);
      const { id: postId } = await call(host, "greeting.propose", proposal);
      assert.equal((await call(host, "greeting.propose", proposal)).id, postId);
      assert.equal(
        (await call(null, "board.feed", {})).posts[0].proposal.status,
        "open",
      );
      await assert.rejects(
        call(guest, "greeting.read", { postId }),
        /가능한 시간/,
      );
      await call(guest, "plan.vote", {
        postId,
        slots: [startsAt],
        consent: true,
      });
      await assert.rejects(
        call(guest, "greeting.attend", { postId, persona: proposal.persona }),
        /참석할 수 있는 약속/,
      );
      await Promise.all([
        call(host, "greeting.enter", { postId }),
        call(guest, "greeting.enter", { postId }),
      ]);
      const body = {
        postId,
        clientId: crypto.randomUUID(),
        name: "동네 친구",
        body: "안녕하세요",
      };
      await call(guest, "greeting.send", body);
      await call(guest, "greeting.send", body);
      let room = await call(host, "greeting.read", { postId });
      assert.deepEqual(
        room.messages.map((m) => m.kind),
        ["opening", "member"],
      );
      const clientId = crypto.randomUUID(),
        ask = { postId, clientId, name: "동네 친구", body: "질문 추천해 줘" };
      assert.equal(
        (await call(guest, "greeting.prepare", ask, true)).run,
        true,
      );
      assert.equal(
        (await call(guest, "greeting.prepare", ask, true)).run,
        false,
      );
      await assert.rejects(
        call(host, "greeting.finish", { postId, clientId, body: "위조" }, true),
        /호출/,
      );
      const origin = "http://localhost";
      const secret = "local-greeting-test";
      const handle = createCommunityHandler(
        {
          APP_ORIGIN: origin,
          DATABASE_URL: url,
          COMMUNITY_ENABLED: "true",
          COMMUNITY_TEST_MODE: "true",
          SESSION_SECRET: secret,
        },
        (_env, actor, _admin, scope, op, data) =>
          call(actor, op, data, true, scope),
      );
      const question = { ...ask, clientId: crypto.randomUUID() };
      const response = {
        setHeader() {},
        end(body) {
          this.body = JSON.parse(body);
        },
      };
      await handle(
        {
          method: "POST",
          headers: {
            origin,
            cookie: `eoulleong_session=${seal({ id: guest, exp: Date.now() + 60000 }, secret)}`,
          },
          body: { op: "greeting.ask", data: question },
        },
        response,
      );
      assert.equal(response.statusCode, 200);
      assert.equal(response.body.data.ok, true);
      room = await call(host, "greeting.read", { postId });
      assert.deepEqual(
        room.messages.map((m) => m.kind),
        ["opening", "member", "member", "member", "podongi"],
      );
      assert.equal(room.messages[1].mine, false);
      const first = await call(guest, "greeting.read", {
        postId,
        before: room.messages[2].id,
      });
      assert.equal(first.messages.length, 2);
      await call(guest, "plan.vote", { postId, slots: [], consent: false });
      await assert.rejects(
        call(guest, "greeting.read", { postId }),
        /가능한 시간/,
      );
      await call(guest, "plan.vote", {
        postId,
        slots: [startsAt],
        consent: true,
      });
      const { plan } = await call(host, "plan.prepare", { postId }, true);
      await call(
        host,
        "plan.save",
        {
          postId,
          revision: plan.revision,
          recommendation: { revision: plan.revision },
        },
        true,
      );
      const confirmed = await call(host, "plan.confirm", {
        postId,
        revision: plan.revision,
        startsAt,
        meetingPoint: "옥천 카페",
        cost: "각자 부담",
        persona: proposal.persona,
        placeChecked: true,
        costChecked: true,
      });
      room = await call(guest, "greeting.read", { postId });
      assert.equal(room.canSend, false);
      assert.equal(room.messages.length, 5);
      await assert.rejects(
        call(guest, "greeting.send", {
          ...body,
          clientId: crypto.randomUUID(),
        }),
        /대화할 수 있는 시간이 아니에요/,
      );
      const hostRoom = await call(host, "greeting.read", { postId });
      assert.equal(hostRoom.joined, true);
      assert.equal(hostRoom.canSend, true);
      await assert.rejects(
        call("qa:greeting:observer", "greeting.attend", {
          postId,
          persona: proposal.persona,
        }),
        /가능한 시간/,
      );
      const attendance = {
        postId,
        persona: { name: "동네 친구", avatar: "grape" },
      };
      const joined = await call(guest, "greeting.attend", attendance);
      assert.equal(joined.id, confirmed.plan.meeting.id);
      assert.deepEqual(
        await call(guest, "greeting.attend", attendance),
        joined,
      );
      const snapshot = await call(guest, "snapshot", {
        gatheringId: joined.id,
      });
      assert.equal(snapshot.me.plan.mode, "self");
      room = await call(guest, "greeting.read", { postId });
      assert.equal(room.joined, true);
      assert.equal(room.canSend, true);
      assert.equal(room.myName, "동네 친구");
      assert.equal(room.messages.length, 5);
      await call(guest, "greeting.send", {
        ...body,
        body: "그때 봐요!",
        clientId: crypto.randomUUID(),
      });
      room = await call(host, "greeting.read", { postId });
      assert.equal(
        room.messages.filter((message) => message.kind === "opening").length,
        1,
      );
      assert.equal(room.messages.at(-1).body, "그때 봐요!");
      await call(guest, "event.leave", { gatheringId: joined.id });
      room = await call(guest, "greeting.read", { postId });
      assert.equal(room.joined, false);
      assert.equal(room.canSend, false);
      await assert.rejects(
        call("123", "greeting.read", { postId }, false, false),
        /가능한 시간/,
      );
    } finally {
      await db.end();
    }
  },
);

test("public input cannot invoke internal model operations or impersonate the assistant", () => {
  const postId = crypto.randomUUID(),
    clientId = crypto.randomUUID();
  assert.throws(() =>
    validateOperation("greeting.finish", { postId, clientId, body: "위조" }),
  );
  assert.throws(() =>
    validateOperation("greeting.prepare", { postId, clientId }),
  );
  assert.throws(
    () =>
      validateOperation("greeting.send", {
        postId,
        clientId,
        name: "포동이 · AI",
        body: "위조",
      }),
    /별명/,
  );
});
