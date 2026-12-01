import { useEffect, useMemo, useState } from "react";
import { communityApi } from "../../api/community-api";
import "./admin-trends.css";

type Day = {
  day: string;
  visitors: number;
  signups: number;
  joins: number;
  posts: number;
  meetings: number;
};
type Trends = {
  since: string | null;
  days: Day[];
  uniqueVisitors?: { now: number; before: number };
};
type Metric = "visitors" | "signups" | "joins" | "posts";
const metrics: { id: Metric; label: string }[] = [
  { id: "visitors", label: "순 방문자" },
  { id: "signups", label: "가입" },
  { id: "joins", label: "모임 참여" },
  { id: "posts", label: "새 글" },
];
const W = 900,
  H = 260,
  PAD = { l: 40, r: 16, t: 16, b: 28 };
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/**
 * Admin trend, the way analytics tools show it: pick a range and a metric, read the period total
 * against the previous period, and follow the daily line (previous period dashed behind it).
 * Totals only; nothing here is per person.
 */
export default function AdminTrends() {
  const [range, setRange] = useState<7 | 30 | 90>(30),
    [metric, setMetric] = useState<Metric>("visitors"),
    [data, setData] = useState<Trends | null>(null),
    [hover, setHover] = useState<number | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    setData(null);
    communityApi<Trends>("admin.trends", { days: range })
      .then((r) => {
        setData(r);
        setError("");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "불러오지 못했어요."));
  }, [range]);
  const view = useMemo(() => {
    if (!data) return null;
    const previous = data.days.slice(0, range),
      current = data.days.slice(range);
    const sum = (rows: Day[], m: Metric) => rows.reduce((n, r) => n + r[m], 0);
    const totals = Object.fromEntries(
      metrics.map((m) => [m.id, { now: sum(current, m.id), before: sum(previous, m.id) }]),
    ) as Record<Metric, { now: number; before: number }>;
    // Visitors: different people in the period (the daily line still shows people per day).
    if (data.uniqueVisitors) totals.visitors = data.uniqueVisitors;
    const values = current.map((r) => r[metric]),
      past = previous.map((r) => r[metric]);
    const max = Math.max(1, ...values, ...past);
    const top = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
    const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / Math.max(1, current.length - 1);
    const y = (v: number) => PAD.t + (1 - v / top) * (H - PAD.t - PAD.b);
    const path = (vs: number[]) => vs.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
    return { current, previous, totals, values, past, top, x, y, path };
  }, [data, range, metric]);
  const change = (now: number, before: number) => {
    if (!before) return now ? "새로 생김" : "변화 없음";
    const p = Math.round(((now - before) / before) * 100);
    return `${p > 0 ? "▲" : p < 0 ? "▼" : ""} ${Math.abs(p)}%`;
  };
  return (
    <section className="panel admin-trends">
      <div className="section-title">
        <h2>사용자 추세</h2>
        <div className="admin-range" role="group" aria-label="기간">
          {([7, 30, 90] as const).map((d) => (
            <button key={d} aria-pressed={range === d} onClick={() => setRange(d)}>
              {d}일
            </button>
          ))}
        </div>
      </div>
      {error && <p className="form-error">{error}</p>}
      {!view ? (
        !error && <p className="detail-muted">불러오는 중…</p>
      ) : (
        <>
          <div className="trend-cards" role="tablist" aria-label="지표">
            {metrics.map((m) => {
              const t = view.totals[m.id];
              return (
                <button
                  key={m.id}
                  role="tab"
                  aria-selected={metric === m.id}
                  className="trend-card"
                  onClick={() => setMetric(m.id)}
                >
                  <span>{m.label}</span>
                  <b>{t.now.toLocaleString()}</b>
                  <small className={t.now >= t.before ? "up" : "down"}>
                    {change(t.now, t.before)} <em>이전 {range}일 대비</em>
                  </small>
                </button>
              );
            })}
          </div>
          <div className="trend-chart" onMouseLeave={() => setHover(null)}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label={`${metrics.find((m) => m.id === metric)!.label} 일별 추세`}
            >
              {[0, 0.5, 1].map((f) => (
                <g key={f}>
                  <line
                    className="grid"
                    x1={PAD.l}
                    x2={W - PAD.r}
                    y1={view.y(view.top * f)}
                    y2={view.y(view.top * f)}
                  />
                  <text
                    className="axis"
                    x={PAD.l - 8}
                    y={view.y(view.top * f) + 4}
                    textAnchor="end"
                  >
                    {Math.round(view.top * f)}
                  </text>
                </g>
              ))}
              {view.current.map((r, i) =>
                i % Math.ceil(view.current.length / 6) === 0 || i === view.current.length - 1 ? (
                  <text key={r.day} className="axis" x={view.x(i)} y={H - 8} textAnchor="middle">
                    {md(r.day)}
                  </text>
                ) : null,
              )}
              <path className="past" d={view.path(view.past)} />
              <path
                className="area"
                d={`${view.path(view.values)}L${view.x(view.values.length - 1)},${view.y(0)}L${view.x(0)},${view.y(0)}Z`}
              />
              <path className="line" d={view.path(view.values)} />
              {hover !== null && (
                <g>
                  <line
                    className="cross"
                    x1={view.x(hover)}
                    x2={view.x(hover)}
                    y1={PAD.t}
                    y2={view.y(0)}
                  />
                  <circle
                    className="dot"
                    cx={view.x(hover)}
                    cy={view.y(view.values[hover])}
                    r={5}
                  />
                </g>
              )}
              {view.current.map((r, i) => (
                <rect
                  key={r.day}
                  className="hit"
                  x={view.x(i) - (W - PAD.l - PAD.r) / view.current.length / 2}
                  y={PAD.t}
                  width={(W - PAD.l - PAD.r) / view.current.length}
                  height={H - PAD.t - PAD.b}
                  onMouseEnter={() => setHover(i)}
                />
              ))}
            </svg>
            {hover !== null && (
              <div className="trend-tip" style={{ left: `${(view.x(hover) / W) * 100}%` }}>
                <strong>{md(view.current[hover].day)}</strong>
                <span>
                  {metrics.find((m) => m.id === metric)!.label} {view.values[hover]}
                </span>
                <small>
                  {range}일 전 {view.past[hover] ?? 0}
                </small>
              </div>
            )}
          </div>
          <div className="trend-legend">
            <span className="now">최근 {range}일</span>
            <span className="before">이전 {range}일</span>
            {metric === "visitors" && data?.since && (
              <small>
                일별 방문 기록은 12월 1일부터 쌓여요. 그 전은 가입일·마지막 접속일만 있어요.
              </small>
            )}
          </div>
        </>
      )}
    </section>
  );
}
