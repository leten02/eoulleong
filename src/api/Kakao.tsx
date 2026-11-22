import { useEffect, useState } from "react";
export type KakaoConfig = {
  loginEnabled: boolean;
  mapsKey: string;
  pushKey?: string;
  previewIdentity?: boolean;
  identityPending?: boolean;
  identityUnavailable?: boolean;
};
export function KakaoAccount({
  config,
  user,
  onBeforeLogin,
}: {
  config: KakaoConfig;
  user: { id: string } | null;
  onBeforeLogin?: () => void;
}) {
  const [error, setError] = useState("");
  function retry() {
    onBeforeLogin?.();
    const url = new URL(location.href);
    url.searchParams.set("auth", "retry");
    location.assign(url.pathname + url.search + url.hash);
  }
  return (
    <section className="kakao-account">
      {user && <strong>카카오 계정 연결됨</strong>}
      {config.identityUnavailable ? (
        <div className="kakao-unavailable">
          <p role="status">로그인 연결을 확인하지 못했어요. 모임은 계속 둘러볼 수 있어요.</p>
          <button type="button" className="btn outlined" onClick={retry}>
            로그인 연결 다시 확인
          </button>
        </div>
      ) : user ? (
        <button
          type="button"
          className="text-link"
          onClick={async () => {
            try {
              const r = await fetch("/api/logout", { method: "POST" });
              if (!r.ok) throw Error();
              history.replaceState(null, "", "/#profile");
              location.reload();
            } catch {
              setError("로그아웃하지 못했어요. 다시 시도해 주세요.");
            }
          }}
        >
          로그아웃
        </button>
      ) : (
        <button
          type="button"
          className="kakao-login"
          disabled={!config.loginEnabled || config.identityPending}
          aria-busy={config.identityPending || undefined}
          onClick={() => {
            onBeforeLogin?.();
            location.assign("/api/kakao-login");
          }}
        >
          <span aria-hidden="true">●</span>
          {config.identityPending
            ? "로그인 연결 확인 중…"
            : config.loginEnabled
              ? config.previewIdentity
                ? "테스트 계정으로 계속"
                : "카카오로 시작하기"
              : "카카오 로그인 · 연결 준비 중"}
        </button>
      )}
      {user && <p>신청 정보는 이 브라우저에만 저장돼요.</p>}
      {error && <p role="alert">{error}</p>}
      <p className="legal-links">
        {!user && "시작하면 "}
        <a href="#terms">이용약관</a>
        {!user ? "과 " : " · "}
        <a href="#privacy">개인정보 처리방침</a>
        {!user && "에 동의하게 돼요."}
      </p>
    </section>
  );
}
export function IdentityApp({
  children,
}: {
  children: (key: string, config: KakaoConfig, user: { id: string } | null) => React.ReactNode;
}) {
  const [value, setValue] = useState<{ config: KakaoConfig; user: { id: string } | null } | null>(
    null,
  );
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    Promise.all([
      fetch("/api/kakao-config", { cache: "no-store", signal: controller.signal }),
      fetch("/api/session", { cache: "no-store", signal: controller.signal }),
    ])
      .then(async (responses) => {
        if (responses.some((r) => !r.ok)) throw Error();
        const [config, session] = await Promise.all(responses.map((r) => r.json()));
        if (alive) setValue({ config, user: session.user });
      })
      .catch(() => {
        if (alive)
          setValue({
            config: { loginEnabled: false, mapsKey: "", identityUnavailable: true },
            user: null,
          });
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      alive = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, []);
  // Authentication availability must not prevent public browsing. No session is invented.
  const current = value || {
    config: { loginEnabled: false, mapsKey: "", identityPending: true },
    user: null,
  };
  return (
    <>
      {children(
        current.user ? "eoulleong-kakao-" + current.user.id : "eoulleong-pilot-v2",
        current.config,
        current.user,
      )}
    </>
  );
}
