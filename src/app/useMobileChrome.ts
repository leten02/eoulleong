import { useLayoutEffect } from "react";

const sceneColors: Record<string, string> = {
  clear: "#e5f0f5",
  cloudy: "#dce8ed",
  rain: "#dce7ed",
  snow: "#e5edf3",
  sunset: "#f2d6c7",
  night: "#252c51",
  default: "#edf4ef",
};

// Browser chrome follows the scene. Standalone status-bar layout is set at launch.
export default function useMobileChrome(scene: string | null) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previous = {
      color: root.style.getPropertyValue("--app-chrome-color"),
      theme: theme?.content,
    };
    const mobile = window.matchMedia("(max-width:1023px)");
    const update = () => {
      const color = mobile.matches
        ? sceneColors[scene || "default"] || sceneColors.default
        : "#ffffff";
      root.style.setProperty("--app-chrome-color", color);
      if (theme) theme.content = color;
    };
    update();
    mobile.addEventListener("change", update);
    return () => {
      mobile.removeEventListener("change", update);
      if (previous.color) root.style.setProperty("--app-chrome-color", previous.color);
      else root.style.removeProperty("--app-chrome-color");
      if (theme && previous.theme !== undefined) theme.content = previous.theme;
    };
  }, [scene]);
}
