import { useEffect, useRef, useState } from "react";
import { Cloud, CloudRain, Sun, Moon, Snowflake, ChevronDown } from "lucide-react";
import {
  dayPeriodLabels,
  koreanDayPeriod,
  parseForecast,
  parseWeather,
  weatherLabels,
  weatherMood,
  weatherScene,
  weatherScenes,
  sceneLabels,
  type WeatherScene,
  type WeatherForecast,
} from "./ambient-weather";
const cacheKey = "eoulleong-okcheon-weather",
  preferenceKey = "eoulleong-ambient-background";
function cached() {
  try {
    return parseForecast(JSON.parse(localStorage.getItem(cacheKey) || "null"), Date.now());
  } catch {
    return null;
  }
}
export function useAmbientWeather() {
  const [now, setNow] = useState(Date.now),
    [reading, setReading] = useState<WeatherForecast | null>(cached),
    [enabled, setEnabled] = useState(() => {
      try {
        return localStorage.getItem(preferenceKey) !== "off";
      } catch {
        return true;
      }
    });
  useEffect(() => {
    let live = true;
    let current: AbortController | undefined;
    async function update() {
      const existing = cached();
      if (existing && existing.expiresAt > Date.now()) {
        setReading(existing);
        return;
      }
      current?.abort();
      const controller = new AbortController();
      current = controller;
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch("/api/weather", { signal: controller.signal });
        if (!response.ok) throw Error("weather");
        const next = parseForecast(await response.json());
        if (next && live && current === controller) {
          setReading(next);
          try {
            localStorage.setItem(cacheKey, JSON.stringify(next));
          } catch {}
        }
      } catch {
        /* Time-of-day background remains available when weather is unavailable. */
      } finally {
        clearTimeout(timeout);
      }
    }
    if (enabled) void update();
    const poll = setInterval(() => {
        if (enabled && !document.hidden) void update();
      }, 60000),
      clock = setInterval(() => setNow(Date.now()), 60000);
    const visible = () => {
      if (!document.hidden) {
        setNow(Date.now());
        if (enabled) void update();
      }
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      live = false;
      current?.abort();
      clearInterval(poll);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [enabled]);
  function toggle(value: boolean) {
    setEnabled(value);
    try {
      localStorage.setItem(preferenceKey, value ? "auto" : "off");
    } catch {}
  }
  const [preview, setPreview] = useState<WeatherScene | null>(null);
  const current = parseWeather(reading, now),
    period = koreanDayPeriod(now),
    mood = current ? weatherMood(current.code) : null;
  return {
    enabled,
    setEnabled: (value: boolean) => {
      setPreview(null);
      toggle(value);
    },
    period,
    mood,
    reading: current,
    preview,
    setPreview,
    scene: preview || (enabled ? weatherScene(period, mood) : null),
  };
}
export default function AmbientWeather({ value }: { value: ReturnType<typeof useAmbientWeather> }) {
  const [open, setOpen] = useState(false),
    trigger = useRef<HTMLButtonElement>(null);
  const iconScene = value.preview || (value.enabled ? value.mood : null);
  const Icon =
    iconScene === "rain"
      ? CloudRain
      : iconScene === "snow"
        ? Snowflake
        : iconScene === "cloudy"
          ? Cloud
          : iconScene === "night" || (!value.preview && value.period === "night")
            ? Moon
            : Sun;
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest(".ambient-weather")) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div
      className="ambient-weather"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
          e.stopPropagation();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="ambient-trigger"
        aria-expanded={open}
        aria-label="날씨와 시간대 배경 설정"
        onClick={() => setOpen(!open)}
      >
        <Icon size={16} />
        <span>
          {value.preview ? (
            "미리보기 · " + sceneLabels[value.preview]
          ) : (
            <>
              옥천 · {dayPeriodLabels[value.period]}
              {value.enabled && value.mood ? " · " + weatherLabels[value.mood] : ""}
            </>
          )}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="ambient-options">
          <strong>화면 배경</strong>
          <button
            type="button"
            aria-pressed={value.enabled && !value.preview}
            onClick={() => {
              value.setEnabled(true);
              setOpen(false);
            }}
          >
            지금 날씨와 시간에 맞추기
          </button>
          <button
            type="button"
            aria-pressed={!value.enabled && !value.preview}
            onClick={() => {
              value.setEnabled(false);
              setOpen(false);
            }}
          >
            기본 배경 쓰기
          </button>
          <div className="ambient-preview">
            <span>배경 미리보기</span>
            <div>
              {weatherScenes.map((scene) => (
                <button
                  type="button"
                  key={scene}
                  aria-pressed={value.preview === scene}
                  onClick={() => {
                    value.setPreview(scene);
                    setOpen(false);
                  }}
                >
                  {sceneLabels[scene]}
                </button>
              ))}
            </div>
          </div>
          <p>옥천 기준 예보 · 위치 권한 없이 적용돼요.</p>
          <a href="https://api.met.no/" target="_blank" rel="noopener noreferrer">
            날씨 예보: MET Norway ↗
          </a>
        </div>
      )}
    </div>
  );
}
