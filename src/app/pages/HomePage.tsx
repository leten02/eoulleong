import { useState } from "react";
import { CalendarDays } from "lucide-react";
import AmbientWeather from "../../home/AmbientWeather";
import HomeBento, { HomePrompts, HomeRhythm } from "../../home/HomeBento";
import HomeHero from "../../home/HomeHero";
import HomeInvitations from "../../home/HomeInvitations";
import HomeMeetingBrowser from "../../home/HomeMeetingBrowser";
import HomeNeighborhood from "../../home/HomeNeighborhood";
import useHomeFeed from "../../home/useHomeFeed";
import { homeCompanionList, homeInvitations, homeNews, weeklyQuestion } from "../../home/home-feed";
import { NotificationBell } from "../../notifications/Notifications";
import type { CommunityEvent } from "../../api/community-types";
import { useApp } from "../useAppState";

function HomeOverview() {
  const {
    ambient,
    boot,
    bootError,
    setShowInbox,
    me,
    openRoom,
    begin,
    unread,
    details,
    refreshBoot,
    nextMeeting,
    go,
  } = useApp();
  const [browse, setBrowse] = useState(false);
  const feed = useHomeFeed(!!boot?.boardEnabled, me?.id);
  const events = homeInvitations(boot?.events || []);
  const companionList = homeCompanionList(boot?.events || []);
  const question = weeklyQuestion(feed.stories.posts);
  const news = homeNews(feed.news.posts);
  const joinedIds = (boot?.mine || []).map((e) => e.id);
  const open = (event: CommunityEvent) =>
    joinedIds.includes(event.id) && !event.order ? openRoom(event.id) : details(event);
  return (
    <div className="home-live-overview">
      <div className="home-overview-tools">
        <button
          type="button"
          className="home-schedule"
          onClick={() => go("evening")}
          aria-label="내 일정"
        >
          <CalendarDays size={22} />
          <span>내 일정</span>
        </button>
        {me && <NotificationBell unread={unread} onOpen={() => setShowInbox(true)} />}
      </div>
      <div className="home-weather-row">
        <AmbientWeather value={ambient} />
      </div>
      <HomeHero />
      <div className="home-live-content">
        <HomeBento
          events={companionList}
          next={nextMeeting}
          onOpen={open}
          onNext={() => nextMeeting && openRoom(nextMeeting.id)}
          onPropose={() => begin("create")}
        />
        <HomeInvitations
          events={companionList}
          joinedIds={joinedIds}
          ready={!!boot}
          error={!!bootError}
          onOpen={open}
          onBrowse={() => setBrowse(true)}
          onPropose={() => begin("create")}
        />
        <HomePrompts onPropose={() => begin("create")} />
        <HomeRhythm
          mine={boot?.mine || []}
          question={question}
          signedIn={!!me}
          onQuestion={(id) => go("community", id)}
          onMine={() => go("evening")}
        />
        <HomeNeighborhood
          news={news}
          loadingNews={!boot || (!!boot.boardEnabled && feed.news.loading)}
          newsError={!boot ? bootError : feed.news.error}
          onRetry={() => {
            if (!boot) void refreshBoot(true);
            else feed.retry();
          }}
          onPost={(id) => go("community", id)}
        />
      </div>
      {browse && (
        <HomeMeetingBrowser
          events={events}
          joinedIds={joinedIds}
          onOpen={open}
          onClose={() => setBrowse(false)}
          onPropose={() => begin("create")}
        />
      )}
    </div>
  );
}
export default function HomePage() {
  const { page } = useApp();
  return page === "today" ? <HomeOverview /> : null;
}
