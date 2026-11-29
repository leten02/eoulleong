import { useState } from "react";
import { MessageCircle, ArrowUpRight } from "lucide-react";
import type { BoardPost } from "../api/community-types";
import { FriendAvatar } from "../characters/FriendAvatar";
import { policyFits, weeklyQuestionPrefix, type PolicyFit } from "./home-feed";

export function HomeFeedState({
  loading,
  error,
  empty,
  onRetry,
}: {
  loading: boolean;
  error: string;
  empty: boolean;
  onRetry: () => void;
}) {
  if (error)
    return (
      <div className="home-feed-state" role="alert">
        <p>{error}</p>
        <button type="button" className="text-link" onClick={onRetry}>
          다시 불러오기
        </button>
      </div>
    );
  if (loading)
    return (
      <p className="home-feed-state" role="status">
        동네 소식을 불러오고 있어요…
      </p>
    );
  return empty ? <p className="home-feed-state">아직 올라온 소식이 없어요.</p> : null;
}

const fitKey = "eoulleong-policy-fit";
function savedFit(): PolicyFit {
  try {
    const v = JSON.parse(localStorage.getItem(fitKey) || "null");
    return {
      age: Number.isInteger(v?.age) ? v.age : null,
      home: ["okcheon", "daejeon", "other"].includes(v?.home) ? v.home : null,
    };
  } catch {
    return { age: null, home: null };
  }
}
const homes: { id: NonNullable<PolicyFit["home"]>; label: string }[] = [
  { id: "okcheon", label: "옥천에 살아요" },
  { id: "daejeon", label: "대전에서 와요" },
  { id: "other", label: "그 외 지역" },
];

export default function HomeNeighborhood({
  question,
  news,
  loadingNews,
  newsError,
  onRetry,
  onPost,
}: {
  question: BoardPost | null;
  news: BoardPost[];
  loadingNews: boolean;
  newsError: string;
  onRetry: () => void;
  onPost: (id: string) => void;
}) {
  // Kept only in this browser: age and where you live never leave the device.
  const [fit, setFit] = useState<PolicyFit>(savedFit);
  const [editing, setEditing] = useState(false);
  const save = (next: PolicyFit) => {
    setFit(next);
    try {
      localStorage.setItem(fitKey, JSON.stringify(next));
    } catch {}
  };
  const personal = fit.age != null || fit.home != null;
  const policies = news.filter((p) => policyFits(p, fit)).slice(0, 2);
  return (
    <div className="home-neighborhood">
      {question && (
        <section className="home-question rounded-card" aria-labelledby="home-question-title">
          <span className="home-question-art" aria-hidden="true">
            <FriendAvatar tone="grape" accessory="wave" />
          </span>
          <div>
            <p className="home-kicker">포동이의 이번 주 질문</p>
            <h2 id="home-question-title">
              {question.title.slice(weeklyQuestionPrefix.length).trim()}
            </h2>
            <button type="button" className="btn primary" onClick={() => onPost(question.id)}>
              한 줄 답하기
              {question.commentCount > 0 && (
                <span className="home-question-count">
                  <MessageCircle size={14} />
                  {question.commentCount}
                </span>
              )}
            </button>
          </div>
        </section>
      )}
      <section aria-labelledby="home-news-title">
        <div className="home-section-heading">
          <h2 id="home-news-title">{personal ? "나한테 맞는 정책" : "옥천 청년 정책"}</h2>
          <button type="button" className="text-link" onClick={() => setEditing((v) => !v)}>
            {personal ? "조건 바꾸기" : "나한테 맞게 보기"}
          </button>
        </div>
        {editing && (
          <div className="home-fit" role="group" aria-label="정책 맞춤 조건">
            <label>
              <span>만 나이</span>
              <input
                type="number"
                inputMode="numeric"
                min={15}
                max={60}
                value={fit.age ?? ""}
                onChange={(e) =>
                  save({ ...fit, age: e.target.value ? Math.round(+e.target.value) : null })
                }
              />
            </label>
            <div className="home-fit-homes">
              {homes.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={fit.home === h.id}
                  onClick={() => save({ ...fit, home: fit.home === h.id ? null : h.id })}
                >
                  {h.label}
                </button>
              ))}
            </div>
            <small>이 브라우저에만 저장돼요. 실제 대상 여부는 공식 원문에서 확인해 주세요.</small>
          </div>
        )}
        <HomeFeedState
          loading={loadingNews && !news.length}
          error={newsError}
          empty={!news.length}
          onRetry={onRetry}
        />
        {!!news.length && !policies.length && (
          <p className="home-feed-state">조건에 맞는 정책이 지금은 없어요.</p>
        )}
        <div className="home-news-list">
          {policies.map((post) => (
            <article key={post.id} className="home-news-card rounded-card">
              <button type="button" className="home-news-open" onClick={() => onPost(post.id)}>
                <span className="home-news-art">
                  <FriendAvatar tone="grape" accessory="staff" />
                </span>
                <span>
                  <small>
                    {post.policy?.deadline
                      ? `${post.policy.deadline}까지 신청`
                      : "운영팀이 전하는 정책·공간 안내"}
                  </small>
                  <strong>{post.title}</strong>
                  <span>{post.policy?.eligibility}</span>
                  <em>대상·공식 원문 확인 ↗</em>
                </span>
                <ArrowUpRight size={17} />
              </button>
            </article>
          ))}
        </div>
        <a className="home-more text-link" href="/community?view=policy">
          청년 정책 모두 보기 ↗
        </a>
      </section>
    </div>
  );
}
