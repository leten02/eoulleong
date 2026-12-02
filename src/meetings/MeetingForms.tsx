import { useEffect, useState, type FormEvent } from "react";
import DisabledHint from "../ui/DisabledHint";
import { ArrowRight, Clock, MapPin, Wallet } from "lucide-react";
import MeetingCoverImage from "./MeetingCoverImage";
import "./meeting-experience.css";
import SavedIdentity from "../characters/SavedIdentity";
import SelectField from "../ui/SelectField";
import {
  startingPersona,
  parseParticipationDraft,
  participationDraftKey,
  type ParticipationPersona,
} from "../characters/persona";
import type { CommunityEvent, CommunityUser, ReturnPlan } from "../api/community-types";
import { dateText } from "../lib/time";

const returnAreas = ["대전 동구", "대전 중구", "대전 서구", "대전 유성구", "대전 대덕구", "옥천읍"];

export function LiveParticipation({
  event,
  user,
  onSubmit,
  busy,
}: {
  event: CommunityEvent;
  user: CommunityUser;
  onSubmit: (persona: ParticipationPersona) => Promise<boolean>;
  busy: boolean;
}) {
  const key = participationDraftKey(user.id, event.id);
  const [persona, setPersona] = useState(() => {
    try {
      const saved = parseParticipationDraft(sessionStorage.getItem(key), event.id);
      if (saved) return saved.persona;
    } catch {}
    return startingPersona(user);
  });
  // The first-login name can arrive after this form opened (login → name sheet → join).
  useEffect(() => {
    if (user.displayName)
      setPersona((p) => (p.name.trim() ? p : { ...p, name: user.displayName!, nameMode: "name" }));
  }, [user.displayName]);
  useEffect(() => {
    if (!persona.name.trim()) return;
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          eventId: event.id,
          expiresAt: Date.now() + 1800000,
          persona,
          activity: event.activity,
          choice: "self",
          ride: {},
          demo: false,
        }),
      );
    } catch {}
  }, [key, event.id, event.activity, persona]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !persona.name.trim() || !(await onSubmit(persona))) return;
    try {
      sessionStorage.removeItem(key);
    } catch {}
  }
  // Same guided sheet as the details: Podongi asks, white cards, one button at the bottom.
  return (
    <form className="guided-flow live-join-flow" onSubmit={submit}>
      <div className="guided-body">
        <h3 className="meeting-detail-title">이 시간에 같이 가요</h3>
        <section className="guided-card join-meeting">
          <MeetingCoverImage event={event} />
          <div>
            <strong>{event.title}</strong>
            <span>
              <Clock size={14} />
              {dateText(event.date)} {event.start}
            </span>
            <span>
              <MapPin size={14} />
              {event.meetingPoint}
            </span>
          </div>
        </section>
        <section className="guided-card join-identity">
          <SavedIdentity
            value={persona}
            onChange={setPersona}
            previous={user.lastPersona || undefined}
            nameLabel="모임에서 쓸 별명"
          />
        </section>
        <p className="join-next">참여하면 인사방으로 이어져요.</p>
        {event.cost && (
          <p className="join-cost">
            <Wallet size={16} />
            {event.cost}
          </p>
        )}
      </div>
      <footer className="guided-actions">
        <DisabledHint reason={!busy && !persona.name.trim() && "모임에서 쓸 별명을 적어 주세요."} />
        <button type="submit" disabled={busy || !persona.name.trim()} className="btn primary full">
          {busy ? "참여 중…" : "이 시간에 갈게요"}
          <ArrowRight size={17} />
        </button>
      </footer>
    </form>
  );
}
export function EditReturnPlan({
  event,
  initial,
  busy,
  onSave,
  knownGender = "",
}: {
  event: CommunityEvent;
  initial: ReturnPlan;
  busy: boolean;
  onSave: (p: ReturnPlan) => Promise<boolean>;
  knownGender?: string;
}) {
  const [value, setValue] = useState(knownGender ? { ...initial, gender: knownGender } : initial);
  async function submit(e: FormEvent) {
    e.preventDefault();
    await onSave(value);
  }
  return (
    <form className="profile-form live-return-form" onSubmit={submit}>
      <fieldset className="return-mode">
        <legend>돌아가는 방법</legend>
        {(["passenger", "driver", "self"] as const).map((mode, i) => (
          <button
            key={mode}
            type="button"
            aria-pressed={value.mode === mode}
            onClick={() =>
              setValue({
                ...value,
                mode,
                time: value.time || event.rideTimes[0],
                seats: mode === "driver" ? value.seats || 1 : 0,
              })
            }
          >
            {["차가 필요해요", "빈자리 나눌게요", "따로 갈게요"][i]}
          </button>
        ))}
      </fieldset>
      {value.mode !== "self" && (
        <>
          <label>
            돌아갈 동네
            <SelectField
              name="return-area"
              required
              value={value.area}
              onChange={(e) => setValue({ ...value, area: e.target.value })}
            >
              <option value="">동네를 골라 주세요</option>
              {returnAreas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </SelectField>
          </label>
          <label>
            출발 시간
            <SelectField
              name="return-time"
              value={value.time || event.rideTimes[0]}
              onChange={(e) => setValue({ ...value, time: e.target.value })}
            >
              {event.rideTimes.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </SelectField>
          </label>
          {value.mode === "driver" && (
            <label>
              나눌 빈자리
              <SelectField
                name="return-seats"
                value={value.seats || 1}
                onChange={(e) => setValue({ ...value, seats: Number(e.target.value) })}
              >
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n}자리
                  </option>
                ))}
              </SelectField>
            </label>
          )}
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={value.sameGender}
              onChange={(e) => setValue({ ...value, sameGender: e.target.checked })}
            />
            동성끼리 함께 타고 싶어요
            {knownGender && <small className="checkbox-note">카카오 정보 · {knownGender}</small>}
          </label>
          {value.sameGender && !knownGender && (
            <label>
              성별
              <SelectField
                required
                name="return-gender"
                value={value.gender}
                onChange={(e) => setValue({ ...value, gender: e.target.value })}
              >
                <option value="">선택해 주세요</option>
                <option>여성</option>
                <option>남성</option>
              </SelectField>
            </label>
          )}
        </>
      )}
      <p className="return-pending-note">
        방향·시간·조건을 바꾸면 기존 귀가 제안과 수락을 다시 확인해요.
      </p>
      <button disabled={busy} className="btn primary full">
        {busy ? "저장하고 있어요…" : "귀가 방향 저장"}
      </button>
    </form>
  );
}
