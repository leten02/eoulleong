import AmbientWeather from "../../home/AmbientWeather";
import { Search, X } from "lucide-react";
import HomeIntro from "../../home/HomeIntro";
import HomeHero from "../../home/HomeHero";
import HomeDiscover from "../../home/HomeDiscover";
import { NotificationBell } from "../../notifications/Notifications";
import { useApp } from "../useAppState";
export default function HomePage() {
  const {
    ambient,
    page,
    boot,
    homeQuery,
    setHomeQuery,
    setShowInbox,
    me,
    openRoom,
    begin,
    unread,
    details,
    homeEvents,
    nextMeeting,
  } = useApp();
  return (
    <>
      {page === "today" && (
        <>
          <HomeIntro />
          <div className="home-tools">
            <label className="home-search">
              <Search size={21} />
              <span className="sr-only">모임과 함께 주문 검색</span>
              <input
                type="search"
                placeholder="모임이나 함께 주문 찾기"
                value={homeQuery}
                onChange={(e) => setHomeQuery(e.target.value)}
              />
              {homeQuery && (
                <button type="button" aria-label="검색 지우기" onClick={() => setHomeQuery("")}>
                  <X size={18} />
                </button>
              )}
            </label>
            {me && <NotificationBell unread={unread} onOpen={() => setShowInbox(true)} />}
          </div>
          <AmbientWeather value={ambient} />
          <div className="home-overview">
            <HomeHero
              ready={!!boot}
              count={boot?.events.length || 0}
              next={nextMeeting}
              record={boot?.participationRecords?.find((r) => r.gatheringId === nextMeeting?.id)}
              onCreate={() => begin("orderCreate", undefined, "split")}
              onMeet={() => begin("create")}
              onNext={() => nextMeeting && openRoom(nextMeeting.id)}
            />
            <HomeDiscover
              events={homeEvents}
              joinedIds={(boot?.mine || []).map((e) => e.id)}
              onMeet={() => begin("create")}
              onOpen={(event) =>
                (boot?.mine || []).some((e) => e.id === event.id)
                  ? openRoom(event.id)
                  : details(event)
              }
            />
          </div>
        </>
      )}
    </>
  );
}
