import { trackEvent } from "../lib/analytics";
import { useState } from "react";
import { ArrowRight, Car, Clock, MapPin, Share2, Users, Wallet } from "lucide-react";
import { CharacterPrompt } from "../ui/GuidedSheet";
import { askReport } from "../safety/Safety";
import MeetingMap from "../map/MeetingMap";
import { parsePublicPlace } from "../map/places";
import { gatheringImage } from "./planning";
import {
  MeetingFaces,
  PlaceActions,
  MeetingQuestions,
  SimilarMeetings,
} from "./MeetingDetailExtras";
import type { CommunityEvent, CommunityUser } from "../api/community-types";
import { dateText } from "../lib/time";

const prompts: Record<string, string> = {
  "같이 저녁 먹기": "같이 밥 먹을래요?",
  "보드게임 한 판": "한 판 같이 할래요?",
  "동네 한 바퀴": "같이 걸을래요?",
  "커피와 수다": "커피 한 잔 할래요?",
  "같이 운동하기": "같이 땀 흘려요!",
};

// Meeting details in the guided-sheet style: Podongi asks, white cards group what you need to decide, one button at the bottom.
export default function MeetingGuidedDetails({
  event,
  mapsKey,
  entry,
  onJoin,
  user,
  onNeedLogin,
  events,
  onOpen,
  onCreate,
}: {
  event: CommunityEvent;
  mapsKey: string;
  entry: { label: string; disabled: boolean };
  onJoin: () => void;
  user: CommunityUser | null;
  onNeedLogin: () => void;
  events: CommunityEvent[];
  onOpen: (e: CommunityEvent) => void;
  onCreate: () => void;
}) {
  const left = Math.max(0, event.capacity - event.count),
    [copied, setCopied] = useState(false);
  // A meeting link opens these details directly (#meet/<id>); phones get the share sheet, computers copy.
  async function share() {
    const url = `${location.origin}/?utm_source=share&utm_medium=link&utm_campaign=meeting#meet/${event.id}`;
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
        <CharacterPrompt text={prompts[event.activity] || "같이 어울렁 할래요?"} />
        <article className="guided-card meeting-hero">
          <img src={gatheringImage(event)} alt={event.activity + " 그림"} />
          <div className="meeting-hero-copy">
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
            <h3>{event.title}</h3>
            {event.description && <p>{event.description}</p>}
            <ul className="meeting-chips">
              <li>
                <Clock size={16} />
                {dateText(event.date)} {event.start}–{event.end}
              </li>
              <li>
                <MapPin size={16} />
                {event.meetingPoint}
              </li>
              <li>
                <Users size={16} />
                {event.count}/{event.capacity}명
              </li>
              {event.cost && (
                <li>
                  <Wallet size={16} />
                  {event.cost}
                </li>
              )}
              {event.rideTimes.length > 0 && (
                <li>
                  <Car size={16} />
                  {event.rideTimes.join(" · ")} 귀가
                </li>
              )}
            </ul>
          </div>
        </article>
        {!!event.faces?.length && (
          <article className="guided-card">
            <MeetingFaces event={event} />
          </article>
        )}
        <article className="guided-card meeting-place">
          <MeetingMap mapsKey={mapsKey} name={event.meetingPoint} place={event.meetingLocation} />
          <PlaceActions place={parsePublicPlace(event.meetingLocation)} />
        </article>
        {!event.isExample && (
          <article className="guided-card">
            <MeetingQuestions event={event} user={user} onNeedLogin={onNeedLogin} />
          </article>
        )}
        <SimilarMeetings event={event} events={events} onOpen={onOpen} onCreate={onCreate} />
        {user && !event.isExample && (
          <button
            type="button"
            className="text-link detail-report"
            onClick={() => askReport({ kind: "meeting", targetId: event.id, name: event.title })}
          >
            이 모임 신고하기
          </button>
        )}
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
