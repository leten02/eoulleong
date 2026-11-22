// Loaded on demand; the JavaScript key is public and restricted to registered domains.
declare global {
  interface Window {
    kakao?: any;
  }
}
let sdkPromise: Promise<void> | null = null;
export function loadSdk(key: string): Promise<void> {
  if (window.kakao?.maps?.services) return Promise.resolve();
  if (!key) return Promise.reject(Error("maps-key-missing"));
  if (!sdkPromise)
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      let settled = false;
      const timer = setTimeout(fail, 12000);
      function fail() {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.remove();
        sdkPromise = null;
        reject(Error("maps-sdk-unavailable"));
      }
      script.src =
        "https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&libraries=services&appkey=" +
        encodeURIComponent(key);
      script.async = true;
      script.onerror = fail;
      script.onload = () => {
        if (settled) return;
        if (!window.kakao?.maps?.load) {
          fail();
          return;
        }
        window.kakao.maps.load(() => {
          if (settled) return;
          if (!window.kakao?.maps?.services) {
            fail();
            return;
          }
          settled = true;
          clearTimeout(timer);
          resolve();
        });
      };
      document.head.append(script);
    });
  return sdkPromise;
}
