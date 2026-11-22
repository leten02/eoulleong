import CommunityHub from "../../community/CommunityHub";
import { useApp } from "../useAppState";
export default function CommunityPage() {
  const {
    page,
    selected,
    boot,
    loginIntent,
    me,
    refreshBoot,
    go,
    openRoom,
    showModal,
    begin,
    details,
    config,
  } = useApp();
  return (
    <>
      {page === "community" && (
        <CommunityHub
          meetings={(boot?.mine || []).filter(
            (e) =>
              !e.order &&
              !e.isExample &&
              Date.parse(e.startsAt) <= Date.now() &&
              Date.now() - Date.parse(e.startsAt) < 30 * 86400000,
          )}
          coordination={{
            enabled: !!boot?.coordinationEnabled,
            greetingEnabled: !!boot?.greetingEnabled,
            mapsKey: config.mapsKey,
            onAttended: () => {
              void refreshBoot(true);
            },
            onMeeting: (event, joined) => {
              void refreshBoot(true);
              if (joined) openRoom(event.id);
              else details(event);
            },
          }}
          user={me}
          boardEnabled={!!boot?.boardEnabled}
          postId={selected}
          onPost={(id) => go("community", id || undefined)}
          onProposal={() => begin("create")}
          onLogin={() => {
            loginIntent.current = {
              action: "community",
              eventId: selected || undefined,
              expiresAt: Date.now() + 600000,
            };
            showModal("login");
          }}
        />
      )}
    </>
  );
}
