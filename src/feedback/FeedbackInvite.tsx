import { ArrowRight } from "lucide-react";
import { FriendAvatar } from "../characters/FriendAvatar";
import "./feedback.css";

export const feedbackSentKey = "eoulleong-feedback-sent";
/** Hidden for two weeks after someone sends feedback, so it asks again later without nagging. */
function recentlySent() {
  try {
    return Date.now() - Number(localStorage.getItem(feedbackSentKey) || 0) < 14 * 86400000;
  } catch {
    return false;
  }
}

/** Home card while the service is being tested with real users: one line, one link. */
export default function FeedbackInvite({ from }: { from: string }) {
  if (recentlySent()) return null;
  return (
    <a className="feedback-invite" href={`/feedback?from=${encodeURIComponent(from)}`}>
      <FriendAvatar tone="apricot" accessory="wave" />
      <span>
        <b>어울렁, 써 보니 어때요?</b>
        <small>불편한 점도, 있었으면 하는 것도 한 줄이면 충분해요.</small>
      </span>
      <em>
        의견 보내기 <ArrowRight size={15} aria-hidden="true" />
      </em>
    </a>
  );
}
