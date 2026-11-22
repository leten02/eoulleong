import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
const url = process.env.ORDER_TEST_DB;
test("shared order transactions on an isolated PostgreSQL database", { skip: !url }, async (t) => {
  const parsed = new URL(url);
  assert.ok(
    ["127.0.0.1", "localhost"].includes(parsed.hostname) &&
      parsed.pathname.startsWith("/eoulleong_orders_test_"),
    "Only a separately created local test database is allowed",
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
    for (const name of (await readdir("server/migrations"))
      .filter((n) => n.endsWith(".sql"))
      .sort()) {
      for (const statement of (await readFile("server/migrations/" + name, "utf8"))
        .split("-- migrate-breakpoint")
        .map((s) => s.trim())
        .filter(Boolean))
        await pool.query(statement);
    }
    const request = async (subject, op, data = {}) =>
      (
        await pool.query("SELECT eoulleong.request($1,false,true,$2,$3::jsonb) AS result", [
          subject,
          op,
          JSON.stringify(data),
        ])
      ).rows[0].result;
    const persona = (name) => ({
      name,
      avatar: "grape",
      accessory: "wave",
      nameMode: "nickname",
      mood: "",
    });
    const time = (offset) => new Date(Date.now() + offset * 3600000).toISOString();
    const data = {
      clientId: crypto.randomUUID(),
      persona: persona("제안자"),
      plan: { mode: "self" },
      event: {
        title: "테스트 반쪽 주문",
        activity: "같이 저녁 먹기",
        startsAt: time(24),
        endsAt: time(25),
        meetingPoint: "테스트 공개 장소",
        capacity: 30,
        cost: "1인분 7000원",
        rideTimes: ["23:59"],
      },
      order: {
        kind: "split",
        item: "1인분 구성",
        unit: "인분",
        unitPrice: 7000,
        minimum: 2,
        maximum: 3,
        deadline: time(23),
        supplier: "테스트 제공자",
      },
    };
    const { id } = await request("qa:order:host", "order.create", data);
    const reserve = (who, quantity) =>
      request(who, "order.reserve", {
        gatheringId: id,
        quantity,
        persona: persona(who.endsWith("host") ? "제안자" : "이웃"),
        plan: { mode: "self" },
      });
    await t.test("creation retry creates no fake host reservation", async () => {
      assert.equal((await request("qa:order:host", "order.create", data)).id, id);
      const boot = await request(null, "bootstrap");
      assert.equal(boot.ordersEnabled, true);
      assert.equal(boot.events.find((e) => e.id === id).order.quantity, 0);
    });
    await t.test("ordinary join cannot bypass order quantity", async () => {
      await assert.rejects(
        () =>
          request("qa:order:alice", "event.join", {
            gatheringId: id,
            persona: persona("이웃"),
            plan: { mode: "self" },
          }),
        /수량/,
      );
    });
    await t.test("concurrent applicants cannot exceed maximum", async () => {
      const results = await Promise.allSettled([
        reserve("qa:order:alice", 2),
        reserve("qa:order:bob", 2),
      ]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(
        (await request(null, "bootstrap")).events.find((e) => e.id === id).order.quantity,
        2,
      );
    });
    const winner = (await request("qa:order:alice", "bootstrap")).mine.some((e) => e.id === id)
      ? "qa:order:alice"
      : "qa:order:bob";
    await t.test(
      "quantity update replaces rather than increments and applies persona",
      async () => {
        await reserve(winner, 1);
        const room = await request(winner, "snapshot", { gatheringId: id });
        assert.equal(room.event.order.mine, 1);
        assert.equal(room.event.order.quantity, 1);
        assert.equal(room.event.order.isHost, false);
        assert.equal(room.event.order.persona.name, "이웃");
        assert.equal(
          (await request(null, "bootstrap")).events.find((e) => e.id === id).order.persona,
          null,
        );
      },
    );
    await t.test("members cannot confirm; host cannot confirm below minimum", async () => {
      await assert.rejects(
        () => request(winner, "order.confirm", { gatheringId: id, supplierAgreed: true }),
        /제안한/,
      );
      await assert.rejects(
        () => request("qa:order:host", "order.confirm", { gatheringId: id, supplierAgreed: true }),
        /최소 수량/,
      );
    });
    await t.test("withdraw removes quantity and private room membership", async () => {
      await request(winner, "order.withdraw", { gatheringId: id });
      assert.equal(
        (await request(null, "bootstrap")).events.find((e) => e.id === id).order.quantity,
        0,
      );
      await assert.rejects(() => request(winner, "snapshot", { gatheringId: id }), /참여/);
    });
    await reserve(winner, 2);
    await t.test("confirmation freezes changes and keeps chat accessible", async () => {
      await request("qa:order:host", "order.confirm", { gatheringId: id, supplierAgreed: true });
      await assert.rejects(() => reserve(winner, 1), /확정/);
      await assert.rejects(() => request(winner, "event.leave", { gatheringId: id }), /확정/);
      await request(winner, "message.send", {
        gatheringId: id,
        clientId: crypto.randomUUID(),
        body: "테스트 대화",
      });
      assert.ok(
        (await request(winner, "snapshot", { gatheringId: id })).messages.some(
          (m) => m.body === "테스트 대화",
        ),
      );
    });
    await t.test("confirmed order participants can mutually accept a return ride", async () => {
      await pool.query("UPDATE eoulleong.users SET verification='verified' WHERE subject=ANY($1)", [
        ["qa:order:host", winner],
      ]);
      const plan = (mode) => ({
        mode,
        area: "대전 동구",
        time: "23:59",
        gender: "",
        sameGender: false,
        seats: mode === "driver" ? 2 : 0,
      });
      await request("qa:order:host", "plan.update", { gatheringId: id, plan: plan("driver") });
      await request(winner, "plan.update", { gatheringId: id, plan: plan("passenger") });
      const host = (await request(winner, "snapshot", { gatheringId: id })).members.find(
        (m) => m.isHost,
      );
      const proposal = await request(winner, "proposal.create", {
        gatheringId: id,
        peerId: host.id,
      });
      assert.equal(
        (
          await request(winner, "proposal.respond", {
            gatheringId: id,
            proposalId: proposal.id,
            decision: "accept",
          })
        ).status,
        "pending",
      );
      assert.equal(
        (
          await request("qa:order:host", "proposal.respond", {
            gatheringId: id,
            proposalId: proposal.id,
            decision: "accept",
          })
        ).status,
        "accepted",
      );
    });
    await t.test("test data is hidden from the real-user scope", async () => {
      const result = (
        await pool.query("SELECT eoulleong.request(NULL,false,false,'bootstrap','{}') AS result")
      ).rows[0].result;
      assert.equal(
        result.events.some((e) => e.id === id),
        false,
      );
    });
    await t.test("expired orders reject both reservations and confirmation", async () => {
      await pool.query(
        "UPDATE eoulleong.shared_orders SET confirmed_at=NULL,deadline=now()-interval '1 second' WHERE gathering_id=$1",
        [id],
      );
      await assert.rejects(() => reserve(winner, 1), /기한/);
      await assert.rejects(
        () => request("qa:order:host", "order.confirm", { gatheringId: id, supplierAgreed: true }),
        /기한/,
      );
    });
    await t.test("cancellation clears reservations", async () => {
      await request("qa:order:host", "event.cancel", { gatheringId: id });
      const count = await pool.query(
        "SELECT count(*)::int AS n FROM eoulleong.shared_order_reservations WHERE gathering_id=$1",
        [id],
      );
      assert.equal(count.rows[0].n, 0);
      await assert.rejects(() => reserve(winner, 1), /취소/);
    });
    await t.test("host sets the real date of a date-later order; others cannot", async () => {
      const day = new Date(Date.now() + 9 * 3600000 + 60 * 86400000).toISOString().slice(0, 10);
      const tbd = {
        ...data,
        clientId: crypto.randomUUID(),
        event: {
          ...data.event,
          title: "날짜 미정 주문",
          startsAt: day + "T19:00:00+09:00",
          endsAt: day + "T20:00:00+09:00",
          rideTimes: ["20:00"],
        },
        order: {
          ...data.order,
          scheduleTbd: true,
          deadline: new Date(Date.now() + 59 * 86400000).toISOString(),
        },
      };
      const order = await request("qa:order:host", "order.create", tbd);
      const real = new Date(Date.now() + 9 * 3600000 + 3 * 86400000).toISOString().slice(0, 10);
      const when = {
        gatheringId: order.id,
        startsAt: real + "T18:00:00+09:00",
        endsAt: real + "T19:00:00+09:00",
      };
      await assert.rejects(
        () => request("qa:order:alice", "order.schedule", when),
        /제안한 사람만/,
      );
      await assert.rejects(
        () =>
          request("qa:order:host", "order.schedule", {
            ...when,
            startsAt: new Date(Date.now() - 3600000).toISOString(),
          }),
        /다시 확인/,
      );
      await request("qa:order:host", "order.schedule", when);
      const ev = (await request(null, "bootstrap")).events.find((e) => e.id === order.id);
      assert.equal(ev.order.scheduleTbd, false);
      assert.equal(ev.date, real);
      assert.equal(ev.start, "18:00");
      assert.ok(Date.parse(ev.order.deadline) <= Date.parse(when.startsAt) - 3600000);
    });
    await t.test(
      "menu options: per-menu counts must add up, and only members see who picked what",
      async () => {
        const menu = {
          ...data,
          clientId: crypto.randomUUID(),
          event: { ...data.event, title: "메뉴 고르는 주문" },
          order: {
            ...data.order,
            options: [
              { name: "김치찌개", price: 7000 },
              { name: "제육볶음", price: 8000 },
            ],
          },
        };
        const order = await request("qa:order:host", "order.create", menu);
        const pick = (who, quantity, items) =>
          request(who, "order.reserve", {
            gatheringId: order.id,
            quantity,
            items,
            persona: persona("이웃"),
            plan: { mode: "self" },
          });
        await assert.rejects(() => pick("qa:order:menu1", 2, [1, 0]), /메뉴별/);
        await assert.rejects(() => pick("qa:order:menu1", 1, [1]), /메뉴별/);
        await pick("qa:order:menu1", 3, [1, 2]);
        const room = await request("qa:order:host", "snapshot", { gatheringId: order.id });
        assert.deepEqual(
          room.event.order.options.map((o) => o.name),
          ["김치찌개", "제육볶음"],
        );
        assert.deepEqual(room.event.order.notes[0].items, [1, 2]);
        assert.deepEqual(
          (await request("qa:order:menu1", "snapshot", { gatheringId: order.id })).event.order
            .myItems,
          [1, 2],
        );
        assert.equal(
          (await request(null, "bootstrap")).events.find((e) => e.id === order.id).order.notes,
          null,
        );
      },
    );
    await t.test(
      "meeting details: participant faces with host first, and a public question thread only the host answers",
      async () => {
        const day = new Date(Date.now() + 9 * 3600000 + 2 * 86400000).toISOString().slice(0, 10);
        const ev = {
          clientId: crypto.randomUUID(),
          persona: persona("주최자"),
          plan: { mode: "self" },
          event: {
            title: "질문 받는 모임",
            description: "",
            activity: "같이 운동하기",
            startsAt: day + "T19:00:00+09:00",
            endsAt: day + "T20:00:00+09:00",
            meetingPoint: "테스트 체육관",
            capacity: 4,
            cost: "무료",
            rideTimes: ["20:30"],
          },
        };
        const { id: gid } = await request("qa:q:host", "event.create", ev);
        await request("qa:q:guest", "event.join", {
          gatheringId: gid,
          persona: persona("손님"),
          plan: { mode: "self" },
        });
        const shown = (await request(null, "bootstrap")).events.find((e) => e.id === gid);
        assert.deepEqual(
          shown.faces.map((f) => [f.name, f.isHost]),
          [
            ["주최자", true],
            ["손님", false],
          ],
        );
        const { id: qid } = await request("qa:q:curious", "question.ask", {
          gatheringId: gid,
          body: "처음인데 라켓 없어도 돼요?",
          name: "궁금이",
        });
        const list = await request(null, "question.list", { gatheringId: gid });
        assert.equal(list.questions[0].name, "궁금이");
        assert.equal(list.questions[0].canDelete, false);
        assert.equal(list.isHost, false);
        await assert.rejects(
          () => request("qa:q:guest", "question.answer", { questionId: qid, body: "네" }),
          /모임지기만/,
        );
        await request("qa:q:host", "question.answer", { questionId: qid, body: "빌려 드려요!" });
        assert.equal(
          (await request("qa:q:curious", "question.list", { gatheringId: gid })).questions[0]
            .answer,
          "빌려 드려요!",
        );
        assert.equal(
          (await request(null, "bootstrap")).events.find((e) => e.id === gid).questionCount,
          1,
        );
        await assert.rejects(
          () => request("qa:q:guest", "question.delete", { questionId: qid }),
          /내 질문만/,
        );
        await request("qa:q:curious", "question.delete", { questionId: qid });
        assert.equal(
          (await request(null, "question.list", { gatheringId: gid })).questions.length,
          0,
        );
      },
    );
    await t.test(
      "posts can carry a photo and a review link to a meeting I joined that has started",
      async () => {
        const png = Buffer.alloc(300, 7).toString("base64");
        const { id: imageId } = await request("qa:r:writer", "image.upload", {
          mime: "image/png",
          data: png,
          width: 1,
          height: 1,
        });
        // Tomorrow afternoon in Korean time, so the ride time is after the start whatever hour the test runs.
        // (The test moves the meeting into the past below.)
        const tomorrow = new Date(Date.now() + 9 * 3600000 + 86400000).toISOString().slice(0, 10);
        const ev = {
          clientId: crypto.randomUUID(),
          persona: persona("후기러"),
          plan: { mode: "self" },
          event: {
            title: "지난 산책",
            description: "",
            activity: "동네 한 바퀴",
            startsAt: `${tomorrow}T18:00:00+09:00`,
            endsAt: `${tomorrow}T19:00:00+09:00`,
            meetingPoint: "옥천역",
            capacity: 4,
            cost: "무료",
            rideTimes: ["19:30"],
          },
        };
        const { id: gid } = await request("qa:r:writer", "event.create", ev);
        const post = (p) =>
          request("qa:r:writer", "board.create", {
            clientId: crypto.randomUUID(),
            category: "story",
            title: "",
            body: "즐거웠어요",
            persona: persona("후기러"),
            ...p,
          });
        await assert.rejects(() => post({ recapOf: gid }), /참여한 모임만/);
        await pool.query(
          "UPDATE eoulleong.gatherings SET starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour' WHERE id=$1",
          [gid],
        );
        await assert.rejects(
          () =>
            request("qa:r:other", "board.create", {
              clientId: crypto.randomUUID(),
              category: "story",
              title: "",
              body: "남의 사진",
              persona: persona("남"),
              imageId,
            }),
          /사진을 다시/,
        );
        const { id: pid } = await post({ imageId, recapOf: gid });
        const feed = await request(null, "board.feed", {});
        const item = (feed.items || feed.posts || []).find((p) => p.id === pid);
        assert.equal(item.recap.title, "지난 산책");
        assert.equal(item.image.url, "/api/image?id=" + imageId);
      },
    );
  } finally {
    await pool.end();
  }
});
