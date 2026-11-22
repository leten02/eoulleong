// Kakao Navi hand-off for drivers (mobile with the Kakao Navi app; otherwise Kakao sends people to install it).
declare global {
  interface Window {
    Kakao?: any;
  }
}
let sdk: Promise<any> | null = null;
function loadKakao(key: string) {
  if (window.Kakao?.Navi) return Promise.resolve(window.Kakao);
  if (!sdk)
    sdk = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js";
      script.crossOrigin = "anonymous";
      script.onload = () => {
        if (!window.Kakao.isInitialized()) window.Kakao.init(key);
        resolve(window.Kakao);
      };
      script.onerror = () => {
        sdk = null;
        reject(Error("kakao-sdk"));
      };
      document.head.appendChild(script);
    });
  return sdk;
}
export const canStartNavi = () => matchMedia("(pointer: coarse)").matches;
export async function startNavi(
  key: string,
  destination: { label: string; lat: number; lng: number },
  stops: { label: string; lat: number; lng: number }[],
) {
  const Kakao = await loadKakao(key);
  Kakao.Navi.start({
    name: destination.label,
    x: destination.lng,
    y: destination.lat,
    coordType: "wgs84",
    viaPoints: stops.slice(0, 3).map((s) => ({ name: s.label, x: s.lng, y: s.lat })),
  });
}
export const kakaoMapTo = (p: { label: string; lat: number; lng: number }) =>
  `https://map.kakao.com/link/to/${encodeURIComponent(p.label)},${p.lat},${p.lng}`;
