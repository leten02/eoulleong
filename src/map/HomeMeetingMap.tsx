import { meetingEntryState } from "../home/home-state";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, MapPin, Users } from "lucide-react";
import { loadSdk } from "./kakao-maps-sdk";
import { groupMeetingPlaces } from "./places";
import { kakaoPlaceLink, parsePublicPlace } from "./places";
import type { CommunityEvent } from "../api/community-types";
import { dateText } from "../lib/time";
import { programQuota, programStatusLabel } from "../meetings/official-programs";
export default function HomeMeetingMap({
  mapsKey,
  events,
  joinedIds,
  onJoin,
  onDetails,
}: {
  mapsKey: string;
  events: CommunityEvent[];
  joinedIds: string[];
  onJoin: (event: CommunityEvent) => void;
  onDetails: (event: CommunityEvent) => void;
}) {
  const [selectedId, setSelectedId] = useState(""),
    [status, setStatus] = useState<"loading" | "ready" | "failed">("loading"),
    [attempt, setAttempt] = useState(0),
    [expanded, setExpanded] = useState(false);
  const detail = useRef<HTMLElement>(null),
    canvas = useRef<HTMLDivElement>(null),
    map = useRef<any>(null),
    markers = useRef<{ overlay: any; button: HTMLButtonElement; ids: string[] }[]>([]);
  const groups = groupMeetingPlaces(events),
    geometry = JSON.stringify(groups),
    selected = events.find((e) => e.id === selectedId) || events[0],
    selectedPlace = parsePublicPlace(selected?.meetingLocation);
  function revealSelection() {
    requestAnimationFrame(() => {
      detail.current?.querySelector<HTMLElement>("h3")?.focus({ preventScroll: true });
      if (window.innerWidth < 1100)
        detail.current?.scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
    });
  }
  const entry = meetingEntryState(
    joinedIds.includes(selected?.id || ""),
    selected?.count || 0,
    selected?.capacity || 0,
    !!selected?.isExample,
  );
  const others = events.filter((e) => e.id !== selected?.id);
  const visibleOthers = expanded ? others : others.slice(0, 4);
  const missing = events.filter((e) => !parsePublicPlace(e.meetingLocation));
  useEffect(() => {
    if (!mapsKey) {
      setStatus("failed");
      return;
    }
    let live = true;
    let observer: ResizeObserver | undefined;
    setStatus("loading");
    loadSdk(mapsKey)
      .then(() => {
        if (!live || !canvas.current) return;
        const k = window.kakao.maps;
        map.current = new k.Map(canvas.current, {
          center: new k.LatLng(36.303, 127.571),
          level: 6,
          scrollwheel: false,
        });
        observer = new ResizeObserver(() => {
          const center = map.current.getCenter();
          map.current.relayout();
          map.current.setCenter(center);
        });
        observer.observe(canvas.current);
        setStatus("ready");
      })
      .catch(() => {
        if (live) setStatus("failed");
      });
    return () => {
      live = false;
      observer?.disconnect();
      markers.current.forEach((m) => m.overlay.setMap(null));
      markers.current = [];
      map.current = null;
    };
  }, [mapsKey, attempt]);
  useEffect(() => {
    if (status !== "ready" || !map.current) return;
    const k = window.kakao.maps;
    const values = JSON.parse(geometry) as ReturnType<typeof groupMeetingPlaces>;
    markers.current = values.map((group, index) => {
      const position = new k.LatLng(group.place.lat, group.place.lng),
        button = document.createElement("button");
      button.type = "button";
      button.className = "discovery-map-pin";
      button.textContent =
        String(index + 1) + (group.ids.length > 1 ? " · " + group.ids.length + "개" : "");
      button.setAttribute(
        "aria-label",
        group.place.name + " · 모임 " + group.ids.length + "개 보기",
      );
      button.onclick = () => {
        setSelectedId(group.ids[0]);
        setExpanded(false);
        map.current?.panTo(position);
        revealSelection();
      };
      return {
        button,
        ids: group.ids,
        overlay: new k.CustomOverlay({
          map: map.current,
          position,
          content: button,
          clickable: true,
          yAnchor: 1.1,
          zIndex: 2,
        }),
      };
    });
    if (values.length) {
      map.current.setCenter(new k.LatLng(values[0].place.lat, values[0].place.lng));
      map.current.setLevel(6);
    }
    return () => {
      markers.current.forEach((m) => {
        m.button.onclick = null;
        m.overlay.setMap(null);
      });
      markers.current = [];
    };
  }, [status, geometry]);
  useEffect(() => {
    markers.current.forEach((m) => {
      const active = m.ids.includes(selected?.id || "");
      m.button.classList.toggle("selected", active);
      m.button.setAttribute("aria-pressed", String(active));
      m.overlay.setZIndex(active ? 3 : 2);
    });
  }, [selected?.id, status, geometry]);
  function choose(event: CommunityEvent) {
    setSelectedId(event.id);
    setExpanded(false);
    revealSelection();
    const place = parsePublicPlace(event.meetingLocation);
    if (place && map.current) map.current.panTo(new window.kakao.maps.LatLng(place.lat, place.lng));
  }
  return (
    <div className="home-meeting-map">
      <div className="map-scene-caption">
        <span>만날 장소</span>
        <small>{events.length}개의 어울렁</small>
      </div>
      <div className="discovery-map-wrap">
        <div ref={canvas} className="discovery-map-canvas" aria-label="모임 장소 지도" />
        {status === "loading" && (
          <p className="discovery-map-status" role="status">
            지도를 불러오고 있어요…
          </p>
        )}
        {status === "failed" && (
          <div className="discovery-map-status" role="status">
            <p>지도를 불러오지 못했어요. 아래에서 모임을 골라 주세요.</p>
            {mapsKey && (
              <button type="button" className="text-link" onClick={() => setAttempt((v) => v + 1)}>
                지도 다시 불러오기
              </button>
            )}
          </div>
        )}
      </div>
      {selected && (
        <article ref={detail} className="discovery-map-detail" aria-live="polite">
          <p className="program-date">
            {dateText(selected.date)} · {selected.start}–{selected.end}
          </p>
          <h3 tabIndex={-1}>{selected.title}</h3>
          <p className="discovery-map-place">
            <MapPin size={17} />
            {selected.meetingPoint}
          </p>
          {selectedPlace && <p className="discovery-map-address">{selectedPlace.address}</p>}
          <p className="discovery-map-count">
            <Users size={17} />
            {selected.external
              ? programQuota(selected.capacity)
              : selected.order
                ? `${selected.order.quantity}/${selected.order.minimum}${selected.order.unit}`
                : `${selected.count}/${selected.capacity}명`}
            {joinedIds.includes(selected.id) && <span>참여 중</span>}
          </p>
          <div className="discovery-map-links">
            <button type="button" className="text-link" onClick={() => onDetails(selected)}>
              {selected.external ? "공식 모집 안내" : selected.order ? "주문 조건" : "모임 소개"}
            </button>
            <a
              className="text-link"
              href={kakaoPlaceLink(selected.meetingPoint, selectedPlace)}
              target="_blank"
              rel="noopener noreferrer"
            >
              장소 보기 ↗
            </a>
          </div>
          <button
            type="button"
            className="btn primary full"
            disabled={!selected.external && !selected.order && entry.disabled}
            onClick={() =>
              selected.external || selected.order ? onDetails(selected) : onJoin(selected)
            }
          >
            {selected.external
              ? programStatusLabel(selected.external) + " · 신청 안내"
              : selected.order
                ? "수량·진행 조건 확인"
                : entry.label}
            <ArrowRight size={16} />
          </button>
        </article>
      )}
      {others.length > 0 && (
        <section className="discovery-other-meetings" aria-label="다른 모임 고르기">
          <h3>
            다른 어울렁 <span>{others.length}개</span>
          </h3>
          <div className="discovery-map-choices" aria-label="지도에서 볼 다른 모임">
            {visibleOthers.map((event) => {
              const group = groups.find((g) => g.ids.includes(event.id));
              return (
                <button type="button" key={event.id} onClick={() => choose(event)}>
                  {group && <span>{groups.indexOf(group) + 1}</span>}
                  <div>
                    <strong>{event.title}</strong>
                    <small>
                      {event.date.slice(5).replace("-", ".")} · {event.start} ·{" "}
                      {event.external
                        ? programStatusLabel(event.external)
                        : event.order
                          ? `${event.order.quantity}/${event.order.minimum}${event.order.unit}`
                          : `${event.count}/${event.capacity}명`}
                    </small>
                  </div>
                </button>
              );
            })}
          </div>
          {others.length > 4 && (
            <button
              type="button"
              className="text-link discovery-list-more"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "접기" : `다른 모임 ${others.length - 4}개 더 보기`}
            </button>
          )}
        </section>
      )}
      {missing.length > 0 && (
        <p className="discovery-map-note">
          지도 핀이 없는 약속 {missing.length}개도 목록에서 볼 수 있어요.
        </p>
      )}
      {!events.length && <p className="discovery-map-empty">표시할 모임이 없어요.</p>}
    </div>
  );
}
