import { trackEvent } from "../lib/analytics";
import { useState } from "react";
import { ArrowRight, Clock, MapPin, Share2, Users, Wallet } from "lucide-react";
import MeetingCoverImage from "./MeetingCoverImage";
import "./meeting-experience.css";
import { askReport } from "../safety/Safety";
import MeetingMap from "../map/MeetingMap";
import { parsePublicPlace } from "../map/places";
import { MeetingFaces, PlaceActions } from "./MeetingDetailExtras";
import type { CommunityEvent, CommunityUser } from "../api/community-types";
import { dateText } from "../lib/time";

// Meeting details in the guided-sheet style: Podongi asks, white cards group what you need to decide, one button at the bottom.
export default function MeetingGuidedDetails({
  event,
  mapsKey,
  entry,
  onJoin,
  user,
}: {
  event: CommunityEvent;
  mapsKey: string;
  entry: { label: string; disabled: boolean };
  onJoin: () => void;
  user: CommunityUser | null;
}) {
  const left = Math.max(0, event.capacity - event.count),
    [copied, setCopied] = useState(false);
  // A meeting link opens these details directly (/meet/<id>); phones get the share sheet, computers copy.
  async function share() {
    const url = `${location.origin}/meet/${event.id}?utm_source=share&utm_medium=link&utm_campaign=meeting`;
    trackEvent("share", { content_type: "meeting" });
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({
          title: event.title,
          text: `${event.title} · 같이 어울렁 해요`,
          url,
        });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("링크를 복사해 주세요", url);
    }
  }
  return (
    <section className="guided-flow meeting-detail">
      <div className="guided-body">
        <div className="meeting-detail-layout">
          <div className="meeting-detail-visual">
            <MeetingCoverImage event={event} />
          </div>
          <div className="meeting-detail-copy">
            <div className="meeting-kind-row">
              <span className="meeting-kind">
                {event.activity}
                {left > 0 && left <= 3 && <b>{left}자리 남음</b>}
              </span>
              {!event.isExample && (
                <button type="button" className="meeting-share" onClick={() => void share()}>
                  <Share2 size={16} />
                  {copied ? "링크 복사됨" : "공유"}
                </button>
              )}
            </div>
            <h3 className="meeting-detail-title">{event.title}</h3>
            {event.description &&
              (event.description.length > 180 ? (
                <details className="meeting-more">
                  <summary>모임 소개 보기</summary>
                  <p>{event.description}</p>
                </details>
              ) : (
                <p className="meeting-description">{event.description}</p>
              ))}
            <ul className="meeting-chips">
              <li>
                <Clock size={18} />
                <span>
                  {dateText(event.date)} {event.start}–{event.end}
                </span>
              </li>
              <li>
                <MapPin size={18} />
                <span>{event.meetingPoint}</span>
              </li>
              <li>
                <Users size={18} />
                <span>
                  {event.count}/{event.capacity}명
                </span>
              </li>
              {event.cost && (
                <li>
                  <Wallet size={18} />
                  <span>{event.cost}</span>
                </li>
              )}
            </ul>
            {!!event.faces?.length && (
              <div className="meeting-detail-people">
                <MeetingFaces event={event} />
              </div>
            )}
            <details className="meeting-more">
              <summary>장소 자세히 보기</summary>
              <MeetingMap
                mapsKey={mapsKey}
                name={event.meetingPoint}
                place={event.meetingLocation}
              />
              <PlaceActions place={parsePublicPlace(event.meetingLocation)} />
            </details>
            <details className="meeting-more">
              <summary>참여 안내</summary>
              <p>모임에서는 별명으로 인사해요. 직장과 집 주소는 다른 참여자에게 공개하지 않아요.</p>
              {event.rideTimes.length > 0 && (
                <p>함께 귀가는 참여 후 선택해요. 출발 시간: {event.rideTimes.join(" · ")}</p>
              )}
              <p>사진은 모임 주제를 표현한 연출 이미지예요.</p>
              {user && !event.isExample && (
                <button
                  type="button"
                  className="text-link detail-report"
                  onClick={() =>
                    askReport({ kind: "meeting", targetId: event.id, name: event.title })
                  }
                >
                  이 모임 신고하기
                </button>
              )}
            </details>
          </div>
        </div>
      </div>
      <footer className="guided-actions">
        <button className="btn primary full" disabled={entry.disabled} onClick={onJoin}>
          {entry.label}
          <ArrowRight size={17} />
        </button>
      </footer>
    </section>
  );
}
