import { useState } from "react";
import { CalendarDays } from "lucide-react";

const kstDay = (offset: number) =>
  new Date(Date.now() + 9 * 3600000 + offset * 86400000).toISOString().slice(0, 10);

// Host-only card in a "date later" order room: once people have gathered, set the real pick-up time.
export default function OrderSchedule({
  busy,
  onSave,
}: {
  busy: boolean;
  onSave: (startsAt: string, endsAt: string) => Promise<boolean>;
}) {
  const [date, setDate] = useState(kstDay(3)),
    [start, setStart] = useState("19:00"),
    [end, setEnd] = useState("20:00");
  const startsAt = `${date}T${start}:00+09:00`,
    endsAt = `${date}T${end}:00+09:00`;
  const valid =
    Date.parse(startsAt) > Date.now() + 3600000 && Date.parse(endsAt) > Date.parse(startsAt);
  return (
    <form
      className="order-schedule"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) void onSave(startsAt, endsAt);
      }}
    >
      <strong>
        <CalendarDays size={18} />
        받는 날짜 정하기
      </strong>
      <div className="order-schedule-fields">
        <label>
          <span className="sr-only">날짜</span>
          <input
            type="date"
            min={kstDay(0)}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </label>
        <label>
          <span className="sr-only">시작</span>
          <input
            type="time"
            step={600}
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
          />
        </label>
        <i aria-hidden="true">~</i>
        <label>
          <span className="sr-only">끝</span>
          <input
            type="time"
            step={600}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            required
          />
        </label>
      </div>
      <button className="btn primary full" disabled={busy || !valid}>
        {busy ? "저장하고 있어요…" : "이 날짜로 정하기"}
      </button>
    </form>
  );
}
