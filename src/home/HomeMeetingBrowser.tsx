import { useState } from "react";
import type { CommunityEvent } from "../api/community-types";
import Modal from "../ui/Modal";
import { matchesHomeSearch } from "./home-state";
import { InvitationCard } from "./HomeInvitations";

export type HomeBrowseKind = "all" | "meet" | "program" | "order";

export default function HomeMeetingBrowser({
  events,
  initialKind = "all",
  joinedIds,
  onOpen,
  onClose,
  onPropose,
}: {
  events: CommunityEvent[];
  initialKind?: HomeBrowseKind;
  joinedIds: string[];
  onOpen: (e: CommunityEvent) => void;
  onClose: () => void;
  onPropose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<HomeBrowseKind>(initialKind);
  const matches = events.filter(
    (e) =>
      (kind === "all" ||
        (kind === "order"
          ? !!e.order
          : kind === "program"
            ? !!e.external
            : !e.order && !e.external)) &&
      matchesHomeSearch(query, [e.title, e.activity, e.meetingPoint, e.description, e.hostAlias]),
  );
  return (
    <Modal wide title="같이 할 약속 찾기" onClose={onClose}>
      <div className="home-browser-tools">
        <label>
          어떤 약속을 찾으세요?
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="모임, 장소, 하고 싶은 일"
            maxLength={80}
          />
        </label>
        <label>
          종류
          <select value={kind} onChange={(e) => setKind(e.target.value as HomeBrowseKind)}>
            <option value="all">전체</option>
            <option value="meet">모임</option>
            <option value="program">클래스·행사</option>
            <option value="order">함께 주문</option>
          </select>
        </label>
      </div>
      <p className="home-browser-count" role="status">
        {matches.length ? `${matches.length}개의 약속` : "이 조건에 맞는 약속이 없어요."}
      </p>
      <div className="home-browser-list">
        {matches.map((e) => (
          <InvitationCard
            key={e.id}
            event={e}
            joined={joinedIds.includes(e.id)}
            onOpen={() => {
              onClose();
              onOpen(e);
            }}
          />
        ))}
      </div>
      {!matches.length && (
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            onClose();
            onPropose();
          }}
        >
          포동이랑 모임 제안하기
        </button>
      )}
    </Modal>
  );
}
