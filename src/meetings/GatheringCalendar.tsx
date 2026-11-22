import { useState, useRef, useLayoutEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { calendarMonth, activityArt } from "./gathering-calendar";
import { FeelingCharacter, feelingLabels } from "./MeetingReflection";
import type { CommunityEvent, ParticipationRecord } from "../api/community-types";
import "./gathering-calendar.css";
import { koreanToday } from "../lib/time";
export default function GatheringCalendar({
  events,
  records = [],
  selected,
  onSelect,
}: {
  records?: readonly ParticipationRecord[];
  events: readonly CommunityEvent[];
  selected: string | null;
  onSelect: (date: string | null) => void;
}) {
  const today = koreanToday(),
    [view, setView] = useState(() => today.slice(0, 7)),
    [focusDate, setFocusDate] = useState(today);
  const container = useRef<HTMLDivElement>(null),
    keyboardFocus = useRef(false);
  const [year, month] = view.split("-").map(Number),
    cells = calendarMonth(year, month - 1);
  const focus = focusDate.startsWith(view) ? focusDate : `${view}-01`;
  const days = new Map<string, CommunityEvent[]>();
  for (const event of events)
    if (!event.order?.scheduleTbd) days.set(event.date, [...(days.get(event.date) || []), event]);
  function moveMonth(delta: number) {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    if (d.getUTCFullYear() < 1900 || d.getUTCFullYear() > 2200) return;
    setView(d.toISOString().slice(0, 7));
    onSelect(null);
  }
  function moveFocus(date: string, delta: number) {
    const d = new Date(date + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + delta);
    if (d.getUTCFullYear() < 1900 || d.getUTCFullYear() > 2200) return;
    const next = d.toISOString().slice(0, 10);
    keyboardFocus.current = true;
    setView(next.slice(0, 7));
    setFocusDate(next);
  }
  useLayoutEffect(() => {
    if (keyboardFocus.current) {
      keyboardFocus.current = false;
      container.current?.querySelector<HTMLButtonElement>(`[data-date="${focusDate}"]`)?.focus();
    }
  }, [focusDate, view]);
  return (
    <section className="gathering-calendar" aria-label="내 어울렁 달력">
      <header>
        <h2>
          {year}년 {month}월
        </h2>
        <div>
          <button className="icon-btn" aria-label="이전 달" onClick={() => moveMonth(-1)}>
            <ChevronLeft size={21} />
          </button>
          <button className="icon-btn" aria-label="다음 달" onClick={() => moveMonth(1)}>
            <ChevronRight size={21} />
          </button>
        </div>
      </header>
      <div className="calendar-weekdays" aria-hidden="true">
        {["일", "월", "화", "수", "목", "금", "토"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div
        ref={container}
        className="calendar-weeks"
        role="grid"
        aria-label={`${year}년 ${month}월 참여 일정`}
      >
        {Array.from({ length: cells.length / 7 }, (_, row) => (
          <div className="calendar-week" role="row" key={row}>
            {cells.slice(row * 7, row * 7 + 7).map((cell, index) => {
              if (!cell) return <div role="gridcell" key={"empty" + index} />;
              const meetings = days.get(cell.date) || [],
                isToday = cell.date === today,
                rated = meetings
                  .map((event) => records.find((r) => r.gatheringId === event.id && r.feeling))
                  .find(Boolean);
              return (
                <div role="gridcell" key={cell.date} aria-selected={selected === cell.date}>
                  <button
                    type="button"
                    data-date={cell.date}
                    tabIndex={focus === cell.date ? 0 : -1}
                    className={`${meetings.length ? "has-meeting " : ""}${isToday ? "is-today " : ""}${selected === cell.date ? "is-selected" : ""}`}
                    aria-pressed={selected === cell.date}
                    aria-label={`${month}월 ${cell.day}일${isToday ? " 오늘" : ""}, ${
                      meetings.length
                        ? meetings
                            .map((e) => {
                              const r = records.find((r) => r.gatheringId === e.id);
                              return e.title + (r?.feeling ? " " + feelingLabels[r.feeling] : "");
                            })
                            .join(", ")
                        : "참여 일정 없음"
                    }`}
                    onFocus={() => setFocusDate(cell.date)}
                    onClick={() => onSelect(selected === cell.date ? null : cell.date)}
                    onKeyDown={(e) => {
                      const delta = (
                        { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<
                          string,
                          number
                        >
                      )[e.key];
                      if (delta !== undefined) {
                        e.preventDefault();
                        moveFocus(cell.date, delta);
                      }
                    }}
                  >
                    {meetings.length > 0 ? (
                      <span className="calendar-token">
                        {rated?.feeling ? (
                          <FeelingCharacter avatar={rated.avatar} feeling={rated.feeling} />
                        ) : (
                          <img
                            className="calendar-art"
                            src={activityArt(meetings[0].activity)}
                            alt=""
                          />
                        )}
                        <span className="calendar-day-number">{cell.day}</span>
                        {meetings.length > 1 && (
                          <span className="calendar-more" aria-hidden="true">
                            {meetings.length}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="calendar-day-number">{cell.day}</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
