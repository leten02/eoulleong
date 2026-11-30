import type { ReactNode } from "react";
import { Search } from "lucide-react";
import MascotMotion from "../characters/MascotMotion";
import WeatherPrecipitation from "./WeatherPrecipitation";
import type { WeatherScene } from "./ambient-weather";

/** A short welcome card: who it's for, a way to search, and 포동이. The weather sits in its corner. */
export default function HomeHero({
  weather,
  onSearch,
  scene,
}: {
  weather: ReactNode;
  onSearch: () => void;
  scene: WeatherScene | null;
}) {
  return (
    <section className="home-welcome" aria-labelledby="home-welcome-title">
      <WeatherPrecipitation scene={scene} />
      <div className="home-welcome-weather">{weather}</div>
      <div className="home-welcome-copy">
        <p className="home-kicker">옥천에서 일하는 청년의 퇴근길</p>
        <h1 id="home-welcome-title">
          오늘도,
          <br className="home-title-break" /> 같이 어울렁.
        </h1>
        <button type="button" className="home-search" onClick={onSearch}>
          <Search size={16} aria-hidden="true" />
          모임이나 장소 찾기
        </button>
      </div>
      <div className="home-welcome-stage">
        <span className="home-welcome-speech">오늘, 뭐 하고 갈까?</span>
        <div className="home-welcome-art" aria-hidden="true">
          <MascotMotion action="wait" />
        </div>
      </div>
    </section>
  );
}
