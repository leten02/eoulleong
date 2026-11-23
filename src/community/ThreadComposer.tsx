import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { FriendAvatar } from "../characters/FriendAvatar";
import { communityApi } from "../api/community-api";
import { gatheringImage } from "../meetings/planning";
import type { CommunityEvent, CommunityUser, PostCategory } from "../api/community-types";
import { dateText } from "../lib/time";

// Phone photos are shrunk in the browser (max 1280px, JPEG) so uploads stay small and fast.
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  let quality = 0.82,
    blob: Blob | null = null;
  do {
    blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    quality -= 0.12;
  } while (blob && blob.size > 680000 && quality > 0.3);
  if (!blob || blob.size > 700000) throw Error("사진이 너무 커요. 다른 사진을 골라 주세요.");
  const data = await new Promise<string>((r) => {
    const reader = new FileReader();
    reader.onload = () => r(String(reader.result).split(",")[1]);
    reader.readAsDataURL(blob!);
  });
  return { data, width: canvas.width, height: canvas.height, preview: URL.createObjectURL(blob) };
}

// Threads-style: write right in the feed. A photo and a meeting I joined (a short review) are optional.
export default function ThreadComposer({
  user,
  enabled,
  meetings,
  initialRecap,
  onLogin,
  onNeedProfile,
  onPosted,
}: {
  user: CommunityUser | null;
  enabled: boolean;
  meetings: CommunityEvent[];
  initialRecap?: string | null;
  onLogin: () => void;
  onNeedProfile: (category: PostCategory) => void;
  onPosted: (id: string) => void;
}) {
  const [body, setBody] = useState(""),
    [photo, setPhoto] = useState<Awaited<ReturnType<typeof shrink>> | null>(null),
    [recap, setRecap] = useState<string | null>(initialRecap || null),
    [wish, setWish] = useState(false),
    // 밸런스 게임: null = no poll; otherwise the 2–4 choices being typed.
    [choices, setChoices] = useState<string[] | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [open, setOpen] = useState(!!initialRecap);
  const area = useRef<HTMLTextAreaElement>(null),
    file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (initialRecap) {
      setRecap(initialRecap);
      setOpen(true);
      requestAnimationFrame(() => area.current?.focus());
    }
  }, [initialRecap]);
  useEffect(() => {
    const el = area.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 280) + "px";
    }
  }, [body, open]);
  const picked = meetings.find((m) => m.id === recap);
  const persona = user?.lastPersona;
  function focus() {
    if (!user) {
      onLogin();
      return;
    }
    if (!persona?.name) {
      onNeedProfile(wish ? "wish" : "story");
      return;
    }
    setOpen(true);
  }
  async function choose(f?: File) {
    if (!f) return;
    setError("");
    try {
      setPhoto(await shrink(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 읽지 못했어요.");
    }
  }
  const pollOptions = choices?.map((c) => c.trim()).filter(Boolean) || [];
  const pollReady =
    !choices || (pollOptions.length >= 2 && new Set(pollOptions).size === pollOptions.length);
  async function post() {
    const text = body.trim();
    if (!text || busy || !persona || !pollReady) return;
    setBusy(true);
    setError("");
    try {
      const image = photo
        ? await communityApi<{ id: string }>("image.upload", {
            mime: "image/jpeg",
            data: photo.data,
            width: photo.width,
            height: photo.height,
          })
        : null;
      const result = await communityApi<{ id: string }>("board.create", {
        clientId: crypto.randomUUID(),
        category: wish ? "wish" : "story",
        title: "",
        body: text,
        persona: {
          name: persona.name,
          avatar: persona.avatar,
          accessory: persona.accessory || "wave",
          nameMode: "nickname",
          mood: "",
        },
        ...(image ? { imageId: image.id } : {}),
        ...(recap ? { recapOf: recap } : {}),
        ...(choices ? { poll: { options: pollOptions } } : {}),
      });
      setBody("");
      setPhoto(null);
      setRecap(null);
      setWish(false);
      setChoices(null);
      setOpen(false);
      onPosted(result.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "올리지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={`thread-composer${open ? " is-open" : ""}`} aria-label="글쓰기">
      <FriendAvatar
        tone={persona?.avatar || "grape"}
        accessory={persona?.accessory}
        look={user?.look}
      />
      <div className="thread-main">
        {/* My own nickname; before there is one, a direct way to set it. */}
        {!user ? (
          <strong className="text-[#6b6f78]">로그인하고 이야기를 나눠요</strong>
        ) : persona?.name ? (
          <strong>{persona.name}</strong>
        ) : (
          <button
            type="button"
            className="text-link self-start p-0 font-bold"
            onClick={() => onNeedProfile(wish ? "wish" : "story")}
          >
            별명 정하고 쓰기
          </button>
        )}
        <textarea
          ref={area}
          rows={1}
          maxLength={2000}
          disabled={!enabled}
          value={body}
          // Login/nickname sheets open on a real tap or keypress, not on focus: closing a sheet hands
          // focus back to this box, and a focus trigger would reopen the sheet right away.
          onFocus={() => user && persona?.name && setOpen(true)}
          onClick={focus}
          onKeyDown={(e) => {
            if (!user || !persona?.name) {
              e.preventDefault();
              focus();
            }
          }}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            picked
              ? "어떤 시간이었나요? 한 줄이면 충분해요"
              : wish
                ? "같이 주문하고 싶은 걸 적어 주세요"
                : "옥천에서 어떤 이야기를 나눌까요?"
          }
        />
        {photo && (
          <div className="thread-photo">
            <img src={photo.preview} alt="올릴 사진" />
            <button type="button" aria-label="사진 빼기" onClick={() => setPhoto(null)}>
              <X size={16} />
            </button>
          </div>
        )}
        {picked && (
          <div className="thread-recap">
            <img src={gatheringImage(picked)} alt="" />
            <span>
              <small>참여한 모임 후기</small>
              <strong>{picked.title}</strong>
            </span>
            <button type="button" aria-label="모임 빼기" onClick={() => setRecap(null)}>
              <X size={16} />
            </button>
          </div>
        )}
        {open && choices && (
          <div className="mt-2 flex flex-col gap-2" aria-label="투표 선택지">
            {choices.map((choice, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  value={choice}
                  maxLength={20}
                  aria-label={`선택지 ${i + 1}`}
                  placeholder={["예: 짜장", "예: 짬뽕", "선택지 3", "선택지 4"][i]}
                  onChange={(e) =>
                    setChoices(choices.map((c, j) => (j === i ? e.target.value : c)))
                  }
                  className="h-11 min-w-0 flex-1 rounded-control border border-line bg-white px-3 text-[15px]"
                />
                {choices.length > 2 && (
                  <button
                    type="button"
                    aria-label={`선택지 ${i + 1} 빼기`}
                    onClick={() => setChoices(choices.filter((_, j) => j !== i))}
                    className="grid size-9 place-items-center rounded-full text-[#747b85]"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            {choices.length < 4 && (
              <button
                type="button"
                className="text-link self-start p-0"
                onClick={() => setChoices([...choices, ""])}
              >
                선택지 더하기
              </button>
            )}
          </div>
        )}
        {open && (
          <>
            <div className="thread-tools">
              <button type="button" aria-label="사진 넣기" onClick={() => file.current?.click()}>
                <ImagePlus size={20} />
              </button>
              <input
                ref={file}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  void choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {!picked && meetings.length > 0 && (
                <select
                  aria-label="참여한 모임 후기"
                  value=""
                  onChange={(e) => setRecap(e.target.value || null)}
                >
                  <option value="">참여한 모임 후기</option>
                  {meetings.map((m) => (
                    <option key={m.id} value={m.id}>
                      {dateText(m.date)} · {m.title}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                className={`thread-chip${wish ? " is-on" : ""}`}
                aria-pressed={wish}
                onClick={() => setWish((w) => !w)}
              >
                같이 주문하고 싶어요
              </button>
              <button
                type="button"
                className={`thread-chip${choices ? " is-on" : ""}`}
                aria-pressed={!!choices}
                onClick={() => setChoices((c) => (c ? null : ["", ""]))}
              >
                투표
              </button>
              <button
                type="button"
                className="btn primary thread-post"
                disabled={!body.trim() || busy || !pollReady}
                onClick={() => void post()}
              >
                {busy ? "올리는 중…" : "게시"}
              </button>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
