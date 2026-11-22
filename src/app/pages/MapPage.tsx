import HomeMeetingMap from "../../map/HomeMeetingMap";
import { Search, X } from "lucide-react";
import { useApp } from "../useAppState";
export default function MapPage() {
  const {
    page,
    boot,
    homeQuery,
    setHomeQuery,
    setMapSearch,
    openRoom,
    begin,
    join,
    details,
    homeEvents,
    config,
  } = useApp();
  return (
    <>
      {page === "map" && (
        <section className="map-page">
          <div className="map-page-heading">
            <p>옥천에서 만나요</p>
            <h1>어디서 어울렁할까요?</h1>
          </div>
          <label ref={setMapSearch} className="home-search map-page-search">
            <Search size={21} />
            <span className="sr-only">지도에서 모임 검색</span>
            <input
              type="search"
              placeholder="모임이나 장소를 찾아요"
              value={homeQuery}
              onChange={(e) => setHomeQuery(e.target.value)}
            />
            {homeQuery && (
              <button type="button" aria-label="검색 지우기" onClick={() => setHomeQuery("")}>
                <X size={18} />
              </button>
            )}
          </label>
          {!boot ? (
            <p role="status">모임을 불러오고 있어요…</p>
          ) : (
            <HomeMeetingMap
              mapsKey={config.mapsKey}
              events={homeEvents}
              joinedIds={boot.mine.map((e) => e.id)}
              onDetails={details}
              onJoin={(event) =>
                boot.mine.some((e) => e.id === event.id) ? openRoom(event.id) : begin("join", event)
              }
            />
          )}
        </section>
      )}
    </>
  );
}
