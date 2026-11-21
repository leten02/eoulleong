import CommunityBoard from "./CommunityBoard";
import type { CommunityEvent, CommunityUser, CoordinationAccess } from "../api/community-types";
import "./community-hub.css";

type Props = {
  coordination: CoordinationAccess;
  user: CommunityUser | null;
  boardEnabled: boolean;
  postId: string | null;
  onPost: (id: string | null) => void;
  onLogin: () => void;
  onProposal: () => void;
  meetings?: CommunityEvent[];
};

export default function CommunityHub({
  coordination,
  user,
  boardEnabled,
  postId,
  onPost,
  onLogin,
  onProposal,
  meetings,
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
        meetings={meetings}
      />
    </div>
  );
}
