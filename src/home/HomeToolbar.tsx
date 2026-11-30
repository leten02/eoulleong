import type { ReactNode } from "react";
import { Search } from "lucide-react";
import WeatherPrecipitation from "./WeatherPrecipitation";
import type { WeatherScene } from "./ambient-weather";

/** Search and personal tools stay compact so real activities start the home. */
export default function HomeToolbar({
  weather,
  tools,
  onSearch,
  scene,
}: {
  weather: ReactNode;
  tools: ReactNode;
  onSearch: () => void;
  scene: WeatherScene | null;
}) {
  return (
    <div className="home-toolbar">
      <WeatherPrecipitation scene={scene} />
      <button type="button" className="home-search" onClick={onSearch}>
        <Search size={18} aria-hidden="true" />
        모임이나 클래스 찾기
      </button>
      <div className="home-toolbar-weather">{weather}</div>
      <div className="home-overview-tools">{tools}</div>
    </div>
  );
}
