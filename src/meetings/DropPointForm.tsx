import { useState, type FormEvent } from "react";
import { Search, Lock, Check } from "lucide-react";
import { loadSdk } from "../map/kakao-maps-sdk";
import MeetingMap from "../map/MeetingMap";
import { CharacterPrompt } from "../ui/GuidedSheet";
import { HouseArt, StoreArt } from "../ui/Illustrations";
import type { DropPoint } from "../api/community-types";

type Choice = { name: string; address: string; lat: number; lng: number };
const kinds = [
  { id: "public", Art: StoreArt, label: "집 근처", hint: "편의점·아파트 정문" },
  { id: "home", Art: HouseArt, label: "우리 집", hint: "집 앞까지" },
] as const;

// Where I get off on a ride home. Only I see the address; a matched driver sees a pin until arrival.
export default function DropPointForm({
  mapsKey,
  value,
  busy,
  onSave,
  onClear,
}: {
  mapsKey: string;
  value: DropPoint | null | undefined;
  busy: boolean;
  onSave: (data: { kind: "public" | "home"; place: Choice & { id: string } }) => Promise<boolean>;
  onClear: () => Promise<boolean>;
}) {
  const [kind, setKind] = useState<"public" | "home">(value?.kind || "public"),
    [query, setQuery] = useState(""),
    [results, setResults] = useState<Choice[]>([]),
    [picked, setPicked] = useState<Choice | null>(
      value ? { name: value.name, address: value.address, lat: value.lat, lng: value.lng } : null,
    ),
    [consent, setConsent] = useState(!!value),
    [status, setStatus] = useState("");
  async function search() {
    if (!query.trim()) return;
    setStatus("찾는 중…");
    setResults([]);
    try {
      await loadSdk(mapsKey);
      const k = window.kakao.maps;
      const places = () =>
        new Promise<Choice[]>((ok) =>
          new k.services.Places().keywordSearch(query, (data: any[], state: string) =>
            ok(
              state === "OK"
                ? data
                    .slice(0, 5)
                    .map((p) => ({
                      name: p.place_name,
                      address: p.road_address_name || p.address_name,
                      lat: Number(p.y),
                      lng: Number(p.x),
                    }))
                : [],
            ),
          ),
        );
      const addresses = () =>
        new Promise<Choice[]>((ok) =>
          new k.services.Geocoder().addressSearch(query, (data: any[], state: string) =>
            ok(
              state === "OK"
                ? data
                    .slice(0, 5)
                    .map((a) => ({
                      name: a.road_address?.address_name || a.address_name,
                      address: a.address_name,
                      lat: Number(a.y),
                      lng: Number(a.x),
                    }))
                : [],
            ),
          ),
        );
      const found =
        kind === "home"
          ? [...(await addresses()), ...(await places())].slice(0, 5)
          : await places();
      setResults(found);
      setStatus(found.length ? "" : "찾지 못했어요");
    } catch {
      setStatus("검색이 안 돼요. 잠시 뒤 다시 해 주세요");
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!picked || !consent) return;
    await onSave({ kind, place: { id: kind, ...picked } });
  }
  return (
    <form className="drop-point-form" onSubmit={submit}>
      <CharacterPrompt text="어디서 내려 드릴까요?" />
      <div className="drop-kind" role="radiogroup" aria-label="내릴 곳 종류">
        {kinds.map((k) => (
          <button
            type="button"
            key={k.id}
            role="radio"
            aria-checked={kind === k.id}
            onClick={() => {
              setKind(k.id);
              setResults([]);
              setStatus("");
            }}
          >
            <k.Art size={60} />
            <strong>{k.label}</strong>
            <small>{k.hint}</small>
          </button>
        ))}
      </div>
      <label className="drop-search">
        <Search size={19} aria-hidden="true" />
        <span className="sr-only">{kind === "home" ? "집 주소 검색" : "장소 검색"}</span>
        <input
          type="search"
          enterKeyHint="search"
          placeholder={kind === "home" ? "도로명이나 동 이름" : "편의점, 아파트 이름"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void search();
            }
          }}
        />
        {query.trim() && (
          <button type="button" onClick={() => void search()}>
            찾기
          </button>
        )}
      </label>
      {status && (
        <p role="status" className="drop-status">
          {status}
        </p>
      )}
      {results.length > 0 && (
        <div className="drop-results">
          {results.map((r, i) => (
            <button
              type="button"
              key={i}
              onClick={() => {
                setPicked(r);
                setResults([]);
                setQuery("");
              }}
            >
              <strong>{r.name}</strong>
              <span>{r.address}</span>
            </button>
          ))}
        </div>
      )}
      {picked && (
        <div className="drop-picked">
          <MeetingMap
            mapsKey={mapsKey}
            name={picked.name}
            place={{ id: "drop", ...picked }}
            label={kind === "home" ? "우리 집" : "내릴 곳"}
          />
        </div>
      )}
      <p className="drop-privacy">
        <Lock size={15} aria-hidden="true" />
        주소는 나만 봐요 · 운전자에겐 지도 핀만
      </p>
      <label className="drop-consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span aria-hidden="true">
          <Check size={14} />
        </span>
        운전자에게 핀으로 보여줘도 괜찮아요
      </label>
      <button className="btn primary full" disabled={busy || !picked || !consent}>
        {busy
          ? "저장 중…"
          : !picked
            ? "장소를 골라 주세요"
            : !consent
              ? "위에 체크해 주세요"
              : "저장하기"}
      </button>
      <div className="drop-foot">
        {value && (
          <button
            type="button"
            className="text-link drop-clear"
            disabled={busy}
            onClick={() => void onClear()}
          >
            지우기
          </button>
        )}
        <a className="text-link" href="#privacy">
          개인정보 처리방침
        </a>
      </div>
    </form>
  );
}
