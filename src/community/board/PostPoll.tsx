import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { communityApi } from "../../api/community-api";
import type { PostPoll as Poll } from "../../api/community-types";
import { timeLabel } from "../../lib/time";
import { errorText } from "./shared";

// 포동이의 밸런스 게임: tap one choice to vote, then the split shows. Tapping another choice changes the vote.
// A poll tied to an open meeting ends with a way to try the answer in person.
export default function PostPoll({
  postId,
  poll,
  signedIn,
  onLogin,
  onChange,
}: {
  postId: string;
  poll: Poll;
  signedIn: boolean;
  onLogin: () => void;
  onChange: (poll: Poll) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const voted = poll.mine !== null;
  async function vote(choice: number) {
    if (!signedIn) {
      onLogin();
      return;
    }
    if (busy || choice === poll.mine) return;
    setBusy(true);
    setError("");
    try {
      onChange(await communityApi<Poll>("board.vote", { postId, choice }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const meeting = poll.meeting;
  return (
    <div className="post-poll mt-3 flex flex-col gap-2" aria-busy={busy || undefined}>
      {poll.options.map((option, i) => {
        const share = poll.total ? Math.round((option.count / poll.total) * 100) : 0;
        const mine = poll.mine === i;
        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={mine}
            disabled={busy}
            onClick={() => void vote(i)}
            className={`relative flex min-h-12 items-center overflow-hidden rounded-control border px-4 text-left text-[15px] font-semibold text-ink ${
              mine ? "border-primary" : "border-line"
            } bg-white`}
          >
            {voted && (
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 transition-[width] duration-300 ${
                  mine ? "bg-grape-100" : "bg-[#f1f2f4]"
                }`}
                style={{ width: share + "%" }}
              />
            )}
            <span className="relative flex flex-1 items-center gap-1.5">
              {mine && <Check size={16} strokeWidth={3} className="text-primary" />}
              {option.label}
            </span>
            {voted && <span className="relative text-[14px] text-[#5b5f68]">{share}%</span>}
          </button>
        );
      })}
      <p className="m-0 text-[13px] text-[#747b85]">
        {poll.total ? `${poll.total}명이 골랐어요` : "아직 아무도 안 골랐어요"}
        {voted ? " · 다른 쪽을 누르면 바꿀 수 있어요" : signedIn ? "" : " · 로그인하고 골라 봐요"}
      </p>
      {error && (
        <p className="m-0 text-[13px] text-[#c0392b]" role="alert">
          {error}
        </p>
      )}
      {meeting && (
        <a
          href={"/meet/" + meeting.id}
          className="mt-1 flex items-center gap-3 rounded-control bg-grape-100 px-4 py-3 text-ink no-underline"
        >
          <span className="flex flex-1 flex-col">
            <strong className="text-[15px]">직접 해 보고 정해요</strong>
            <small className="text-[13px] break-keep text-[#5b5f68]">
              {timeLabel(meeting.startsAt)} · {meeting.count}/{meeting.capacity}명
            </small>
            <small className="text-[13px] break-keep text-[#5b5f68]">{meeting.place}</small>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-[14px] font-semibold text-primary">
            참여하기
            <ArrowRight size={16} />
          </span>
        </a>
      )}
    </div>
  );
}
