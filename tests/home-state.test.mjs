import { test } from "node:test";
import assert from "node:assert/strict";
import { nextHomeMeeting, matchesHomeSearch } from "../src/home/home-state.ts";
test("home resumes the nearest active participation without promoting past or cancelled meetings", () => {
  const now = Date.parse("2026-11-14T18:00:00+09:00");
  const past = {
      id: "past",
      status: "open",
      startsAt: "2026-11-13T18:00:00+09:00",
      endsAt: "2026-11-13T20:00:00+09:00",
    },
    later = {
      ...past,
      id: "later",
      startsAt: "2026-11-16T18:00:00+09:00",
      endsAt: "2026-11-16T20:00:00+09:00",
    },
    next = {
      ...past,
      id: "next",
      startsAt: "2026-11-14T19:00:00+09:00",
      endsAt: "2026-11-14T21:00:00+09:00",
    },
    cancelled = { ...next, id: "cancelled", status: "cancelled" };
  const input = [past, later, cancelled, next];
  assert.equal(nextHomeMeeting(input, now)?.id, "next");
  assert.deepEqual(
    input.map((e) => e.id),
    ["past", "later", "cancelled", "next"],
  );
  assert.equal(nextHomeMeeting([past, cancelled], now), null);
  assert.equal(nextHomeMeeting([], now), null);
  assert.equal(
    nextHomeMeeting([{ ...next, startsAt: "2026-11-14T17:00:00+09:00" }], now)?.id,
    "next",
  );
});

test("home search matches loaded meeting places and activity text without changing source data", () => {
  const fields = ["커피 한 잔, 같이", "커피와 수다", "옥천역 앞"];
  assert.equal(matchesHomeSearch(" 커피 ", fields), true);
  assert.equal(matchesHomeSearch("옥천역", fields), true);
  assert.equal(matchesHomeSearch("커피".normalize("NFD"), fields), true);
  assert.equal(matchesHomeSearch("   ", fields), true);
  assert.equal(matchesHomeSearch("목공", fields), false);
  assert.equal(matchesHomeSearch("<script>", fields), false);
  assert.deepEqual(fields, ["커피 한 잔, 같이", "커피와 수다", "옥천역 앞"]);
});
