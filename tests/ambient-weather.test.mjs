import { test } from "node:test";
import assert from "node:assert/strict";
import {
  koreanDayPeriod,
  parseForecast,
  parseWeather,
  weatherMood,
  weatherScene,
} from "../src/home/ambient-weather.ts";
import { createWeatherHandler, normalizeForecast } from "../server/weather.mjs";
const now = Date.parse("2026-11-15T12:15:00+09:00");
test("morning and afternoon use local clock boundaries", () => {
  for (const [hour, period] of [
    [5, "morning"],
    [10, "day"],
    [11, "day"],
    [12, "afternoon"],
    [16, "afternoon"],
    [17, "evening"],
    [20, "night"],
  ])
    assert.equal(
      koreanDayPeriod(Date.parse(`2026-11-15T${String(hour).padStart(2, "0")}:00:00+09:00`)),
      period,
    );
});
test("six plates follow precipitation, then time, with a safe forecast fallback", () => {
  for (const [period, mood, expected] of [
    ["morning", "clear", "clear"],
    ["afternoon", "clear", "clear"],
    ["afternoon", "cloudy", "cloudy"],
    ["evening", "cloudy", "sunset"],
    ["night", "cloudy", "night"],
    ["night", "rain", "rain"],
    ["evening", "snow", "snow"],
    ["night", null, "night"],
    ["evening", null, "sunset"],
    ["morning", null, "clear"],
  ])
    assert.equal(weatherScene(period, mood), expected);
});
const payload = {
  properties: {
    timeseries: [
      {
        time: "2026-11-15T03:00:00Z",
        data: { next_1_hours: { summary: { symbol_code: "lightrain" } } },
      },
      {
        time: "2026-11-15T04:00:00Z",
        data: { next_1_hours: { summary: { symbol_code: "clearsky_day" } } },
      },
    ],
  },
};
test("background time follows Korea rather than the browser timezone", () => {
  for (const [date, expected] of [
    ["2026-11-14T20:00:00Z", "morning"],
    ["2026-11-15T01:00:00Z", "day"],
    ["2026-11-15T08:00:00Z", "evening"],
    ["2026-11-15T11:00:00Z", "night"],
    ["2026-11-15T15:00:00Z", "night"],
  ])
    assert.equal(koreanDayPeriod(Date.parse(date)), expected);
});
test("forecast symbols become valid scene roles and advance with the clock", () => {
  const forecast = normalizeForecast(payload, now);
  assert.equal(weatherMood(parseWeather(forecast, now).code), "rain");
  assert.equal(weatherMood(parseWeather(forecast, now + 3600000).code), "clear");
  assert.equal(weatherMood(71), "snow");
  assert.equal(weatherMood(3), "cloudy");
  assert.ok(parseForecast(forecast, now));
});
test("expired, future-only and malformed forecasts never become current weather", () => {
  const f = normalizeForecast(payload, now);
  assert.equal(parseWeather(f, now + 4 * 3600000), null);
  assert.equal(parseWeather({ ...f, forecasts: [{ time: now + 3600000, code: 0 }] }, now), null);
  for (const data of [
    {},
    { ...f, expiresAt: now - 1 },
    { ...f, source: "unknown" },
    { ...f, forecasts: [{ time: now, code: 999 }] },
  ])
    assert.equal(parseForecast(data, now), null);
});
test("server coalesces callers and caches one fixed-city forecast for three hours", async () => {
  let calls = 0;
  const handler = createWeatherHandler(async (url, options) => {
    calls++;
    assert.match(url, /lat=36.303&lon=127.571/);
    assert.match(options.headers["User-Agent"], /Eoulleong/);
    return {
      ok: true,
      json: async () => ({
        properties: {
          timeseries: [
            {
              time: new Date().toISOString(),
              data: { next_1_hours: { summary: { symbol_code: "cloudy" } } },
            },
          ],
        },
      }),
    };
  });
  const request = async () => {
    let body;
    const res = {
      setHeader() {},
      end(s) {
        body = JSON.parse(s);
      },
    };
    await handler({ method: "GET" }, res);
    assert.equal(res.statusCode, 200);
    return body;
  };
  await Promise.all([request(), request()]);
  await request();
  assert.equal(calls, 1);
});
test("provider failure becomes a recoverable unavailable state", async () => {
  const handler = createWeatherHandler(async () => {
    throw Error("offline");
  });
  let body;
  const res = {
    setHeader() {},
    end(s) {
      body = JSON.parse(s);
    },
  };
  await handler({ method: "GET" }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(body.error, "weather_unavailable");
});
