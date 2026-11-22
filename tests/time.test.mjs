import { test } from "node:test";
import assert from "node:assert/strict";
import {
  kstDay,
  koreanToday,
  dayKey,
  dateText,
  weekdayShort,
  clockTime,
  orderTime,
  relativeTime,
  fullDate,
} from "../src/lib/time.ts";

// 2026-11-14 15:30 UTC is 2026-11-15 00:30 in Korea.
const late = Date.parse("2026-11-14T15:30:00Z");

test("Korean calendar days ignore the device time zone", () => {
  assert.equal(koreanToday(late), "2026-11-15");
  assert.equal(kstDay(1, late), "2026-11-16");
  assert.equal(dayKey("2026-11-14T15:30:00Z"), "2026-11-15");
});

test("dates and times read the way the app shows them", () => {
  assert.equal(dateText("2026-11-23"), "11월 23일 월요일");
  assert.equal(weekdayShort("2026-11-23"), "월");
  assert.equal(clockTime("2026-11-22T12:20:00Z"), "오후 9:20");
  assert.equal(orderTime("2026-11-23T09:00:00Z"), "11. 23. 18:00");
  assert.equal(fullDate("2026-11-23T03:00:00Z"), "2026년 11월 23일");
});

test("recent posts use relative time, older ones the date", () => {
  const now = Date.parse("2026-11-22T12:00:00Z");
  assert.equal(relativeTime("2026-11-22T11:59:30Z", now), "방금");
  assert.equal(relativeTime("2026-11-22T11:55:00Z", now), "5분 전");
  assert.equal(relativeTime("2026-11-22T09:00:00Z", now), "3시간 전");
  assert.equal(relativeTime("2026-11-21T10:00:00Z", now), "어제");
  assert.equal(relativeTime("2026-11-10T10:00:00Z", now), "11월 10일");
});
