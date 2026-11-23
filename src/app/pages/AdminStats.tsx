import { useEffect, useState } from "react";
import { communityApi } from "../../api/community-api";
import { FriendAvatar } from "../../characters/FriendAvatar";
import type { AvatarTone } from "../../characters/characters";
import { relativeTime } from "../../lib/time";

type Stats = {
  members: { total: number; today: number; week: number; activeWeek: number };
  week: { posts: number; comments: number; meetings: number; orders: number; joins: number };
  recent: {
    id: string;
    name: string;
    avatar: string;
    joinedAt: string;
    lastSeen: string;
    verified: boolean;
  }[];
};

// Operator-only overview: the server refuses anyone not listed in ADMIN_KAKAO_IDS.
export default function AdminStats() {
  const [stats, setStats] = useState<Stats | null>(null),
    [error, setError] = useState("");
  const load = () =>
    communityApi<Stats>("admin.stats")
      .then((s) => {
        setStats(s);
        setError("");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "불러오지 못했어요."));
  useEffect(() => {
    void load();
  }, []);
  const tones = ["grape", "apricot", "sage"];
  return (
    <section className="panel admin-stats">
      <div className="section-title">
        <h2>회원 현황</h2>
        <button className="text-link" onClick={() => void load()}>
          새로 확인
        </button>
      </div>
      {error && <p className="form-error">{error}</p>}
      {stats && (
        <>
          <dl className="admin-numbers">
            {[
              ["전체 회원", stats.members.total],
              ["오늘 가입", stats.members.today],
              ["7일 가입", stats.members.week],
              ["7일 접속", stats.members.activeWeek],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h3>최근 7일 활동</h3>
          <dl className="admin-numbers small">
            {[
              ["새 글", stats.week.posts],
              ["댓글", stats.week.comments],
              ["새 모임", stats.week.meetings],
              ["함께 주문", stats.week.orders],
              ["모임 참여", stats.week.joins],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h3>최근 가입한 사람</h3>
          {stats.recent.length ? (
            <ul className="admin-members">
              {stats.recent.map((m) => (
                <li key={m.id}>
                  <FriendAvatar
                    tone={(tones.includes(m.avatar) ? m.avatar : "grape") as AvatarTone}
                  />
                  <div>
                    <strong>
                      {m.name}
                      {m.verified && <span className="admin-badge">직장 인증</span>}
                    </strong>
                    <small>
                      가입 {relativeTime(m.joinedAt)} · 마지막 접속 {relativeTime(m.lastSeen)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="detail-muted">아직 가입한 사람이 없어요.</p>
          )}
        </>
      )}
    </section>
  );
}
