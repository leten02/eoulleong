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
  return (
    <div className="community-hub is-feed">
      <CommunityBoard
        coordination={coordination}
        user={user}
        enabled={boardEnabled}
        postId={postId}
        onLogin={onLogin}
        onProposal={onProposal}
        onOpen={onPost}
      />
    </div>
  );
}
