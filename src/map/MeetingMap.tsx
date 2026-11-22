import { useEffect, useRef, useState } from "react";
import { loadSdk } from "./kakao-maps-sdk";
import { kakaoPlaceLink, meetingSearchQuery, type PublicPlace } from "./places";
export default function MeetingMap({
  mapsKey,
  name,
  place,
  label = "만날 장소",
}: {
  mapsKey: string;
  name: string;
  place?: PublicPlace | null;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!mapsKey || !place) return;
    let live = true;
    let observer: ResizeObserver | undefined;
    let marker: any;
    setFailed(false);
    loadSdk(mapsKey)
      .then(() => {
        if (!live || !ref.current) return;
        const k = window.kakao.maps,
          position = new k.LatLng(place.lat, place.lng),
          map = new k.Map(ref.current, { center: position, level: 6, scrollwheel: false });
        marker = new k.Marker({ map, position });
        observer = new ResizeObserver(() => {
          map.relayout();
          map.setCenter(position);
        });
        observer.observe(ref.current);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      observer?.disconnect();
      marker?.setMap(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- redraw only when the coordinates change; place is a new object every render.
  }, [mapsKey, place?.lat, place?.lng]);
  return (
    <section className="meeting-map">
      <div className="meeting-map-heading">
        <strong>{label}</strong>
        <a href={kakaoPlaceLink(name, place, true)} target="_blank" rel="noopener noreferrer">
          카카오맵 길찾기 ↗
        </a>
      </div>
      {mapsKey && place && !failed && (
        <div ref={ref} className="meeting-map-canvas" aria-label={name + " 지도"} />
      )}
      <p>{name}</p>
      {place?.address && <small>{place.address}</small>}
      {failed && <p role="status">지도를 불러오지 못했어요. 카카오맵에서 확인해 주세요.</p>}
    </section>
  );
}
export function MeetingPlacePicker({
  mapsKey,
  value,
  onChange,
}: {
  mapsKey: string;
  value: PublicPlace | null;
  onChange: (v: PublicPlace) => void;
}) {
  const [query, setQuery] = useState(""),
    [local, setLocal] = useState(true),
    [results, setResults] = useState<PublicPlace[]>([]),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  const version = useRef(0),
    near = useRef<{ lat: number; lng: number } | null>(null);
  useEffect(
    () => () => {
      version.current++;
    },
    [],
  );
  async function search() {
    if (!query.trim() || busy) return;
    const request = ++version.current;
    setBusy(true);
    setResults([]);
    setStatus("");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await loadSdk(mapsKey);
      if (request !== version.current) return;
      timer = setTimeout(() => {
        if (request === version.current) {
          version.current++;
          setBusy(false);
          setStatus("검색이 지연돼요. 다시 검색하거나 장소를 직접 적어 주세요.");
        }
      }, 10000);
      const k = window.kakao.maps;
      new k.services.Places().keywordSearch(
        meetingSearchQuery(query, local),
        (data: any[], state: string) => {
          clearTimeout(timer);
          if (request !== version.current) return;
          setBusy(false);
          setResults(
            state === "OK"
              ? data.map((p) => ({
                  id: p.id,
                  name: p.place_name,
                  address: p.road_address_name || p.address_name,
                  lat: Number(p.y),
                  lng: Number(p.x),
                }))
              : [],
          );
          setStatus(state === "OK" ? "" : "검색 결과가 없어요. 장소 이름을 다시 확인해 주세요.");
        },
        {
          size: 5,
          ...(near.current ? { location: new k.LatLng(near.current.lat, near.current.lng) } : {}),
        },
      );
    } catch {
      clearTimeout(timer);
      if (request === version.current) {
        setBusy(false);
        setStatus("검색을 불러오지 못했어요. 장소를 직접 적어 주세요.");
      }
    }
  }
  function locate() {
    if (!navigator.geolocation) {
      setStatus("이 기기에서는 위치를 찾을 수 없어요. 장소 이름으로 검색해 주세요.");
      return;
    }
    const request = ++version.current;
    setBusy(false);
    setStatus("현재 위치를 확인하고 있어요…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (request !== version.current) return;
        near.current = { lat: p.coords.latitude, lng: p.coords.longitude };
        setLocal(false);
        setStatus("가까운 장소부터 검색해요. 장소 이름을 입력해 주세요.");
      },
      () => {
        if (request === version.current)
          setStatus("위치 권한 없이도 장소 이름으로 검색할 수 있어요.");
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  }
  return (
    <section className="meeting-place-picker" aria-label="지도에서 만날 장소 고르기">
      {mapsKey ? (
        <>
          <div className="meeting-search-scope" aria-label="장소 검색 지역">
            {[true, false].map((v) => (
              <button
                type="button"
                key={String(v)}
                aria-pressed={local === v}
                onClick={() => {
                  version.current++;
                  near.current = null;
                  setBusy(false);
                  setLocal(v);
                  setResults([]);
                  setStatus("");
                }}
              >
                {v ? "옥천에서 찾기" : "전체 지역"}
              </button>
            ))}
          </div>
          <div className="meeting-place-search">
            <input
              aria-label="만날 장소 검색"
              placeholder="예: 옥천역, 카페 이름"
              maxLength={80}
              value={query}
              onChange={(e) => {
                version.current++;
                setBusy(false);
                setResults([]);
                setQuery(e.target.value);
                setStatus("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void search();
                }
              }}
            />
            <button
              type="button"
              className="btn outlined"
              disabled={busy || !query.trim()}
              onClick={() => void search()}
            >
              검색
            </button>
          </div>
          <button type="button" className="text-link" onClick={locate}>
            내 근처 찾기
          </button>
          {status && <p role="status">{status}</p>}
          <div className="meeting-place-results">
            {results.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => {
                  version.current++;
                  setBusy(false);
                  onChange(p);
                  setResults([]);
                  setStatus("");
                }}
              >
                <strong>{p.name}</strong>
                <span>{p.address}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>장소 이름을 직접 입력해 주세요.</p>
      )}
      {value && <MeetingMap mapsKey={mapsKey} name={value.name} place={value} />}
    </section>
  );
}
