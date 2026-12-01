import AmbientWeather from "../home/AmbientWeather";
import WeatherPrecipitation from "../home/WeatherPrecipitation";
import { Bell, ChevronLeft, MapPin, MessageSquareHeart } from "lucide-react";
import { type KakaoConfig } from "../api/Kakao";
import { FriendAvatar } from "../characters/FriendAvatar";
import PrivacyPolicy from "../legal/PrivacyPolicy";
import Terms from "../legal/Terms";
import FeedbackPage from "../feedback/FeedbackPage";
import useAppState, { AppContext } from "./useAppState";
import { menu } from "./routing";
import { Brand } from "./AppParts";
import HomePage from "./pages/HomePage";
import CommunityPage from "./pages/CommunityPage";
import MapPage from "./pages/MapPage";
import EveningPage from "./pages/EveningPage";
import RoomArea from "./pages/RoomArea";
import AdminPage from "./pages/AdminPage";
import AppModals from "./pages/AppModals";
import NameGate from "./NameGate";
export default function CommunityApp({ config }: { config: KakaoConfig }) {
  const app = useAppState(config);
  const {
    ambient,
    page,
    selected,
    error,
    setError,
    bootError,
    setBootError,
    notice,
    modal,
    setShowInbox,
    me,
    refreshBoot,
    refreshRoom,
    go,
    openRoom,
    unread,
    titles,
    rideDetail,
    postDetail,
    showMobileBack,
    roomData,
    setBoot,
  } = app;
  return (
    <AppContext.Provider value={app}>
      <div
        className="app live-app"
        data-ambient={ambient.enabled ? "auto" : "default"}
        data-scene={ambient.scene || "default"}
        data-preview={ambient.preview ? "true" : undefined}
        data-period={ambient.period}
        data-weather={ambient.mood || "unknown"}
      >
        <aside className="sidebar">
          <a href="/" className="logo" aria-label="어울렁더울렁 홈">
            <Brand />
          </a>
          <span className="town-label">
            <MapPin size={12} />
            옥천 청년 동네 모임
          </span>
          <nav className="desktop-nav" aria-label="주 메뉴">
            {menu.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={
                  page === id ||
                  (page === "map" && id === "today") ||
                  (page === "room" && id === "evening")
                    ? "active"
                    : ""
                }
                onClick={() => go(id)}
              >
                <Icon size={19} />
                {label}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <a href="/feedback?from=메뉴" className="sidebar-feedback">
              <MessageSquareHeart size={18} aria-hidden="true" />
              의견 보내기
            </a>
            {me && (
              <button onClick={() => setShowInbox(true)} className="sidebar-notify">
                <span className="sidebar-bell">
                  <Bell size={18} />
                  {unread > 0 && <b>{unread > 9 ? "9+" : unread}</b>}
                </span>
                알림
              </button>
            )}
          </div>
          <p className="legal-links sidebar-legal">
            <a href="/terms">이용약관</a> · <a href="/privacy">개인정보 처리방침</a>
          </p>
        </aside>
        <div className="app-body">
          {page !== "today" && (
            <header className="topbar">
              <div className="web-appbar">
                {postDetail ? (
                  // On wide screens the title itself leads back to the feed.
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-inherit"
                    aria-label="커뮤니티 목록으로 돌아가기"
                    onClick={() => go("community")}
                  >
                    <ChevronLeft size={26} aria-hidden="true" />
                    <strong>{titles[page]}</strong>
                  </button>
                ) : (
                  <strong>
                    {page === "chat" && roomData ? roomData.event.title : titles[page]}
                  </strong>
                )}
              </div>
              <div className="native-appbar">
                {showMobileBack && (
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={
                      page === "chat"
                        ? "대기실로 돌아가기"
                        : postDetail
                          ? "커뮤니티 목록으로 돌아가기"
                          : rideDetail
                            ? "함께 귀가 목록으로 돌아가기"
                            : "홈으로 돌아가기"
                    }
                    onClick={() =>
                      page === "chat" && selected
                        ? openRoom(selected, "room")
                        : go(postDetail ? "community" : rideDetail ? "ride" : "today")
                    }
                  >
                    <ChevronLeft size={25} />
                  </button>
                )}
                <strong>{page === "chat" && roomData ? roomData.event.title : titles[page]}</strong>
              </div>
            </header>
          )}
          <WeatherPrecipitation scene={ambient.scene} />
          <main className="main" data-page={page}>
            {page !== "today" && <AmbientWeather value={ambient} />}
            {(error || bootError) && !modal && (
              <div className="live-global-error" role="alert" tabIndex={-1}>
                <p>{error || bootError}</p>
                <button
                  className="text-link"
                  onClick={() => {
                    setError("");
                    setBootError("");
                    void refreshBoot();
                    if (selected) void refreshRoom(selected);
                  }}
                >
                  다시 확인
                </button>
              </div>
            )}
            {notice && (
              <p className="live-notice" role="status">
                <span>{notice}</span>
              </p>
            )}
            <HomePage />
            <CommunityPage />
            <MapPage />
            <EveningPage />
            <RoomArea />

            {page === "privacy" && <PrivacyPolicy />}
            {page === "terms" && <Terms />}
            {page === "feedback" && <FeedbackPage signedIn={!!me} />}
            <AdminPage />
          </main>
        </div>
        <div className={`mobile-dock-area${page === "chat" ? " is-chat" : ""}`}>
          <nav className="mobile-dock" aria-label="모바일 주 메뉴">
            <div className="mobile-dock-tabs">
              {menu
                .filter(({ id }) => id !== "evening")
                .map(({ id, mobile, icon: Icon }) => {
                  const active = page === id || (page === "map" && id === "today");
                  return (
                    <button
                      type="button"
                      key={id}
                      aria-current={active ? "page" : undefined}
                      className={`dock-tab dock-${id}${active ? " active" : ""}`}
                      onClick={() => go(id)}
                    >
                      <Icon size={23} aria-hidden="true" />
                      <span>{mobile}</span>
                    </button>
                  );
                })}
            </div>
            {/* 내 어울렁 lives behind my own character, the round button at the end of the dock. */}
            <button
              type="button"
              aria-label="내 어울렁"
              aria-current={page === "evening" || page === "room" ? "page" : undefined}
              className={`dock-profile${page === "evening" || page === "room" ? " active" : ""}`}
              onClick={() => go("evening")}
            >
              <FriendAvatar
                tone={roomData?.me.persona.avatar || me?.lastPersona?.avatar}
                accessory={roomData?.me.persona.accessory || me?.lastPersona?.accessory}
                look={me?.look}
              />
            </button>
          </nav>
        </div>
        <AppModals />
        {me && !me.displayName && (
          <NameGate
            onSaved={(displayName) =>
              setBoot((b) => (b && b.me ? { ...b, me: { ...b.me, displayName } } : b))
            }
          />
        )}
      </div>
    </AppContext.Provider>
  );
}
