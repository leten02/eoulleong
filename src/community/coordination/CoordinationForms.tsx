import { useEffect, useRef, useState, type FormEvent } from "react";
import SelectField from "../../ui/SelectField";
import { ArrowRight, Plus, X } from "lucide-react";
import { CharacterPrompt, SheetSteps } from "../../ui/GuidedSheet";
import { MeetingPlacePicker } from "../../map/MeetingMap";
import type { BoardPost, PostCoordination, CoordinationSlot } from "../../api/community-types";
import type { PublicPlace } from "../../map/places";
import { activityChoices } from "./activities";
import { nowForInput, timeLabel } from "../../lib/time";
/** "YYYY-MM-DDTHH:MM" in Korea time, `days` from today. */
function kstInput(days: number, time: string) {
  return (
    new Date(Date.now() + days * 86400000 + 9 * 3600000).toISOString().slice(0, 10) + "T" + time
  );
}
function kstWeekday(days: number) {
  return new Date(Date.now() + days * 86400000 + 9 * 3600000).getUTCDay();
}
const pickLabels = {
  lunch: "점심",
  after: "퇴근 직후",
  weekend: "주말",
  today: "오늘 번개",
} as const;
type QuickPick = keyof typeof pickLabels;
/** Two candidate times for a quick pick; later edits stay free-form. */
export function quickSlots(pick: QuickPick): string[] {
  const days = Array.from({ length: 14 }, (_, i) => i + 1);
  if (pick === "weekend")
    return days
      .filter((d) => [0, 6].includes(kstWeekday(d)))
      .slice(0, 2)
      .map((d) => kstInput(d, "14:00"));
  if (pick === "today") {
    const now = new Date(Date.now() + 9 * 3600000);
    const minutes = now.getUTCHours() * 60 + now.getUTCMinutes() + 90;
    const start = Math.ceil(minutes / 30) * 30;
    if (start <= 21 * 60) {
      const hhmm = (m: number) =>
        `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      return [kstInput(0, hhmm(start)), kstInput(0, hhmm(Math.min(start + 60, 22 * 60)))];
    }
    return [kstInput(1, "18:30"), kstInput(1, "19:30")];
  }
  const weekdays = days.filter((d) => ![0, 6].includes(kstWeekday(d))).slice(0, 2);
  return weekdays.map((d) => kstInput(d, pick === "lunch" ? "12:00" : "18:30"));
}
function nextEvening(days: number) {
  const date = new Date(Date.now() + days * 86400000 + 9 * 3600000).toISOString().slice(0, 10);
  return date + "T18:30";
}
type FormProps = {
  busy: boolean;
  error: string;
  onSubmit: (data: Record<string, unknown>) => Promise<boolean>;
};
export function StartCoordination({
  post,
  initialActivity,
  titleFixed = false,
  onBack,
  submitLabel = "가능한 시간 모으기",
  busy,
  error,
  onSubmit,
}: FormProps & {
  post: Pick<BoardPost, "title" | "body">;
  initialActivity?: string;
  titleFixed?: boolean;
  onBack?: () => void;
  submitLabel?: string;
}) {
  const [title, setTitle] = useState(
      post.title.slice(0, 80) || post.body.replace(/\s+/g, " ").slice(0, 40),
    ),
    [activity, setActivity] = useState(
      activityChoices.includes(initialActivity || "") ? initialActivity! : "",
    ),
    [minimum, setMinimum] = useState(2),
    [capacity, setCapacity] = useState(6),
    [duration, setDuration] = useState(90),
    [slots, setSlots] = useState([nextEvening(1), nextEvening(2)]),
    [consent, setConsent] = useState(false),
    [step, setStep] = useState(0);
  const body = useRef<HTMLDivElement>(null),
    heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    body.current?.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  return (
    <form
      className="guided-flow coordination-guided-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (step === 0) {
          setStep(1);
          return;
        }
        await onSubmit({
          title,
          activity,
          minimum,
          capacity,
          duration,
          slots: slots.map((s) => new Date(s + ":00+09:00").toISOString()),
          consent,
        });
      }}
    >
      <SheetSteps current={step} labels={["모임 조건", "가능한 시간", "후보 조율", "장소 확인"]} />
      <div ref={body} className="guided-body profile-form coordination-form">
        <h3 className="sr-only" ref={heading} tabIndex={-1}>
          {step === 0 ? "모임 조건 정하기" : "가능한 시간 고르기"}
        </h3>
        <CharacterPrompt text={step === 0 ? "어떤 모임을 열까요?" : "언제 같이 만날까요?"} />
        {step === 0 ? (
          <>
            {!titleFixed && (
              <label>
                모임 이름
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
            )}
            <label>
              같이 할 일
              <SelectField required value={activity} onChange={(e) => setActivity(e.target.value)}>
                <option value="" disabled>
                  골라 주세요
                </option>
                {activityChoices.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </SelectField>
            </label>
            <div className="coordination-number-row">
              <label>
                최소 인원
                <input
                  type="number"
                  required
                  min={2}
                  max={30}
                  value={minimum}
                  onChange={(e) => setMinimum(Number(e.target.value))}
                />
              </label>
              <label>
                최대 인원
                <input
                  type="number"
                  required
                  min={minimum}
                  max={30}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                />
              </label>
              <label>
                함께할 시간
                <SelectField value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                  {[60, 90, 120].map((m) => (
                    <option key={m} value={m}>
                      {m}분
                    </option>
                  ))}
                </SelectField>
              </label>
            </div>
          </>
        ) : (
          <>
            <fieldset className="coordination-slots">
              <legend>내가 가능한 후보 시간 · 2~5개</legend>
              <div className="coordination-quick" role="group" aria-label="빠르게 고르기">
                {(Object.keys(pickLabels) as QuickPick[]).map((pick) => (
                  <button key={pick} type="button" onClick={() => setSlots(quickSlots(pick))}>
                    {pickLabels[pick]}
                  </button>
                ))}
              </div>
              {slots.map((slot, i) => (
                <div key={i}>
                  <label>
                    <span className="sr-only">후보 시간 {i + 1}</span>
                    <input
                      required
                      type="datetime-local"
                      value={slot}
                      min={nowForInput()}
                      onChange={(e) =>
                        setSlots(slots.map((s, n) => (n === i ? e.target.value : s)))
                      }
                    />
                  </label>
                  {slots.length > 2 && (
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`후보 시간 ${i + 1} 삭제`}
                      onClick={() => setSlots(slots.filter((_, n) => n !== i))}
                    >
                      <X size={17} />
                    </button>
                  )}
                </div>
              ))}
              {slots.length < 5 && (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setSlots([...slots, nextEvening(slots.length + 1)])}
                >
                  <Plus size={16} />
                  시간 추가
                </button>
              )}
            </fieldset>
            <label className="checkbox-row">
              <input
                required
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              나는 위 시간에 참석할 수 있어요. 가능한 시간과 인원 집계로 조율하는 데 동의해요.
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
      </div>
      <footer className="guided-actions">
        <button className="btn primary full" disabled={busy || (step === 1 && !consent)}>
          {busy ? "모집을 열고 있어요…" : step === 0 ? "다음 · 가능한 시간" : submitLabel}
          <ArrowRight size={17} />
        </button>
        {step === 0 && onBack && (
          <button type="button" className="text-link" onClick={onBack}>
            초안 다시 보기
          </button>
        )}
        {step === 1 && (
          <button type="button" className="text-link" disabled={busy} onClick={() => setStep(0)}>
            모임 조건 다시 보기
          </button>
        )}
      </footer>
    </form>
  );
}
export function AvailabilityForm({
  plan,
  busy,
  error,
  onSubmit,
}: FormProps & { plan: PostCoordination }) {
  const normalize = (s: string) => new Date(s).toISOString();
  const [slots, setSlots] = useState(plan.mine.map(normalize)),
    [consent, setConsent] = useState(plan.mine.length > 0);
  const available = plan.slots.filter((s) => Date.parse(s.startsAt) > Date.now());
  // The panel remounts this form with the saved answer, so an unchanged selection means it is already saved.
  const saved =
    plan.mine.length > 0 && [...slots].sort().join() === plan.mine.map(normalize).sort().join();
  return (
    <form
      className="coordination-availability"
      onSubmit={async (e: FormEvent) => {
        e.preventDefault();
        await onSubmit({ slots, consent });
      }}
    >
      <fieldset>
        <legend>내가 가능한 시간</legend>
        {available.map((s) => {
          const key = normalize(s.startsAt),
            selected = slots.includes(key);
          return (
            <label className={"coordination-time" + (selected ? " is-selected" : "")} key={key}>
              <input
                type="checkbox"
                checked={selected}
                disabled={busy}
                onChange={() =>
                  setSlots(selected ? slots.filter((t) => t !== key) : [...slots, key])
                }
              />
              <span>
                {timeLabel(s.startsAt)}
                <small>가능한 사람 {s.count}명</small>
              </span>
            </label>
          );
        })}
      </fieldset>
      {!!slots.length && (
        <label className="checkbox-row">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          선택한 시간을 모임 조율에 사용하는 데 동의해요.
        </label>
      )}
      <p className="coordination-note">참여 의향이에요. 약속 확정 후 참여는 직접 신청해요.</p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {saved && !busy && (
        <p role="status" className="coordination-saved">
          가능한 시간을 남겼어요. 제안자가 시간을 정하면 이 글에서 바로 참여할 수 있어요.
        </p>
      )}
      <button
        className="btn outlined full"
        disabled={busy || saved || (!!slots.length && !consent)}
      >
        {busy
          ? "저장 중…"
          : saved
            ? "가능한 시간 저장됨"
            : slots.length
              ? "가능한 시간 저장"
              : plan.mine.length
                ? "참여 의향 철회"
                : "가능한 시간이 없어요"}
      </button>
    </form>
  );
}
export function ConfirmCoordination({
  plan,
  slot,
  post,
  mapsKey,
  busy,
  error,
  stale,
  onSubmit,
}: FormProps & {
  plan: PostCoordination;
  slot: CoordinationSlot;
  post: BoardPost;
  mapsKey: string;
  stale: boolean;
}) {
  const [place, setPlace] = useState(""),
    [location, setLocation] = useState<PublicPlace | null>(null),
    [cost, setCost] = useState(""),
    [placeChecked, setPlaceChecked] = useState(false),
    [costChecked, setCostChecked] = useState(false);
  return (
    <form
      className="guided-flow coordination-guided-form"
      onSubmit={async (e) => {
        e.preventDefault();
        await onSubmit({
          revision: plan.revision,
          startsAt: slot.startsAt,
          meetingPoint: place,
          meetingLocation: location,
          cost,
          placeChecked,
          costChecked,
          persona: {
            ...post.author,
            name: post.author.name,
            accessory: "wave",
            nameMode: "nickname",
            mood: "",
          },
        });
      }}
    >
      <SheetSteps current={3} labels={["모임 조건", "가능한 시간", "후보 조율", "장소 확인"]} />
      <div className="guided-body profile-form coordination-form">
        <CharacterPrompt text="장소까지 확인하면 약속 완성!" />
        <section className="coordination-confirm-summary">
          <h3>{plan.title}</h3>
          <p>
            {timeLabel(slot.startsAt)} · {plan.duration}분
          </p>
          <p>
            참여 의향 {slot.count}명 · 최대 {plan.capacity}명
          </p>
        </section>
        <label>
          확인한 만날 장소
          <input
            required
            minLength={2}
            maxLength={160}
            value={place}
            onChange={(e) => {
              setPlace(e.target.value);
              setLocation(null);
              setPlaceChecked(false);
            }}
          />
        </label>
        <MeetingPlacePicker
          mapsKey={mapsKey}
          value={location}
          onChange={(p) => {
            setLocation(p);
            setPlace(p.name);
            setPlaceChecked(false);
          }}
        />
        <label>
          비용 안내
          <input
            required
            maxLength={120}
            placeholder="예: 음료 각자 부담"
            value={cost}
            onChange={(e) => {
              setCost(e.target.value);
              setCostChecked(false);
            }}
          />
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            required
            checked={placeChecked}
            onChange={(e) => setPlaceChecked(e.target.checked)}
          />
          이 시간에 실제로 이용할 수 있는 장소인지 확인했어요.
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            required
            checked={costChecked}
            onChange={(e) => setCostChecked(e.target.checked)}
          />
          비용과 이용 조건을 확인했고, 모임지기로 참석해요.
        </label>
        <p className="coordination-note">
          다른 사람은 확정된 약속을 확인한 뒤 직접 참여해요. 예약·결제·귀가는 자동으로 신청되지
          않아요.
        </p>
        {(stale || error) && (
          <p role="alert" className="form-error">
            {stale ? "참여 의향이 바뀌었어요. 창을 닫고 후보를 다시 정리해 주세요." : error}
          </p>
        )}
      </div>
      <footer className="guided-actions">
        <button
          className="btn primary full"
          disabled={busy || stale || !placeChecked || !costChecked}
        >
          {busy ? "확정 중…" : "확인하고 모임 확정"}
          <ArrowRight size={17} />
        </button>
      </footer>
    </form>
  );
}

export function ExtraTimeForm({ busy, error, onSubmit }: FormProps) {
  const [startsAt, setStartsAt] = useState(nextEvening(3)),
    [consent, setConsent] = useState(false);
  return (
    <form
      className="profile-form"
      onSubmit={async (e) => {
        e.preventDefault();
        await onSubmit({
          startsAt: new Date(startsAt + ":00+09:00").toISOString(),
          consent,
        });
      }}
    >
      <label>
        추가할 후보 시간
        <input
          type="datetime-local"
          required
          min={nowForInput()}
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
        />
      </label>
      <label className="checkbox-row">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        나도 이 시간에 참석할 수 있어요.
      </label>
      <p className="coordination-note">기존 응답은 그대로 두고 새 시간에 대한 의향을 더 모아요.</p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <button className="btn primary full" disabled={busy || !consent}>
        {busy ? "추가 중…" : "시간 추가하기"}
      </button>
    </form>
  );
}
