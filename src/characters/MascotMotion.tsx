import "./mascot-motions.css";
export type MascotAction =
  "wave" | "walk" | "cheer" | "meal" | "wait" | "rest" | "together" | "write" | "home";
export const mascotActions: readonly { id: MascotAction; label: string; use: string }[] = [
  { id: "wave", label: "반가워요", use: "첫 인사 · 대기실 입장" },
  { id: "walk", label: "만나러 가는 중", use: "모임 장소로 이동" },
  { id: "cheer", label: "야호, 같이 어울렁!", use: "참여 완료 · 귀가 연결 완료" },
  { id: "meal", label: "같이 밥 한 끼", use: "식사 모임" },
  { id: "wait", label: "이웃을 기다려요", use: "참여자 모집 · 대화 준비" },
  { id: "rest", label: "심심해…", use: "모임이 없는 날" },
  { id: "together", label: "같이 집에 가요", use: "함께 귀가" },
  { id: "write", label: "하고 싶은 걸 적어요", use: "글쓰기 · 사람 모아보기" },
  { id: "home", label: "손잡고 같이 가요", use: "함께 귀가 소개" },
];
export default function MascotMotion({
  action = "wave",
  paused = false,
  className = "",
}: {
  action?: MascotAction;
  paused?: boolean;
  className?: string;
}) {
  const info = mascotActions.find((m) => m.id === action)!;
  const sprite = ["wave", "walk", "cheer", "meal", "write", "home"].includes(action);
  return (
    <span
      className={`mascot-motion motion-${action} ${className}`}
      role="img"
      aria-label={info.label}
      data-paused={paused || undefined}
    >
      {sprite ? (
        <span className="mascot-sprite" />
      ) : action === "together" ? (
        <span className="mascot-pair">
          <img src="/characters/eoulleong.png" alt="" />
          <img src="/characters/sage.png" alt="" />
        </span>
      ) : (
        <img
          className="mascot-still"
          src={
            action === "rest" ? "/characters/eoulleong-resting.png" : "/characters/eoulleong.png"
          }
          alt=""
        />
      )}
    </span>
  );
}
