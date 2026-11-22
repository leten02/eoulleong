import { OrderSummary } from "../../orders/OrderSummary";
import MeetingMap from "../../map/MeetingMap";
import {
  CalendarClock,
  Car,
  ChevronRight,
  ArrowRight,
  Users,
  MapPin,
  MessageCircle,
} from "lucide-react";
import PageScene from "../PageScene";
import { RideRoute } from "../PageIdentity";
import TeongEmpty from "../../ui/TeongEmpty";
import { FriendAvatar } from "../../characters/FriendAvatar";
import MeetHello from "../../meetings/MeetHello";
import KakaoChat from "../../meetings/KakaoChat";
import CommunityReturns from "../../meetings/RideHome";
import RideTripMap from "../../map/RideTripMap";

// 옥천읍 between the station and the county office, for the map behind an empty 함께 귀가.
const OKCHEON_CENTER = { id: "okcheon", name: "옥천읍", address: "", lat: 36.3035, lng: 127.5705 };
import RideLanding from "../../meetings/RideLanding";
import OrderSchedule from "../../orders/OrderSchedule";
import { PlaceActions, MeetingQuestions } from "../../meetings/MeetingDetailExtras";
import { hasMenu, itemsText } from "../../orders/shared-orders";
import { GrapeArt, CarArt } from "../../ui/Illustrations";
import { parsePublicPlace } from "../../map/places";
import { useApp } from "../useAppState";
import { EventCard } from "../AppParts";
import { dateText } from "../../lib/time";
export default function RoomArea() {
  const {
    page,
    selected,
    boot,
    roomError,
    error,
    busy,
    setNotice,
    setRoomHeading,
    setMemberAction,
    me,
    refreshRoom,
    go,
    openRoom,
    showModal,
    begin,
    perform,
    details,
    roomData,
    listed,
    nextRide,
    previewRide,
    roomEntryEvent,
    chatUnread,
    markChatRead,
    roomProps,
    config,
  } = useApp();
  return (
    <>
      {page === "ride" && (
        <PageScene
          compact
          title="함께 귀가"
          speech={
            roomData?.me.plan.mode === "self"
              ? "오늘은 따로 가요"
              : roomData?.proposals.some((p) => p.status === "accepted")
                ? "같이 돌아가요!"
                : "같이 돌아갈까요?"
          }
          character={
            <RideRoute
              from={roomData?.event.meetingPoint || "옥천"}
              to={
                roomData && roomData.me.plan.mode !== "self" && roomData.me.plan.area
                  ? roomData.me.plan.area
                  : "우리 동네"
              }
              character={
                roomData && me ? (
                  <FriendAvatar
                    tone={roomData.me.persona.avatar}
                    accessory={roomData.me.persona.accessory}
                    look={me.look}
                  />
                ) : undefined
              }
            />
          }
        >
          {!selected && !boot?.mine.length && (
            <button className="btn primary" onClick={() => go("today")}>
              모임 둘러보기
              <ArrowRight size={16} />
            </button>
          )}
        </PageScene>
      )}
      {(page === "room" || page === "ride" || page === "chat") &&
        (!selected ? (
          <>
            {page === "room" && <h1 className="live-page-title">대기실로 모여요</h1>}
            {page === "ride" ? (
              nextRide ? (
                <RideLanding
                  mapsKey={config.mapsKey}
                  event={nextRide}
                  joined
                  dropPoint={me?.dropPoint}
                  onEditDrop={() => (me ? showModal("drop") : begin("profile"))}
                  onOpen={() => openRoom(nextRide.id, "ride")}
                />
              ) : previewRide ? (
                <>
                  <RideLanding
                    mapsKey={config.mapsKey}
                    event={previewRide}
                    joined={false}
                    dropPoint={me?.dropPoint}
                    onEditDrop={() => (me ? showModal("drop") : begin("profile"))}
                    onOpen={() => details(previewRide)}
                  />
                  <button type="button" className="ride-map-entry" onClick={() => go("map")}>
                    <MapPin size={22} />
                    <span>다른 모임도 지도에서 보기</span>
                    <ArrowRight size={18} />
                  </button>
                </>
              ) : (
                // Nothing to ride home from yet: the town map still sets the scene, the sheet says why.
                <section className="ride-trip" aria-label="함께 귀가">
                  <RideTripMap
                    quiet
                    mapsKey={config.mapsKey}
                    meetingPoint="옥천읍"
                    place={OKCHEON_CENTER}
                    route={null}
                    stops={[]}
                    endLabel=""
                  />
                  <div className="ride-sheet">
                    <TeongEmpty
                      compact
                      line="같이 돌아갈 모임이 없어요"
                      prop={<CarArt size={40} />}
                      primary
                      action="모임 둘러보기"
                      onAction={() => go("today")}
                    />
                  </div>
                </section>
              )
            ) : (
              <button type="button" className="ride-map-entry" onClick={() => go("map")}>
                <MapPin size={22} />
                <span>지도에서 어울렁 찾기</span>
                <ArrowRight size={18} />
              </button>
            )}
            {page === "ride" && listed.length > 1 && (
              <h2 className="ride-landing-others">다른 모임의 귀가</h2>
            )}
            {(page === "ride" ? listed.filter((e) => e.id !== nextRide?.id) : listed).length ? (
              <div className="live-event-grid">
                {(page === "ride" ? listed.filter((e) => e.id !== nextRide?.id) : listed).map(
                  (event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      joined
                      entryLabel={page === "ride" ? "귀가 확인" : undefined}
                      onOpen={() => openRoom(event.id, page)}
                    />
                  ),
                )}
              </div>
            ) : page === "room" ? (
              <TeongEmpty
                line="아직 참여한 모임이 없어요"
                prop={<GrapeArt size={40} />}
                primary
                action="모임 둘러보기"
                onAction={() => go("today")}
              />
            ) : null}
          </>
        ) : !roomData || !me ? (
          <section className="live-loading">
            <MessageCircle size={28} />
            <p>{roomError || "대기실을 불러오고 있어요…"}</p>
            {roomError && (
              <div className="room-access-actions">
                {roomEntryEvent ? (
                  <button className="btn primary" onClick={() => details(roomEntryEvent)}>
                    모임 정보 보기
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    className="btn outlined"
                    onClick={() => (me ? void refreshRoom(selected) : begin("profile"))}
                  >
                    {me ? "다시 불러오기" : "카카오로 연결하기"}
                  </button>
                )}
                <button className="text-link" onClick={() => go("today")}>
                  다른 모임 둘러보기
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </section>
        ) : (
          <>
            {roomError && (
              <div className="live-room-error" role="status">
                <p>{roomError}</p>
                <button className="text-link" onClick={() => void refreshRoom(selected, true)}>
                  다시 불러오기
                </button>
              </div>
            )}
            {page === "room" && (
              <button type="button" className="text-link room-map-entry" onClick={() => go("map")}>
                <MapPin size={17} />
                모임 지도 보기
                <ArrowRight size={15} />
              </button>
            )}
            <div ref={setRoomHeading} className="live-room-heading">
              <div>
                {roomData.event.order?.scheduleTbd ? (
                  <span className="tbd-chip">
                    <CalendarClock size={13} />
                    날짜 미정
                  </span>
                ) : (
                  <span>{`${dateText(roomData.event.date)} · ${roomData.event.start}`}</span>
                )}
                <h1>{roomData.event.title}</h1>
                <p>
                  <MapPin size={16} />
                  {roomData.event.meetingPoint}
                </p>
              </div>
              <div className="live-room-switch">
                <button
                  className={page === "room" ? "active" : ""}
                  onClick={() => openRoom(selected, "room")}
                >
                  <Users size={17} />
                  대기실
                </button>
                <button
                  className={page === "chat" ? "active" : ""}
                  onClick={() => openRoom(selected, "chat")}
                >
                  <MessageCircle size={17} />
                  대화
                  {page !== "chat" && chatUnread > 0 && (
                    <span className="chat-badge">{chatUnread > 99 ? "99+" : chatUnread}</span>
                  )}
                </button>
                {!roomData.event.order && (
                  <button
                    className={page === "ride" ? "active" : ""}
                    onClick={() => openRoom(selected, "ride")}
                  >
                    <Car size={17} />
                    함께 귀가
                  </button>
                )}
              </div>
            </div>
            {page === "room" && roomData.event.order && (
              <section className="order-room-summary">
                <OrderSummary event={roomData.event} compact />
                {!!roomData.event.order.notes?.length && (
                  <ul className="order-notes" aria-label="신청한 사람들의 옵션">
                    {roomData.event.order.notes.map((n, i) => (
                      <li key={i}>
                        <strong>{n.name}</strong>
                        <span>
                          {itemsText(roomData.event.order!, n.items) ||
                            `${n.quantity}${roomData.event.order!.unit}`}
                        </span>
                        {n.note && <em>{n.note}</em>}
                      </li>
                    ))}
                  </ul>
                )}
                {hasMenu(roomData.event.order) && !!roomData.event.order.notes?.length && (
                  <p className="order-menu-totals">
                    <b>메뉴별 합계</b>
                    {roomData.event.order
                      .options!.map(
                        (o, i) =>
                          `${o.name} ${roomData.event.order!.notes!.reduce((n, r) => n + (r.items?.[i] || 0), 0)}`,
                      )
                      .join(" · ")}
                  </p>
                )}
                {roomData.event.order.isHost && roomData.event.order.scheduleTbd && (
                  <OrderSchedule
                    busy={busy}
                    onSave={async (startsAt, endsAt) => {
                      const ok = await perform("order.schedule", {
                        gatheringId: roomData.event.id,
                        startsAt,
                        endsAt,
                      });
                      if (ok) setNotice("받는 날짜를 정했어요. 참여한 사람들에게 보여요.");
                      return !!ok;
                    }}
                  />
                )}
                <button className="text-link" onClick={() => details(roomData.event)}>
                  내 수량·진행 조건 확인
                  <ArrowRight size={16} />
                </button>
              </section>
            )}
            {page === "room" ? (
              <div className="live-room-layout">
                <section className="live-room-people">
                  <div className="section-title">
                    <h2>함께할 사람들</h2>
                    <span>
                      {roomData.event.order
                        ? `${roomData.members.length}명`
                        : `${roomData.members.length}/${roomData.event.capacity}명`}
                    </span>
                  </div>
                  <div className="live-member-scene">
                    {roomData.members.map((member) => {
                      const inner = (
                        <>
                          <FriendAvatar
                            tone={member.avatar}
                            accessory={member.accessory}
                            look={member.look}
                            className="character-roam"
                          />
                          <strong>{member.name}</strong>
                          <small>{member.isMe ? "나" : member.isHost ? "모임지기" : ""}</small>
                          {member.intro && <p>{member.intro}</p>}
                        </>
                      );
                      return member.isMe ? (
                        <div className="is-me" key={member.id}>
                          {inner}
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="member-tap"
                          key={member.id}
                          aria-label={`${member.name} 신고·차단`}
                          onClick={() =>
                            setMemberAction({
                              id: member.id,
                              name: member.name,
                              avatar: member.avatar,
                              accessory: member.accessory,
                            })
                          }
                        >
                          {inner}
                        </button>
                      );
                    })}
                  </div>
                  <MeetHello
                    persona={roomData.me.persona}
                    nickname={roomData.me.persona.name}
                    event={roomData.event}
                    look={me?.look}
                  />
                  <ul className="room-info" aria-label="이번 모임의 나">
                    <li>
                      <button type="button" onClick={() => showModal("persona")}>
                        <span>이번 이름·소개</span>
                        <em>{roomData.me.persona.name}</em>
                        <ChevronRight size={18} />
                      </button>
                    </li>
                    {!roomData.event.order && (
                      <li>
                        <button type="button" onClick={() => openRoom(selected, "ride")}>
                          <span>돌아가는 길</span>
                          <em>
                            {roomData.me.plan.mode === "self"
                              ? "따로 귀가"
                              : `${roomData.me.plan.area} · ${roomData.me.plan.time}`}
                          </em>
                          <ChevronRight size={18} />
                        </button>
                      </li>
                    )}
                  </ul>
                  <MeetingMap
                    mapsKey={config.mapsKey}
                    name={roomData.event.meetingPoint}
                    place={roomData.event.meetingLocation}
                  />
                  <PlaceActions place={parsePublicPlace(roomData.event.meetingLocation)} />
                  {!roomData.event.order && (
                    <MeetingQuestions
                      event={roomData.event}
                      user={me || null}
                      onNeedLogin={() => showModal("login")}
                    />
                  )}
                  <button
                    className="text-link live-leave"
                    onClick={() => showModal(roomData.isHost ? "cancelEvent" : "leave")}
                  >
                    {roomData.isHost ? "모임 취소" : "참여 취소"}
                  </button>
                </section>
                <section className="live-chat" aria-label="대화방">
                  <div className="section-title">
                    <h2>만나기 전, 한마디</h2>
                  </div>
                  <button
                    type="button"
                    className="room-chat-entry"
                    onClick={() => openRoom(selected, "chat")}
                  >
                    <MessageCircle size={22} />
                    <span>
                      <strong>대화방</strong>
                      <small>
                        {roomData.messages.at(-1)
                          ? `${roomData.messages.at(-1)!.name}: ${roomData.messages.at(-1)!.body}`
                          : "첫 인사를 남겨 주세요"}
                      </small>
                    </span>
                    {chatUnread > 0 && (
                      <span className="chat-badge">{chatUnread > 99 ? "99+" : chatUnread}</span>
                    )}
                    <ArrowRight size={18} />
                  </button>
                </section>
              </div>
            ) : page === "chat" ? (
              <KakaoChat
                messages={roomData.messages}
                activity={roomData.event.activity}
                readAt={roomData.me.chatReadAt}
                busy={busy}
                error={error}
                onSeen={markChatRead}
                onSend={async (body, clientId) =>
                  !!(await perform("message.send", { gatheringId: selected, body, clientId }))
                }
                onDelete={async (messageId) =>
                  !!(await perform("message.delete", { gatheringId: selected, messageId }))
                }
              />
            ) : (
              roomProps && <CommunityReturns {...roomProps} mapsKey={config.mapsKey} />
            )}
          </>
        ))}
    </>
  );
}
