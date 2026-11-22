import { useEffect, useState } from "react";
import {
  Ban,
  Flag,
  Frown,
  Megaphone,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  UserX,
  type LucideIcon,
} from "lucide-react";
import Modal from "../ui/Modal";
import { CharacterPrompt } from "../ui/GuidedSheet";
import { FriendAvatar } from "../characters/FriendAvatar";
import type { AvatarTone } from "../characters/characters";
import type { CharacterAccessory } from "../characters/persona";
import { communityApi } from "../api/community-api";

export type ReportKind = "member" | "message" | "question" | "post" | "meeting";
export type ReportTarget = { kind: ReportKind; targetId: string; name: string };
// Any screen can ask for the report sheet without threading props through.
export function askReport(target: ReportTarget) {
  window.dispatchEvent(new CustomEvent("eoulleong:report", { detail: target }));
}
export function useReportRequests() {
  const [target, setTarget] = useState<ReportTarget | null>(null);
  useEffect(() => {
    const open = (e: Event) => setTarget((e as CustomEvent<ReportTarget>).detail);
    window.addEventListener("eoulleong:report", open);
    return () => window.removeEventListener("eoulleong:report", open);
  }, []);
  return [target, setTarget] as const;
}

const reasons: [string, LucideIcon, string][] = [
  ["abuse", Frown, "불쾌한 말이나 행동"],
  ["unsafe", ShieldAlert, "안전이 걱정돼요"],
  ["noshow", UserX, "약속에 안 나왔어요"],
  ["spam", Megaphone, "광고·도배"],
  ["other", MessageCircle, "다른 이유"],
];
const kindLabel: Record<ReportKind, string> = {
  member: "이웃",
  message: "대화",
  question: "질문",
  post: "글",
  meeting: "모임",
};

export function ReportSheet({
  target,
  onClose,
  onDone,
}: {
  target: ReportTarget;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [reason, setReason] = useState(""),
    [detail, setDetail] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function send() {
    setBusy(true);
    setError("");
    try {
      await communityApi("report.create", {
        kind: target.kind,
        targetId: target.targetId,
        reason,
        detail: detail.trim(),
      });
      onDone("신고를 받았어요. 운영팀이 확인할게요.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      variant="guided"
      title={`${kindLabel[target.kind]} 신고`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <section className="guided-flow">
        <div className="guided-body">
          <CharacterPrompt text="무슨 일이 있었나요?" />
          <p className="report-target">{target.name}</p>
          <div className="report-reasons" role="radiogroup" aria-label="신고 이유">
            {reasons.map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={reason === id}
                onClick={() => setReason(id)}
              >
                <span className="report-icon" aria-hidden="true">
                  <Icon size={19} />
                </span>
                {label}
              </button>
            ))}
          </div>
          <label className="report-detail">
            자세히 · 선택
            <textarea
              maxLength={300}
              rows={3}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="언제, 어떤 일이 있었는지 적어 주면 빨리 확인할 수 있어요."
            />
          </label>
          <p className="report-note">
            <ShieldCheck size={16} />
            상대에게는 누가 신고했는지 알리지 않아요.
          </p>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <footer className="guided-actions">
          <button
            className="btn primary full"
            disabled={!reason || busy}
            onClick={() => void send()}
          >
            {busy ? "보내고 있어요…" : "신고하기"}
          </button>
        </footer>
      </section>
    </Modal>
  );
}

export type MemberTarget = { id: string; name: string; avatar: string; accessory?: string };
export function MemberActions({
  member,
  onClose,
  onDone,
}: {
  member: MemberTarget;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function block() {
    setBusy(true);
    setError("");
    try {
      await communityApi("block.add", { participationId: member.id });
      onDone(`${member.name} 님을 차단했어요. 내 어울렁에서 풀 수 있어요.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={member.name}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="member-actions">
        <FriendAvatar
          tone={member.avatar as AvatarTone}
          accessory={member.accessory as CharacterAccessory}
        />
        {!confirm ? (
          <>
            <button
              type="button"
              onClick={() => {
                onClose();
                requestAnimationFrame(() =>
                  askReport({ kind: "member", targetId: member.id, name: member.name }),
                );
              }}
            >
              <Flag size={18} />
              신고하기
            </button>
            <button type="button" className="is-danger" onClick={() => setConfirm(true)}>
              <Ban size={18} />
              차단하기
            </button>
          </>
        ) : (
          <>
            <p>
              차단하면 {member.name} 님의 대화가 안 보이고, 서로 함께 귀가가 연결되지 않아요.
              상대에게는 알리지 않아요.
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              className="btn primary full"
              disabled={busy}
              onClick={() => void block()}
            >
              {busy ? "차단하고 있어요…" : "차단할게요"}
            </button>
            <button type="button" className="text-link" onClick={() => setConfirm(false)}>
              취소
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

export function BlockedList({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<{ userId: string; name: string }[] | null>(null),
    [error, setError] = useState("");
  const load = () =>
    communityApi<{ blocks: { userId: string; name: string }[] }>("block.list", {})
      .then((r) => setList(r.blocks))
      .catch(() => setError("불러오지 못했어요."));
  useEffect(() => {
    void load();
  }, []);
  return (
    <Modal title="차단한 이웃" onClose={onClose}>
      {error ? (
        <p className="form-error">{error}</p>
      ) : list === null ? (
        <p className="detail-muted">불러오는 중…</p>
      ) : !list.length ? (
        <p className="detail-muted">차단한 이웃이 없어요.</p>
      ) : (
        <ul className="blocked-list">
          {list.map((b) => (
            <li key={b.userId}>
              <span>{b.name}</span>
              <button
                type="button"
                className="btn outlined"
                onClick={async () => {
                  await communityApi("block.remove", { userId: b.userId });
                  void load();
                }}
              >
                차단 풀기
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

type Report = {
  id: string;
  kind: ReportKind;
  reason: string;
  detail: string;
  excerpt: string;
  createdAt: string;
  meeting: string | null;
  targetName: string;
  targetReports: number;
};
const reasonText: Record<string, string> = {
  abuse: "불쾌한 말·행동",
  unsafe: "안전 우려",
  noshow: "노쇼",
  spam: "광고·도배",
  other: "기타",
};
export function AdminReports() {
  const [list, setList] = useState<Report[] | null>(null),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [error, setError] = useState("");
  const load = () =>
    communityApi<{ reports: Report[] }>("admin.reports", {})
      .then((r) => setList(r.reports))
      .catch((e) => setError(e instanceof Error ? e.message : "불러오지 못했어요."));
  useEffect(() => {
    void load();
  }, []);
  return (
    <section className="panel admin-reports">
      <div className="section-title">
        <h2>신고 {list?.length ? <b>{list.length}</b> : null}</h2>
        <button className="text-link" onClick={() => void load()}>
          새로 확인
        </button>
      </div>
      {error && <p className="form-error">{error}</p>}
      {list && !list.length && <p className="detail-muted">처리할 신고가 없어요.</p>}
      {list?.map((r) => (
        <article key={r.id} className="report-card">
          <header>
            <span className={`report-reason reason-${r.reason}`}>{reasonText[r.reason]}</span>
            <strong>{r.targetName}</strong>
            <small>
              {kindLabel[r.kind]}
              {r.meeting ? ` · ${r.meeting}` : ""}
              {r.targetReports > 1 ? ` · 신고 ${r.targetReports}명` : ""}
            </small>
          </header>
          {r.excerpt && <blockquote>{r.excerpt}</blockquote>}
          {r.detail && <p>{r.detail}</p>}
          <div className="report-resolve">
            <input
              aria-label="처리 메모"
              placeholder="처리 메모 (예: 통화로 확인, 경고)"
              value={notes[r.id] || ""}
              onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
            />
            <button
              className="btn outlined"
              onClick={async () => {
                await communityApi("admin.report.resolve", {
                  reportId: r.id,
                  note: notes[r.id] || "",
                });
                void load();
              }}
            >
              처리 완료
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
