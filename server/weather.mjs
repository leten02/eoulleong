const endpoint =
  "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=36.303&lon=127.571";
const ttl = 3 * 3600000;
export function normalizeForecast(payload, now = Date.now()) {
  const rows = payload?.properties?.timeseries;
  if (!Array.isArray(rows)) throw Error("invalid_forecast");
  const forecasts = rows
    .map((row) => {
      const symbol =
        row?.data?.next_1_hours?.summary?.symbol_code ||
        row?.data?.next_6_hours?.summary?.symbol_code;
      const time = Date.parse(row?.time);
      let code;
      if (typeof symbol !== "string" || !Number.isFinite(time)) return null;
      if (/snow|sleet/.test(symbol)) code = 71;
      else if (/rain|thunder/.test(symbol)) code = 61;
      else if (/cloud|fog/.test(symbol)) code = 3;
      else if (/clearsky|fair/.test(symbol)) code = 0;
      else return null;
      return { time, code };
    })
    .filter((row) => row && row.time >= now - 2 * 3600000 && row.time <= now + 24 * 3600000);
  if (!forecasts.length) throw Error("empty_forecast");
  return { forecasts, expiresAt: now + ttl, source: "MET Norway" };
}
export function createWeatherHandler(fetcher = fetch) {
  let cache = null,
    pending = null;
  return async function handle(req, res) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method !== "GET") {
      res.statusCode = 405;
      res.setHeader("Allow", "GET");
      res.end(JSON.stringify({ error: "method" }));
      return;
    }
    try {
      if (!cache || cache.expiresAt <= Date.now()) {
        if (!pending)
          pending = (async () => {
            const response = await fetcher(endpoint, {
              headers: { "User-Agent": "Eoulleong/1.0 (+https://eoulleong.vercel.app)" },
              signal: AbortSignal.timeout(5000),
            });
            if (!response.ok) throw Error("weather_unavailable");
            cache = normalizeForecast(await response.json());
            return cache;
          })().finally(() => {
            pending = null;
          });
        await pending;
      }
      res.setHeader("Cache-Control", "public, max-age=300, s-maxage=10800");
      res.setHeader("Vercel-CDN-Cache-Control", "public, s-maxage=10800");
      res.statusCode = 200;
      res.end(JSON.stringify(cache));
    } catch {
      res.setHeader("Cache-Control", "no-store");
      res.statusCode = 503;
      res.end(JSON.stringify({ error: "weather_unavailable" }));
    }
  };
}
export default createWeatherHandler();
