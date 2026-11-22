import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarMonth, activityArt } from "../src/meetings/gathering-calendar.ts";
import { koreanToday } from "../src/lib/time.ts";
test("calendar aligns real days to weekday columns without inventing records", () => {
  const month = calendarMonth(2026, 10);
  assert.equal(month[0].date, "2026-11-01");
  assert.equal(month.filter(Boolean).length, 30);
  assert.equal(month.length % 7, 0);
  assert.equal(month.find((d) => d?.day === 14).date, "2026-11-14");
  assert.equal(calendarMonth(2024, 1).filter(Boolean).length, 29);
  assert.throws(() => calendarMonth(2026, 12));
});
test("calendar today uses Korean midnight regardless of runtime timezone", () => {
  assert.equal(koreanToday(Date.parse("2026-11-14T15:30:00Z")), "2026-11-15");
});
test("calendar days use our own activity art, not system emoji", () => {
  assert.equal(activityArt("커피와 수다"), "/generated/cute-coffee.png");
  assert.equal(activityArt("동네 한 바퀴"), "/generated/cute-walk.png");
  assert.equal(activityArt("unknown"), "/generated/cute-mascot.png");
});
