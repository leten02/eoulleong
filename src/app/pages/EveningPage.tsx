import { useState } from "react";
import { ChevronRight, ArrowRight } from "lucide-react";
import HomeIntro from "../../home/HomeIntro";
import { MyEoulleongHeader } from "../PageIdentity";
import GatheringCalendar from "../../meetings/GatheringCalendar";
import { FriendAvatar } from "../../characters/FriendAvatar";
import PodongiCloset from "../../characters/PodongiCloset";
import NameGate from "../NameGate";
import { communityApi } from "../../api/community-api";
import type { PodongiLook } from "../../characters/look";
import type { ParticipationPersona } from "../../characters/persona";
import { NotificationBell, PushToggle } from "../../notifications/Notifications";
import { useApp } from "../useAppState";
import { EventCard } from "../AppParts";
import { dateText } from "../../lib/time";
export default function EveningPage() {
  const {
    page,
    boot,
    setBoot,
    setError,
    setNotice,
    setReflectionEvent,
    calendarDate,
    setCalendarDate,
    myTab,
    setMyTab,
    setShowInbox,
    setShowBlocked,
    me,
    go,
    openRoom,
    showModal,
    begin,
    unread,
    openVerify,
    selectedMeetings,
    config,
  } = useApp();
  const [closet, setCloset] = useState(false);
  const [editName, setEditName] = useState(false);
  return (
    <>
      {page === "evening" && (
        <>
          <MyEoulleongHeader
            mine={boot?.mine || []}
            name={me ? me.displayName || me.lastPersona?.name || "" : undefined}
            onRename={me ? () => setEditName(true) : undefined}
            grapes={me ? me.grapes || 0 : undefined}
            onOpen={(event) => openRoom(event.id)}
            avatar={
              me ? (
                <FriendAvatar
                  tone={me.lastPersona?.avatar}
                  accessory={me.lastPersona?.accessory}
                  look={me.look}
                />
              ) : undefined
            }
            onDress={me ? () => setCloset(true) : undefined}
          >
            {!me && (
              <button className="btn primary" onClick={() => begin("profile")}>
                카카오로 연결하기
                <ArrowRight size={16} />
              </button>
            )}
          </MyEoulleongHeader>
          {editName && me && (
            <NameGate
              initial={me.displayName || ""}
              onClose={() => setEditName(false)}
              onSaved={(displayName) => {
                setBoot((b) => (b && b.me ? { ...b, me: { ...b.me, displayName } } : b));
                setEditName(false);
                setNotice("이름을 바꿨어요.");
              }}
            />
          )}
          {closet && me && (
            <PodongiCloset
              tone={me.lastPersona?.avatar || "grape"}
              look={me.look}
              accessory={me.lastPersona?.accessory}
              onClose={() => setCloset(false)}
              onSave={async (avatar, look, accessory) => {
                try {
                  const saved = await communityApi<{
                    look: PodongiLook;
                    lastPersona: ParticipationPersona;
                  }>("profile.look", { avatar, accessory, look });
                  setBoot((b) =>
                    b && b.me
                      ? { ...b, me: { ...b.me, look: saved.look, lastPersona: saved.lastPersona } }
                      : b,
                  );
                  setNotice("포동이를 새로 꾸몄어요.");
                  return true;
                } catch (e) {
                  setError(e instanceof Error ? e.message : "꾸민 모습을 저장하지 못했어요.");
                  return false;
                }
              }}
            />
          )}
          {me && (
            <NotificationBell
              className="my-bell"
              unread={unread}
              onOpen={() => setShowInbox(true)}
            />
          )}
          <div className="my-tabs" role="tablist" aria-label="내 어울렁 보기">
            {(
              [
                ["next", "다가오는"],
                ["past", "지난"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={myTab === k}
                onClick={() => {
                  setMyTab(k);
                  setCalendarDate(null);
                }}
              >
                {label}
                <span>
                  {(boot?.mine || []).filter(
                    (e) => Date.parse(e.endsAt) > Date.now() === (k === "next"),
                  ).length + (k === "past" ? boot?.cancelledMine?.length || 0 : 0)}
                </span>
              </button>
            ))}
          </div>
          <GatheringCalendar
            records={boot?.participationRecords || []}
            events={boot?.mine || []}
            selected={calendarDate}
            onSelect={setCalendarDate}
          />
          {me && (
            <>
              {calendarDate && (
                <div className="calendar-filter-heading">
                  <h2>{dateText(calendarDate)} 어울렁</h2>
                  <button className="text-link" onClick={() => setCalendarDate(null)}>
                    전체 보기
                  </button>
                </div>
              )}
              {selectedMeetings.length ? (
                <div className="live-event-grid is-compact">
                  {selectedMeetings.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      joined
                      record={boot?.participationRecords?.find((r) => r.gatheringId === event.id)}
                      onReflect={() => {
                        setReflectionEvent(event);
                        showModal("reflection");
                      }}
                      onRecap={
                        boot?.boardEnabled &&
                        !event.isExample &&
                        !event.order &&
                        event.status === "open" &&
                        Date.parse(event.startsAt) <= Date.now()
                          ? () => {
                              go("community");
                              setTimeout(
                                () =>
                                  window.dispatchEvent(
                                    new CustomEvent("eoulleong:compose", {
                                      detail: { recap: event.id },
                                    }),
                                  ),
                                120,
                              );
                            }
                          : undefined
                      }
                      onOpen={() => openRoom(event.id)}
                    />
                  ))}
                </div>
              ) : calendarDate ? (
                <p className="calendar-day-empty">이날 참여한 어울렁이 없어요.</p>
              ) : null}
            </>
          )}
          {me && (
            <section className="my-settings" aria-label="내 정보">
              <h2>내 정보</h2>
              <ul>
                <li>
                  <button type="button" onClick={() => setEditName(true)}>
                    <span>이름</span>
                    <em>{me.displayName || "정하기"}</em>
                    <ChevronRight size={18} />
                  </button>
                </li>
                <PushToggle publicKey={config.pushKey || ""} onNotice={setNotice} />
                <li>
                  <button type="button" onClick={() => showModal("drop")}>
                    <span>내릴 곳</span>
                    <em>{me.dropPoint ? me.dropPoint.name : "저장하기"}</em>
                    <ChevronRight size={18} />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    disabled={me.verification === "pending" || me.verification === "verified"}
                    onClick={openVerify}
                  >
                    <span>운영자 확인</span>
                    <em>
                      {
                        (
                          {
                            none: "요청하기",
                            pending: "검토 중",
                            verified: "확인 완료",
                            rejected: "다시 요청하기",
                          } as const
                        )[me.verification]
                      }
                    </em>
                    {me.verification !== "pending" && me.verification !== "verified" && (
                      <ChevronRight size={18} />
                    )}
                  </button>
                </li>
                <li>
                  <div>
                    <span>카카오 계정</span>
                    <em>연결됨</em>
                  </div>
                </li>
                <li>
                  <button type="button" onClick={() => setShowBlocked(true)}>
                    <span>차단한 이웃</span>
                    <ChevronRight size={18} />
                  </button>
                </li>
                <li>
                  <a href="/feedback?from=내 어울렁">
                    <span>의견 보내기</span>
                    <ChevronRight size={18} />
                  </a>
                </li>
                <li>
                  <a href="/terms">
                    <span>이용약관</span>
                    <ChevronRight size={18} />
                  </a>
                </li>
                <li>
                  <a href="/privacy">
                    <span>개인정보 처리방침</span>
                    <ChevronRight size={18} />
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    className="is-quiet"
                    onClick={async () => {
                      try {
                        const r = await fetch("/api/logout", { method: "POST" });
                        if (!r.ok) throw Error();
                        location.assign("/");
                      } catch {
                        setError("로그아웃하지 못했어요. 다시 시도해 주세요.");
                      }
                    }}
                  >
                    <span>로그아웃</span>
                  </button>
                </li>
              </ul>
            </section>
          )}
          <HomeIntro manual />
        </>
      )}
    </>
  );
}
