import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PREFIX,
  clientIdForWeek,
  questionFor,
  questions,
  runWeeklyQuestion,
  weekOf,
} from "../server/weekly-question.mjs";

test("one question per Korean week, stable across retries", async () => {
  // Sunday 23:30 UTC is already Monday in Korea.
  assert.equal(weekOf(Date.parse("2026-11-29T23:30:00Z")), "2026-11-30");
  assert.equal(weekOf(Date.parse("2026-12-06T14:00:00Z")), "2026-11-30");
  assert.equal(weekOf(Date.parse("2026-12-06T15:00:00Z")), "2026-12-07");
  assert.notEqual(questionFor("2026-11-30"), questionFor("2026-12-07"));
  assert.ok(
    questions.every((q) => /(요|\?)\.?$/.test(q) && !/니다/.test(q)),
    "해요체 questions",
  );
  assert.equal(clientIdForWeek("2026-11-30"), clientIdForWeek("2026-11-30"));
  const calls = [];
  const query = async (text, params) => {
    calls.push(params);
    return [{ post: { id: "p1" } }];
  };
  const now = Date.parse("2026-12-01T00:00:00Z");
  const a = await runWeeklyQuestion(query, { now });
  const b = await runWeeklyQuestion(query, { now: now + 86400000 });
  assert.ok(a.title.startsWith(PREFIX));
  assert.equal(calls[0][0], "system:podongi");
  assert.equal(JSON.parse(calls[0][1]).clientId, JSON.parse(calls[1][1]).clientId);
  assert.equal(b.week, a.week);
});
