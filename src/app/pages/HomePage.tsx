import { useState } from "react";
import { CalendarDays } from "lucide-react";
import AmbientWeather from "../../home/AmbientWeather";
import HomeHero from "../../home/HomeHero";
import HomeContentBanner from "../../home/HomeContentBanner";
import FeedbackInvite from "../../feedback/FeedbackInvite";
import { homeBanners } from "../../home/home-banners";
import { HomeMeetings, HomeNextLine, HomeNotice, HomeOpenings } from "../../home/HomeSections";
import HomeMeetingBrowser, { type HomeBrowseKind } from "../../home/HomeMeetingBrowser";
import HomeStories from "../../home/HomeStories";
import HomeNeighborhood from "../../home/HomeNeighborhood";
import useHomeFeed from "../../home/useHomeFeed";
import {
  homeCompanionList,
  homeInvitations,
  homeNews,
  homeNotice,
  homeStories,
} from "../../home/home-feed";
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
  const companionList = homeCompanionList(boot?.events || []);
  const notice = homeNotice(feed.news.posts);
  const stories = homeStories(feed.stories.posts);
  const meetings = companionList.filter((e) => !e.external);
  const programs = companionList.filter((e) => e.external);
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
      <div className="home-top">
        <HomeContentBanner
          banners={homeBanners(boot?.events || [], feed.news.posts)}
          onEvent={open}
          onPost={(id) => go("community", id)}
        />
        <HomeHero
          weather={<AmbientWeather value={ambient} />}
          scene={ambient.scene}
          onPropose={() => begin("create")}
        />
      </div>
      <div className="home-live-content">
        {notice && <HomeNotice post={notice} onOpen={() => go("community", notice.id)} />}
        {nextMeeting && (
          <HomeNextLine event={nextMeeting} onOpen={() => openRoom(nextMeeting.id)} />
        )}
        {(!boot || bootError || meetings.length > 0) && (
          <HomeMeetings
            events={meetings}
            joinedIds={joinedIds}
            ready={!!boot}
            error={!!bootError}
            onOpen={open}
            onBrowse={() => setBrowse("meet")}
          />
        )}
        <FeedbackInvite from="홈" />
        <HomeOpenings programs={programs} onOpen={open} onMore={() => setBrowse("program")} />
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
