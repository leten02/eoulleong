import test from "node:test";
import assert from "node:assert/strict";
import { parseParticipationDraft, participationDraftKey } from "../src/characters/persona.ts";
const now = 1000000;
const draft = {
  eventId: "e1",
  expiresAt: now + 1800000,
  persona: {
    name: "  오늘친구  ",
    avatar: "sage",
    nameMode: "nickname",
    mood: "",
    accessory: "book",
  },
  activity: "보드게임 한 판",
  choice: "driver",
  ride: {
    mode: "driver",
    destination: "대전 동구",
    time: "20:50",
    sameGender: true,
    seats: 2,
    driverId: "do-not-copy",
    proposal: { myAccepted: true, peerAccepted: true },
  },
  gender: "여성",
  demo: true,
  verification: "verified",
  accessToken: "do-not-copy",
};
test("temporary draft restores the chosen appearance, activity and return plan without copying approval data", () => {
  const parsed = parseParticipationDraft(JSON.stringify(draft), "e1", now);
  assert.equal(parsed.persona.name, "오늘친구");
  assert.equal(parsed.persona.accessory, "book");
  assert.equal(parsed.activity, "보드게임 한 판");
  assert.equal(parsed.choice, "driver");
  assert.equal(parsed.ride.destination, "대전 동구");
  assert.equal(parsed.ride.sameGender, true);
  assert.equal(parsed.gender, "여성");
  assert.ok(!("driverId" in parsed.ride));
  assert.ok(!("proposal" in parsed.ride));
  assert.ok(!("verification" in parsed));
  assert.ok(!("accessToken" in parsed));
});
test("expired, foreign-event and corrupted drafts do not resume", () => {
  assert.equal(parseParticipationDraft(JSON.stringify(draft), "e2", now), null);
  assert.equal(parseParticipationDraft(JSON.stringify(draft), "e1", now + 1800001), null);
  assert.equal(parseParticipationDraft("{broken", "e1", now), null);
  assert.equal(
    parseParticipationDraft(JSON.stringify({ ...draft, expiresAt: now + 99999999 }), "e1", now),
    null,
  );
  assert.notEqual(participationDraftKey("guest", "e1"), participationDraftKey("account", "e1"));
});
test("unknown draft choices cannot silently opt into driving, a gender condition or a different destination", () => {
  const parsed = parseParticipationDraft(
    JSON.stringify({
      ...draft,
      choice: "unknown",
      ride: {
        mode: "unknown",
        destination: "exact address",
        time: "99:99",
        sameGender: "yes",
        seats: 99,
      },
    }),
    "e1",
    now,
  );
  assert.equal(parsed.choice, "");
  assert.equal(parsed.ride.mode, "passenger");
  assert.equal(parsed.ride.destination, "");
  assert.equal(parsed.ride.time, "");
  assert.equal(parsed.ride.sameGender, false);
  assert.equal(parsed.ride.seats, 2);
});
