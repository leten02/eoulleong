import { test } from "node:test";
import assert from "node:assert/strict";
import { activityIdeas, activityIdea, ideaSchedule } from "../src/home/activity-ideas.ts";
test("only supported activity recommendations can prefill a form", () => {
  assert.equal(activityIdeas.length, 5);
  assert.equal(activityIdea("walk")?.activity, "동네 한 바퀴");
  assert.equal(activityIdea("exercise")?.activity, "같이 운동하기");
  for (const id of ["unknown", "https://example.test", {}, null, undefined])
    assert.equal(activityIdea(id), null);
  for (const idea of activityIdeas) {
    assert.ok(idea.capacity >= 2 && idea.capacity <= 30);
    assert.ok(idea.duration > 0 && idea.duration <= 120);
  }
});
test("suggested dates use Korean local time and move past start times to the next day", () => {
  const morning = Date.parse("2026-11-14T08:00:00+09:00"),
    late = Date.parse("2026-11-14T19:00:00+09:00");
  assert.equal(ideaSchedule(90, morning).date, "2026-11-14");
  assert.deepEqual(ideaSchedule(90, late), {
    date: "2026-11-15",
    start: "18:30",
    end: "20:00",
    returnTime: "20:20",
  });
  assert.equal(ideaSchedule(40, Date.parse("2026-12-31T23:59:00+09:00")).date, "2027-01-01");
});
