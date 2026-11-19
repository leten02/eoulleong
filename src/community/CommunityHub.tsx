import { useEffect, useState } from "react";
import CommunityBoard from "./CommunityBoard";
import type { CommunityUser, CoordinationAccess } from "../api/community-types";
import "./community-hub.css";

type Props = {
  coordination: CoordinationAccess;
  user: CommunityUser | null;
  boardEnabled: boolean;
  postId: string | null;
  onPost: (id: string | null) => void;
  onLogin: () => void;
  onProposal: () => void;
};

export default function CommunityHub({
  coordination,
  user,
  boardEnabled,
  postId,
  onPost,
  onLogin,
  onProposal,
}: Props) {
  const [tab, setTab] = useState<"feed" | "policy">(() => {
    try {
      return sessionStorage.getItem("eoulleong-community-view-v2") === "policy"
        ? "policy"
        : "feed";
    } catch {
      return "feed";
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem("eoulleong-community-view-v2", tab);
    } catch {}
  }, [tab]);
  return (
    <div className="community-hub is-feed">
      <div
        className="community-hub-tabs is-board-tabs"
        aria-label="커뮤니티 보기"
      >
        {(["feed", "policy"] as const).map((value, i) => (
          <button
            key={value}
            aria-pressed={tab === value}
            onClick={() => {
              if (postId) onPost(null);
              setTab(value);
            }}
          >
            {["이야기", "청년 정책"][i]}
          </button>
        ))}
      </div>
      <CommunityBoard
        coordination={coordination}
        user={user}
        enabled={boardEnabled}
        policyOnly={tab === "policy"}
        postId={postId}
        onLogin={onLogin}
        onProposal={onProposal}
        onOpen={onPost}
      />
    </div>
  );
}
