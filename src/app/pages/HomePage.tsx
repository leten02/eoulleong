import { useState } from "react";
import { CalendarDays } from "lucide-react";
import AmbientWeather from "../../home/AmbientWeather";
import HomeHero from "../../home/HomeHero";
import HomeInvitations from "../../home/HomeInvitations";
import HomeMeetingBrowser from "../../home/HomeMeetingBrowser";
import HomeNeighborhood from "../../home/HomeNeighborhood";
import useHomeFeed from "../../home/useHomeFeed";
import { homeCompanionList, homeInvitations, homeNews, weeklyQuestion } from "../../home/home-feed";
import { NotificationBell } from "../../notifications/Notifications";
import type { CommunityEvent } from "../../api/community-types";
import MascotMotion from "../../characters/MascotMotion";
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
      <HomeHero next={nextMeeting} onNext={() => nextMeeting && openRoom(nextMeeting.id)} />
      <div className="home-live-content">
        <HomeInvitations
          events={companionList}
          joinedIds={joinedIds}
          ready={!!boot}
          error={!!bootError}
          onOpen={open}
          onBrowse={() => setBrowse(true)}
          onPropose={() => begin("create")}
        />
        <section
          className="home-idea-entry rounded-card bg-grape-100"
          aria-labelledby="home-idea-title"
        >
          <div className="home-idea-art" aria-hidden="true">
            <MascotMotion action="wait" />
          </div>
          <div>
            <p className="home-kicker">찾는 약속이 없다면</p>
            <h2 id="home-idea-title">점심 한 끼부터 열어봐요</h2>
            <p>점심, 퇴근 직후, 주말 중 편한 시간으로. 가입도 회비도 없어요.</p>
          </div>
          <div className="home-idea-actions">
            <button type="button" className="btn primary" onClick={() => begin("create")}>
              포동이랑 약속 열기
            </button>
          </div>
        </section>
        <HomeNeighborhood
          question={question}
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
