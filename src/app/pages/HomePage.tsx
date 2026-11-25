import AmbientWeather from "../../home/AmbientWeather";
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
          {me && (
            <div className="home-tools">
              <NotificationBell unread={unread} onOpen={() => setShowInbox(true)} />
            </div>
          )}
          <AmbientWeather value={ambient} />
          <div className="home-overview">
            <HomeHero
              ready={!!boot}
              count={boot?.events.length || 0}
              next={nextMeeting}
              record={boot?.participationRecords?.find((r) => r.gatheringId === nextMeeting?.id)}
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
