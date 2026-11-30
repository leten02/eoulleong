import type { ReactNode } from "react";

/** Home starts with activities. Search lives inside each activity list. */
export default function HomeToolbar({ weather, tools }: { weather: ReactNode; tools: ReactNode }) {
  return (
    <div className="home-toolbar">
      <div className="home-toolbar-weather">{weather}</div>
      <div className="home-overview-tools">{tools}</div>
    </div>
  );
}
