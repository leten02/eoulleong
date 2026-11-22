import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import pg from "pg";
import { validateOperation } from "../server/community-validation.mjs";

const url = process.env.RIDE_TEST_DB;
test(
  "sending a ride proposal counts as the proposer's own confirmation",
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
        .filter((f) => f.endsWith(".sql")))
        for (const sql of (await readFile("server/migrations/" + file, "utf8")).split(
          "-- migrate-breakpoint",
        ))
          if (sql.trim()) await db.query(sql);
      const call = async (actor, op, data) =>
        (
          await db.query("SELECT eoulleong.request($1,false,true,$2,$3::jsonb) AS data", [
            actor,
            op,
            JSON.stringify(validateOperation(op, data)),
          ])
        ).rows[0].data;
      const persona = (name) => ({
        name,
        avatar: "grape",
        accessory: "wave",
        nameMode: "nickname",
        mood: "",
      });
      const ride = (mode) => ({
        mode,
        area: "옥천읍",
        time: "20:50",
        gender: "",
        sameGender: false,
        seats: mode === "driver" ? 1 : 0,
      });
      const day = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const { id: gatheringId } = await call("qa:ride:driver", "event.create", {
        clientId: crypto.randomUUID(),
        event: {
          title: "같이 어울렁",
          activity: "동네 한 바퀴",
          startsAt: `${day}T18:30:00+09:00`,
          endsAt: `${day}T20:30:00+09:00`,
          meetingPoint: "옥천역",
          capacity: 5,
          cost: "각자 부담",
          rideTimes: ["20:50"],
        },
        persona: persona("운전친구"),
        plan: ride("driver"),
      });
      await call("qa:ride:passenger", "event.join", {
        gatheringId,
        persona: persona("동승친구"),
        plan: ride("passenger"),
      });
      await db.query(
        "UPDATE eoulleong.users SET verification='verified' WHERE subject LIKE 'qa:ride:%'",
      );
      const room = (actor) => call(actor, "snapshot", { gatheringId });
      const peer = (await room("qa:ride:passenger")).neighbors[0];

      const sent = await call("qa:ride:passenger", "proposal.create", {
        gatheringId,
        peerId: peer.id,
      });
      assert.equal(sent.status, "pending");
      const mine = (await room("qa:ride:passenger")).proposals[0];
      assert.deepEqual([mine.myAccepted, mine.peerAccepted], [true, false]);
      const theirs = (await room("qa:ride:driver")).proposals[0];
      assert.deepEqual([theirs.myAccepted, theirs.peerAccepted], [false, true]);

      const answered = await call("qa:ride:driver", "proposal.respond", {
        gatheringId,
        proposalId: sent.id,
        decision: "accept",
      });
      assert.equal(answered.status, "accepted");

      // Departure and arrival only during the gathering's ride window.
      await assert.rejects(
        call("qa:ride:driver", "ride.depart", { gatheringId, proposalId: sent.id }),
        /모임 당일/,
      );
      await db.query(
        "UPDATE eoulleong.gatherings SET starts_at=now()-interval '2 hours', ends_at=now()-interval '10 minutes' WHERE id=$1",
        [gatheringId],
      );
      // Drop points: the owner sees the address; the matched driver sees a pin only; the passenger sees nothing of others.
      await assert.rejects(
        call("qa:ride:passenger", "drop.set", {
          kind: "home",
          place: {
            id: "home",
            name: "옥천읍 중앙로 25",
            address: "충북 옥천군 옥천읍 중앙로 25",
            lat: 36.31,
            lng: 127.57,
          },
        }),
        /동의/,
      );
      await call("qa:ride:passenger", "drop.set", {
        kind: "home",
        consent: true,
        place: {
          id: "home",
          name: "옥천읍 중앙로 25",
          address: "충북 옥천군 옥천읍 중앙로 25",
          lat: 36.31,
          lng: 127.57,
        },
      });
      assert.equal(
        (await call("qa:ride:passenger", "bootstrap", {})).me.dropPoint.address,
        "충북 옥천군 옥천읍 중앙로 25",
      );
      const pin = (await room("qa:ride:driver")).proposals[0].peerDrop;
      assert.deepEqual(pin, { lat: 36.31, lng: 127.57, kind: "home" });
      assert.ok(!JSON.stringify(await room("qa:ride:driver")).includes("중앙로"));
      assert.equal((await room("qa:ride:passenger")).proposals[0].peerDrop, null);
      // Without an arrival confirmation the pin still disappears 8 hours after the gathering ends.
      await db.query(
        "UPDATE eoulleong.gatherings SET ends_at=now()-interval '9 hours', starts_at=now()-interval '11 hours' WHERE id=$1",
        [gatheringId],
      );
      assert.equal((await room("qa:ride:driver")).proposals[0].peerDrop, undefined);
      await db.query(
        "UPDATE eoulleong.gatherings SET starts_at=now()-interval '2 hours', ends_at=now()-interval '10 minutes' WHERE id=$1",
        [gatheringId],
      );
      await call("qa:ride:driver", "ride.depart", { gatheringId, proposalId: sent.id });
      await assert.rejects(
        call("qa:ride:driver", "ride.arrive", { gatheringId, proposalId: sent.id }),
        /함께 탄 사람/,
      );
      await assert.rejects(
        call("qa:ride:passenger", "ride.arrive", { gatheringId, proposalId: sent.id }),
        /조금 뒤에/,
      );
      await db.query(
        "UPDATE eoulleong.return_proposals SET departed_at=now()-interval '20 minutes' WHERE id=$1",
        [sent.id],
      );
      const arrived = await call("qa:ride:passenger", "ride.arrive", {
        gatheringId,
        proposalId: sent.id,
      });
      assert.equal(arrived.awarded, 3);
      assert.equal(
        (await call("qa:ride:passenger", "ride.arrive", { gatheringId, proposalId: sent.id }))
          .awarded,
        3,
      );
      const driverBoot = await call("qa:ride:driver", "bootstrap", {});
      assert.equal(driverBoot.me.grapes, 3);
      assert.equal((await call("qa:ride:passenger", "bootstrap", {})).me.grapes, 0);
      const done = (await room("qa:ride:driver")).proposals[0];
      assert.ok(done.departedAt && done.arrivedAt);
      assert.equal(done.grapes, 3);
      assert.equal(done.peerDrop, null);
      await call("qa:ride:passenger", "drop.clear", {});
      assert.equal((await call("qa:ride:passenger", "bootstrap", {})).me.dropPoint, null);
      // Safety: report and block. The blocked neighbour's messages disappear for me and rides between us are refused.
      await call("qa:ride:driver", "message.send", {
        gatheringId,
        body: "곧 출발해요",
        clientId: crypto.randomUUID(),
      });
      const driverMember = (await room("qa:ride:passenger")).members.find((m) => m.isHost);
      await assert.rejects(
        call("qa:ride:driver", "report.create", {
          kind: "member",
          targetId: driverMember.id,
          reason: "other",
        }),
        /신고할 수 없어요/,
      );
      await call("qa:ride:passenger", "report.create", {
        kind: "member",
        targetId: driverMember.id,
        reason: "unsafe",
        detail: "과속했어요",
      });
      await call("qa:ride:passenger", "report.create", {
        kind: "member",
        targetId: driverMember.id,
        reason: "unsafe",
        detail: "다시 신고",
      });
      const admin = async (op, data) =>
        (
          await db.query(
            "SELECT eoulleong.request('qa:ride:admin',true,true,$1,$2::jsonb) AS data",
            [op, JSON.stringify(validateOperation(op, data))],
          )
        ).rows[0].data;
      await assert.rejects(call("qa:ride:passenger", "admin.reports", {}), /운영자만/);
      const reports = (await admin("admin.reports", {})).reports;
      assert.equal(reports.length, 1);
      assert.equal(reports[0].detail, "다시 신고");
      assert.equal(reports[0].targetName, "운전친구");
      assert.equal((await room("qa:ride:passenger")).messages.length, 1);
      await call("qa:ride:passenger", "block.add", { participationId: driverMember.id });
      assert.equal((await room("qa:ride:passenger")).messages.length, 0);
      assert.equal((await room("qa:ride:driver")).messages.length, 1);
      await assert.rejects(
        call("qa:ride:passenger", "proposal.create", { gatheringId, peerId: driverMember.id }),
        /함께 귀가할 수 없어요/,
      );
      const blocks = (await call("qa:ride:passenger", "block.list", {})).blocks;
      assert.equal(blocks[0].name, "운전친구");
      await call("qa:ride:passenger", "block.remove", { userId: blocks[0].userId });
      assert.equal((await room("qa:ride:passenger")).messages.length, 1);
      await admin("admin.report.resolve", {
        reportId: reports[0].id,
        note: "운전자와 통화로 확인",
      });
      assert.equal((await admin("admin.reports", {})).reports.length, 0);
      // Notifications: the passenger joined and proposed a ride, so the driver (host) has both; accepted rides notify both sides.
      const inbox = (await call("qa:ride:driver", "notify.list", {})).items;
      assert.ok(inbox.some((n) => n.kind === "join" && n.title.includes("동승친구")));
      assert.ok(inbox.some((n) => n.kind === "ride"));
      assert.ok(
        (await call("qa:ride:passenger", "notify.list", {})).items.some(
          (n) => n.kind === "ride-ok",
        ),
      );
      const before = (await call("qa:ride:driver", "bootstrap", {})).me.unread;
      assert.ok(before >= 2);
      await call("qa:ride:driver", "notify.read", {});
      assert.equal((await call("qa:ride:driver", "bootstrap", {})).me.unread, 0);
      await call("qa:ride:passenger", "push.subscribe", {
        endpoint: "https://push.example.test/abc123456789",
        p256dh: "B".repeat(87),
        auth: "a".repeat(22),
      });
      await assert.rejects(
        call("qa:ride:passenger", "push.subscribe", {
          endpoint: "http://insecure.example/abcdefghijkl",
          p256dh: "B".repeat(87),
          auth: "a".repeat(22),
        }),
        /알림 주소/,
      );
      await call("qa:ride:passenger", "push.unsubscribe", {
        endpoint: "https://push.example.test/abc123456789",
      });
      assert.equal(
        (await db.query("SELECT count(*)::int AS n FROM eoulleong.push_subscriptions")).rows[0].n,
        0,
      );
    } finally {
      await db.end();
    }
  },
);
