import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import MascotMotion from "../characters/MascotMotion";
import WeatherPrecipitation from "./WeatherPrecipitation";
import type { WeatherScene } from "./ambient-weather";

/** The weather world and Podongi remain a compact, useful way to propose a gathering. */
export default function HomeHero({
  weather,
  onPropose,
  scene,
}: {
  weather: ReactNode;
  onPropose: () => void;
  scene: WeatherScene | null;
}) {
  return (
    <section className="home-weather-invite" aria-labelledby="home-invite-title">
      <WeatherPrecipitation scene={scene} />
      <div className="home-invite-mascot" aria-hidden="true">
        <MascotMotion action="wave" />
      </div>
      <div className="home-invite-copy">
        <h1 id="home-invite-title">하고 싶은 모임이 있나요?</h1>
        <button type="button" className="home-invite-action" onClick={onPropose}>
          포동이랑 열기 <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="home-invite-weather">{weather}</div>
    </section>
  );
}
