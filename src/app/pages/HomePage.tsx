import { useState } from "react";
import { CalendarDays } from "lucide-react";
import AmbientWeather from "../../home/AmbientWeather";
import HomeHero from "../../home/HomeHero";
import HomeContentBanner from "../../home/HomeContentBanner";
import FeedbackInvite from "../../feedback/FeedbackInvite";
import { homeBanners } from "../../home/home-banners";
import { HomeNextCard, HomeNextLine, HomeNotice } from "../../home/HomeSections";
import HomeComingUp from "../../home/HomeComingUp";
import HomeMeetingBrowser, { type HomeBrowseKind } from "../../home/HomeMeetingBrowser";
import HomeStories from "../../home/HomeStories";
import HomeNeighborhood from "../../home/HomeNeighborhood";
import useHomeFeed from "../../home/useHomeFeed";
import { homeInvitations, homeNews, homeNotice, homeStories } from "../../home/home-feed";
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
  const [browse, setBrowse] = useState<HomeBrowseKind | null>(null);
  const feed = useHomeFeed(!!boot?.boardEnabled, me?.id);
  const events = homeInvitations(boot?.events || []);
  const notice = homeNotice(feed.news.posts);
  const stories = homeStories(feed.stories.posts);
  const news = homeNews(feed.news.posts);
  const joinedIds = (boot?.mine || []).map((e) => e.id);
  const open = (event: CommunityEvent) =>
    joinedIds.includes(event.id) && !event.order ? openRoom(event.id, "chat") : details(event);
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
      {notice && <HomeNotice post={notice} onOpen={() => go("community", notice.id)} />}
      <div className={`home-first-row${nextMeeting ? " has-next" : ""}`}>
        <HomeContentBanner
          banners={homeBanners(boot?.events || [], feed.news.posts)}
          onEvent={open}
          onPost={(id) => go("community", id)}
        />
        {nextMeeting && (
          <HomeNextCard event={nextMeeting} onOpen={() => openRoom(nextMeeting.id, "chat")} />
        )}
        {nextMeeting && (
          <HomeNextLine event={nextMeeting} onOpen={() => openRoom(nextMeeting.id, "chat")} />
        )}
      </div>
      <HomeHero
        weather={<AmbientWeather value={ambient} />}
        scene={ambient.scene}
        onPropose={() => begin("create")}
      />
      <div className="home-live-content">
        <HomeComingUp
          events={events}
          joinedIds={joinedIds}
          ready={!!boot}
          error={!!bootError}
          onOpen={open}
          onMore={(kind) => setBrowse(kind)}
          onPropose={() => begin("create")}
          onRetry={() => void refreshBoot(true)}
        />
        <FeedbackInvite from="홈" />
        <div className="home-community-row">
          <HomeStories
            posts={stories}
            loading={!boot || (!!boot.boardEnabled && feed.stories.loading)}
            error={!boot ? bootError : feed.stories.error}
            onRetry={() => (!boot ? void refreshBoot(true) : feed.retry())}
            onPost={(id) => go("community", id)}
            onMore={() => go("community")}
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
        <div className="home-proposal-line">
          <span>하고 싶은 일이 있나요?</span>
          <button type="button" className="home-propose" onClick={() => begin("create")}>
            포동이와 약속 제안 ＋
          </button>
        </div>
      </div>
      {browse && (
        <HomeMeetingBrowser
          events={events}
          initialKind={browse}
          joinedIds={joinedIds}
          onOpen={open}
          onClose={() => setBrowse(null)}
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
