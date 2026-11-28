import { useState } from "react";
import { CalendarDays, Search, ArrowUpRight } from "lucide-react";
import AmbientWeather from "../../home/AmbientWeather";
import HomeIntro from "../../home/HomeIntro";
import HomeHero from "../../home/HomeHero";
import HomeInvitations from "../../home/HomeInvitations";
import HomeMeetingBrowser from "../../home/HomeMeetingBrowser";
import HomeNeighborhood from "../../home/HomeNeighborhood";
import useHomeFeed from "../../home/useHomeFeed";
import { homeInvitations, homeNews, homeStories } from "../../home/home-feed";
import { NotificationBell } from "../../notifications/Notifications";
import type { CommunityEvent } from "../../api/community-types";
import MascotMotion from "../../characters/MascotMotion";
import { useApp } from "../useAppState";
import { navigate } from "../routing";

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
  const stories = homeStories(feed.stories.posts);
  const policies = homeNews(feed.news.posts);
  const notice = policies.length > 2 ? policies[0] : null;
  const news = (notice ? policies.slice(1) : policies).slice(0, 2);
  const joinedIds = (boot?.mine || []).map((e) => e.id);
  const open = (event: CommunityEvent) =>
    joinedIds.includes(event.id) && !event.order ? openRoom(event.id) : details(event);
  return (
    <div className="home-live-overview">
      <HomeIntro />
      <div className="home-overview-tools">
        <button
          type="button"
          className="home-find"
          disabled={!boot}
          onClick={() => setBrowse(true)}
        >
          <Search size={20} />
          <span>같이 할 약속을 찾아볼까요?</span>
        </button>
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
      <HomeHero
        next={nextMeeting}
        onNext={() => nextMeeting && openRoom(nextMeeting.id)}
        onPropose={() => begin("create")}
      />
      <div className="home-live-content">
        {notice && (
          <button
            type="button"
            className="home-news-notice rounded-control"
            onClick={() => go("community", notice.id)}
          >
            <small>{notice.policy?.deadline ? "신청 안내" : "옥천 소식"}</small>
            <span>
              <strong>{notice.title}</strong>
              <span>
                {notice.policy?.deadline
                  ? `${notice.policy.deadline}까지 · 대상은 공식 안내에서 확인`
                  : "이용 대상과 운영 안내 확인하기"}
              </span>
            </span>
            <ArrowUpRight size={18} />
          </button>
        )}
        <HomeInvitations
          events={events}
          joinedIds={joinedIds}
          ready={!!boot}
          error={!!bootError}
          onOpen={open}
          onBrowse={() => setBrowse(true)}
          onMap={() => go("map")}
          onPropose={() => begin("create")}
        />
        <HomeNeighborhood
          stories={stories}
          news={news}
          loadingStories={!boot || (!!boot.boardEnabled && feed.stories.loading)}
          loadingNews={!boot || (!!boot.boardEnabled && feed.news.loading)}
          storiesError={!boot ? bootError : feed.stories.error}
          newsError={!boot ? bootError : feed.news.error}
          onRetry={() => {
            if (!boot) void refreshBoot(true);
            else feed.retry();
          }}
          onPost={(id) => go("community", id)}
          onWrite={() => navigate("/community?compose=story")}
        />
        <section
          className="home-idea-entry rounded-card bg-grape-100"
          aria-labelledby="home-idea-title"
        >
          <div className="home-idea-art" aria-hidden="true">
            <MascotMotion action="wait" />
          </div>
          <div>
            <p className="home-kicker">하고 싶은 게 따로 있다면</p>
            <h2 id="home-idea-title">그럼, 네 시간으로 열어볼까?</h2>
            <p>누구와 언제 뭘 하고 싶은지, 포동이랑 한 줄부터.</p>
          </div>
          <div className="home-idea-actions">
            <button type="button" className="btn primary" onClick={() => begin("create")}>
              포동이랑 약속 만들기 ↗
            </button>
            <button
              type="button"
              className="text-link"
              onClick={() => begin("orderCreate", undefined, "split")}
            >
              함께 주문 제안하기
            </button>
          </div>
        </section>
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
