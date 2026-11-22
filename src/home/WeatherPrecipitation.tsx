import { useEffect, useState, type CSSProperties } from "react";
import type { WeatherScene } from "./ambient-weather";

export default function WeatherPrecipitation({ scene }: { scene: WeatherScene | null }) {
  const [hidden, setHidden] = useState(() => document.hidden);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  if (scene !== "rain" && scene !== "snow") return null;
  return (
    <div
      className={`weather-precipitation is-${scene}`}
      aria-hidden="true"
      data-paused={hidden || undefined}
    >
      {Array.from({ length: scene === "rain" ? 36 : 24 }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: `${(i * 37 + 11) % 100}%`,
              "--fall-delay": `${-(i * 0.73) % 9}s`,
              "--fall-duration": `${scene === "rain" ? 1.1 + (i % 5) * 0.19 : 5 + (i % 6) * 0.7}s`,
              "--fall-drift": `${scene === "rain" ? -28 : (i % 2 ? -1 : 1) * (18 + (i % 5) * 8)}px`,
              "--flake-size": `${4 + (i % 4)}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
