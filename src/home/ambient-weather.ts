export type DayPeriod = "morning" | "day" | "afternoon" | "evening" | "night";
export type WeatherMood = "clear" | "cloudy" | "rain" | "snow";
export type WeatherForecast = {
  forecasts: { time: number; code: number }[];
  expiresAt: number;
  source: string;
};
export type WeatherReading = { code: number; observedAt: number };
export function koreanDayPeriod(now: number): DayPeriod {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Seoul",
    }).format(now),
  );
  return hour >= 5 && hour < 10
    ? "morning"
    : hour >= 10 && hour < 12
      ? "day"
      : hour >= 12 && hour < 17
        ? "afternoon"
        : hour >= 17 && hour < 20
          ? "evening"
          : "night";
}
export type WeatherScene = WeatherMood | "sunset" | "night";
export function weatherScene(period: DayPeriod, mood: WeatherMood | null): WeatherScene {
  if (mood === "rain" || mood === "snow") return mood;
  if (period === "night") return "night";
  if (period === "evening") return "sunset";
  return mood === "cloudy" ? "cloudy" : "clear";
}
export const sceneLabels: Record<WeatherScene, string> = {
  clear: "맑은 낮",
  cloudy: "흐린 낮",
  rain: "비",
  snow: "눈",
  sunset: "노을",
  night: "밤",
};
export const weatherScenes: WeatherScene[] = ["clear", "cloudy", "rain", "snow", "sunset", "night"];
export function weatherMood(code: number): WeatherMood {
  return code === 71 ? "snow" : code === 61 ? "rain" : code === 3 ? "cloudy" : "clear";
}
export function parseForecast(payload: unknown, now = Date.now()): WeatherForecast | null {
  const v = payload as WeatherForecast;
  if (
    !v ||
    !Array.isArray(v.forecasts) ||
    v.forecasts.length > 100 ||
    !Number.isFinite(v.expiresAt) ||
    v.expiresAt <= now ||
    v.expiresAt > now + 4 * 3600000 ||
    v.source !== "MET Norway"
  )
    return null;
  const forecasts = v.forecasts.filter(
    (row) => row && Number.isFinite(row.time) && [0, 3, 61, 71].includes(row.code),
  );
  return forecasts.length ? { forecasts, expiresAt: v.expiresAt, source: v.source } : null;
}
export function parseWeather(
  payload: WeatherForecast | null,
  now = Date.now(),
): WeatherReading | null {
  if (!payload || payload.expiresAt <= now) return null;
  const row = payload.forecasts
    .filter((r) => r.time <= now && now - r.time <= 2 * 3600000)
    .sort((a, b) => b.time - a.time)[0];
  return row ? { code: row.code, observedAt: row.time } : null;
}
export const dayPeriodLabels: Record<DayPeriod, string> = {
  morning: "오전",
  day: "오전",
  afternoon: "오후",
  evening: "저녁",
  night: "밤",
};
export const weatherLabels: Record<WeatherMood, string> = {
  clear: "맑음",
  cloudy: "흐림",
  rain: "비",
  snow: "눈",
};
