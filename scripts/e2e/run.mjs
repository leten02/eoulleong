// End-to-end check of the main flows with four test accounts on an isolated local database.
// Usage: pnpm e2e  (options: --no-build to reuse dist/, --keep to leave the preview server running)
// Needs: local Postgres (E2E_PG, default postgres://orders_test@127.0.0.1:55439) and gstack browse (BROWSE_BIN).
import {
  prepare,
  fixtures,
  browse,
  js,
  login,
  open,
  shot,
  waitFor,
  click,
  fill,
  text,
  check,
  scenario,
  results,
  overflowScript,
  OUT,
  U,
} from "./lib.mjs";

const args = process.argv.slice(2);
const env = await prepare({ build: !args.includes("--no-build") });
const id = await fixtures();
browse("viewport", "390x844");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bell = (sel) => `document.querySelector('${sel} b')?.textContent||'0'`;
const inbox = async (sel = ".notify-bell") => {
  click(sel);
  return waitFor(text(".notify-list"), "요");
};
const closeSheet = () => js("document.querySelector('dialog[open] .icon-btn')?.click()");

await scenario("S1 홈 둘러보기", async () => {
  await login("guest");
  await open("today");
  check(
    "종류 동그라미 7개",
    await waitFor("document.querySelectorAll('.discover-kinds button').length", "7", {
      exact: true,
    }),
    "7",
    { exact: true },
  );
  click(".discover-kinds button", "운동");
  check(
    "운동만 보기",
    await waitFor(
      "[...document.querySelectorAll('.hot-card strong,.schedule-list strong')].map(e=>e.textContent).join('|')",
      "배드민턴",
    ),
    "배드민턴",
  );
  click(".discover-kinds button", "커피");
  check("빈 종류 안내", await waitFor(text(".schedule-empty"), "내가 먼저 열기"), "내가 먼저 열기");
  shot("s1-home");
});

await scenario("S2 상세 → 질문 → 참여", async () => {
  click(".discover-kinds button", "운동");
  click(".hot-card,.schedule-list button", "배드민턴");
  check("상세: 주최 배지", await waitFor(text("dialog[open] .detail-faces"), "주최"), "주최");
  check(
    "상세: 정보 칩",
    await waitFor(text("dialog[open] .meeting-chips"), "옥천체육센터"),
    "옥천체육센터",
  );
  fill("dialog[open] .q-form input", "처음인데 라켓 없어도 돼요?");
  click("dialog[open] .q-form button");
  check(
    "질문 등록",
    await waitFor(text("dialog[open] .detail-questions"), "라켓 없어도"),
    "라켓 없어도",
  );
  click("dialog[open] .guided-actions button", "참여");
  await waitFor("document.querySelector('dialog[open] .live-join-flow')?'y':''", "y");
  // 동동 already has a saved identity from the fixtures; type a name only when the field is shown.
  if (js(`document.querySelector('dialog[open] input[placeholder^="예: 느긋"]')?'y':''`) === "y")
    fill('dialog[open] input[placeholder^="예: 느긋"]', "동동");
  click("dialog[open] button", "참여하고 대기실로");
  check("참여 후 대기실", await waitFor("location.pathname", "/room/" + id.ex), "/room/" + id.ex, {
    exact: true,
  });
  check("대기실에 내가 보임", await waitFor(text(".live-member-scene"), "동동"), "동동");
  shot("s2-room");
});

await scenario("S3 모임지기 알림 → 답변", async () => {
  await login("other");
  await open("today");
  check(
    "종 숫자 = 2 (참여 + 질문)",
    await waitFor(bell(".notify-bell"), "2", { exact: true }),
    "2",
    { exact: true },
  );
  const list = await inbox();
  check("참여 알림", list, "동동 님이 참여했어요");
  check("질문 알림", list, "새 질문이 왔어요");
  shot("s3-inbox");
  click(".notify-list button", "새 질문");
  check(
    "알림 누르면 대기실",
    await waitFor("location.pathname", "/room/" + id.ex),
    "/room/" + id.ex,
    {
      exact: true,
    },
  );
  await waitFor("document.querySelector('.a-form input')?'y':''", "y");
  fill(".a-form input", "네! 라켓 빌려 드려요");
  click(".a-form button");
  check("답변 표시", await waitFor(text(".detail-questions"), "빌려 드려요"), "빌려 드려요");
  await open("chat/" + id.ex);
  await waitFor("document.querySelector('#kchat-text')?'y':''", "y");
  fill("#kchat-text", "내일 7시 반에 봬요!");
  click(".kchat-send");
  check(
    "대화방에서 보내기 (내 말풍선)",
    await waitFor(text(".kchat-row.is-mine"), "7시 반에 봬요"),
    "7시 반에 봬요",
  );
});

await scenario("S4 질문자 답변 알림", async () => {
  await login("guest");
  await open("evening");
  check("내 어울렁 종 숫자 = 1", await waitFor(bell(".my-bell"), "1", { exact: true }), "1", {
    exact: true,
  });
  check("답변 알림", await inbox(".my-bell"), "모임지기가 질문에 답했어요");
  closeSheet();
});

await scenario("S4b 대화방 · 안 읽은 메시지", async () => {
  await open("room/" + id.ex);
  check(
    "대화 탭 배지 = 1",
    await waitFor(
      "document.querySelector('.live-room-switch .chat-badge')?.textContent||'0'",
      "1",
      { exact: true },
    ),
    "1",
    { exact: true },
  );
  check(
    "대기실의 대화방 입구에 마지막 메시지",
    await waitFor(text(".room-chat-entry"), "7시 반에 봬요"),
    "마루: 내일 7시 반에 봬요!",
  );
  click(".room-chat-entry");
  check(
    "상대 말풍선은 왼쪽",
    await waitFor(text(".kchat-row.is-other"), "7시 반에 봬요"),
    "7시 반에 봬요",
  );
  check(
    "대화방에서는 하단 바 숨김",
    js("getComputedStyle(document.querySelector('.mobile-dock-area')).display"),
    "none",
    { exact: true },
  );
  await sleep(1500);
  await open("room/" + id.ex);
  check(
    "읽은 뒤 배지 사라짐",
    await waitFor(
      "document.querySelector('.live-room-switch .chat-badge')?.textContent||'0'",
      "0",
      { exact: true },
    ),
    "0",
    { exact: true },
  );
  shot("s4b-chat");
});

await scenario("S5 메뉴 고르는 함께 주문", async () => {
  await open("today");
  await waitFor(text(".schedule-list"), "도시락");
  click(".schedule-list button,.hot-card", "도시락");
  check("상세에 메뉴 목록", await waitFor(text("dialog[open] .menu-list"), "불고기"), "불고기");
  click("dialog[open] button", "메뉴 고르기");
  await waitFor(
    "document.querySelectorAll('dialog[open] .menu-stepper button').length>3?'y':''",
    "y",
  );
  js(
    "(async()=>{const b=document.querySelectorAll('dialog[open] .menu-stepper button');b[1].click();await new Promise(r=>setTimeout(r,120));b[3].click();await new Promise(r=>setTimeout(r,120));b[3].click()})()",
  );
  check("메뉴 합계 금액", await waitFor(text("dialog[open] .guided-total"), "23,000"), "23,000");
  click("dialog[open] .guided-actions .btn.primary");
  await sleep(800);
  js(
    "const c=document.querySelector('dialog[open] .checkbox-row input');if(c&&!c.checked)c.click()",
  );
  click("dialog[open] .guided-actions .btn.primary");
  check(
    "신청 후 주문 대기실",
    await waitFor("location.pathname", "/room/" + id.ord),
    "/room/" + id.ord,
    { exact: true },
  );
  check(
    "내 메뉴 표시",
    await waitFor(text(".order-notes"), "불고기 1 · 제육 2"),
    "불고기 1 · 제육 2",
  );
  shot("s5-order");
});

await scenario("S6 받는 날짜 정하기 → 참여자 알림", async () => {
  await login("host");
  await open("room/" + id.ord);
  check("메뉴별 합계", await waitFor(text(".order-menu-totals"), "제육 2"), "제육 2");
  click(".order-schedule .btn.primary");
  check(
    "날짜 정한 뒤 카드 사라짐",
    await waitFor("document.querySelector('.order-schedule')?'still':'gone'", "gone", {
      exact: true,
    }),
    "gone",
    { exact: true },
  );
  await login("guest");
  await open("today");
  check("날짜 확정 알림", await inbox(), "받는 날짜가 정해졌어요");
  closeSheet();
});

await scenario("S7 커뮤니티 바로 쓰기 + 사진", async () => {
  await open("community");
  await waitFor("document.querySelector('.thread-main textarea')?'y':''", "y");
  js("document.querySelector('.thread-main textarea').focus()");
  fill(".thread-main textarea", "옥천 배드민턴 같이 치실 분 또 모여요 🏸");
  js(
    "(async()=>{const c=document.createElement('canvas');c.width=900;c.height=600;const g=c.getContext('2d');g.fillStyle='#a9c49a';g.fillRect(0,0,900,600);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));const dt=new DataTransfer();dt.items.add(new File([blob],'p.jpg',{type:'image/jpeg'}));const i=document.querySelector('.thread-tools input[type=file]');i.files=dt.files;i.dispatchEvent(new Event('change',{bubbles:true}));return 'ok'})()",
  );
  await waitFor("document.querySelector('.thread-post:not([disabled])')?'y':''", "y");
  await sleep(500);
  click(".thread-post");
  check(
    "사진 글 게시",
    await waitFor(
      "[...document.querySelectorAll('.board-post-main')].find(p=>p.textContent.includes('또 모여요'))?.querySelector('.post-photo')?'photo':'none'",
      "photo",
      { exact: true, timeout: 10000 },
    ),
    "photo",
    { exact: true },
  );
  check(
    "사진 파일 제공",
    js(
      "fetch(document.querySelector('.post-photo').src).then(r=>r.status+' '+r.headers.get('content-type'))",
    ),
    "200 image/jpeg",
    { exact: true },
  );
});

await scenario("S8 모임 후기 → 커뮤니티", async () => {
  await open("evening");
  click(".my-tabs button", "지난");
  await waitFor(text(".live-event-grid"), "어제 함께한 보드게임");
  click(".live-recap-button");
  check("커뮤니티로 이동", await waitFor("location.pathname", "/community"), "/community");
  check(
    "후기 모임 붙음",
    await waitFor(text(".thread-recap"), "어제 함께한 보드게임"),
    "어제 함께한 보드게임",
  );
  fill(".thread-main textarea", "처음 해 본 게임인데 다들 친절했어요");
  await waitFor("document.querySelector('.thread-post:not([disabled])')?'y':''", "y");
  click(".thread-post");
  check(
    "후기 카드 게시",
    await waitFor(
      "[...document.querySelectorAll('.board-post-main')].find(p=>p.textContent.includes('다들 친절했어요'))?.querySelector('.post-recap')?.textContent||''",
      "어제 함께한 보드게임",
      { timeout: 10000 },
    ),
    "어제 함께한 보드게임",
  );
});

await scenario("S9 신고 → 운영 관리", async () => {
  await login("other");
  await open("community");
  await waitFor(text(".board-feed,.board-list,main"), "또 모여요");
  js(
    "[...document.querySelectorAll('.board-post-main')].find(p=>p.textContent.includes('또 모여요')).querySelector('details summary').click()",
  );
  click(".board-manage button", "신고");
  await waitFor(
    "document.querySelectorAll('dialog[open] .report-reasons button').length>3?'y':''",
    "y",
  );
  js("document.querySelectorAll('dialog[open] .report-reasons button')[3].click()");
  click("dialog[open] .guided-actions .btn.primary");
  check(
    "신고 접수 안내",
    await waitFor("document.body.innerText.match(/신고를 받았어요/)?.[0]||''", "신고를 받았어요"),
    "신고를 받았어요",
  );
  await login("admin");
  await open("admin");
  check("운영 관리에 신고", await waitFor(text(".admin-reports"), "광고·도배"), "광고·도배");
  fill(".report-resolve input", "내용 확인, 문제 없음");
  click(".report-resolve button", "처리 완료");
  check(
    "신고 처리 완료",
    await waitFor(text(".admin-reports"), "처리할 신고가 없어요"),
    "처리할 신고가 없어요",
  );
});

await scenario("S10 차단", async () => {
  await login("guest");
  await open("chat/" + id.ex);
  check(
    "차단 전 모임지기 대화 보임",
    await waitFor(text(".kchat-log"), "7시 반에 봬요"),
    "7시 반에 봬요",
  );
  await open("room/" + id.ex);
  click(".member-tap");
  await waitFor(text("dialog[open]"), "차단하기");
  click("dialog[open] button", "차단하기");
  await waitFor(text("dialog[open]"), "차단할게요");
  click("dialog[open] button", "차단할게요");
  await open("chat/" + id.ex);
  check(
    "차단 후 대화 숨김",
    await waitFor(
      "(document.querySelector('.kchat-log')?.textContent||'').includes('7시 반에 봬요')?'visible':'hidden'",
      "hidden",
      { exact: true },
    ),
    "hidden",
    { exact: true },
  );
  await open("evening");
  click(".my-settings button", "차단한 이웃");
  check("차단 목록", await waitFor(text(".blocked-list"), "마루"), "마루");
  click(".blocked-list button", "차단 풀기");
  check(
    "차단 풀기",
    await waitFor(text("dialog[open]"), "차단한 이웃이 없어요"),
    "차단한 이웃이 없어요",
  );
  closeSheet();
});

await scenario("S11 함께 귀가 제안 → 수락 → 양쪽 알림", async () => {
  await open("ride/" + id.ride);
  check("같은 방향 이웃 보임", await waitFor(text(".live-neighbor"), "마루"), "마루");
  click(".live-neighbor button", "함께 귀가 제안");
  check(
    "제안 보냄 안내",
    await waitFor("document.body.innerText", "귀가 제안을 보냈어요"),
    "귀가 제안을 보냈어요",
  );
  await login("other");
  await open("today");
  check("운전자에게 제안 알림", await inbox(), "함께 귀가 제안이 왔어요");
  closeSheet();
  await open("ride/" + id.ride);
  await waitFor("document.body.innerText", "이 이웃과 함께 갈게요");
  click("button", "이 이웃과 함께 갈게요");
  check(
    "양쪽 확인",
    await waitFor("document.body.innerText", "양쪽이 확인했어요"),
    "양쪽이 확인했어요",
  );
  shot("s11-ride");
  await login("guest");
  await open("today");
  check("동승자에게 연결 알림", await inbox(), "함께 귀가가 연결됐어요");
  closeSheet();
});

await scenario("S12 모임 취소 → 참여자 알림 · 지난 탭", async () => {
  await login("host");
  await open("room/" + id.cancel);
  click(".live-leave", "모임 취소");
  await waitFor(text("dialog[open]"), "어울렁을 취소할까요");
  click("dialog[open] .btn.danger");
  check("취소 후 홈으로", await waitFor("location.pathname", "/", { exact: true }), "/", {
    exact: true,
  });
  await login("guest");
  await open("evening");
  check("취소 알림", await inbox(".my-bell"), "모임이 취소됐어요");
  closeSheet();
  click(".my-tabs button", "지난");
  check(
    "지난 탭에 취소됨",
    await waitFor(text(".live-event-grid"), "주말 산책 한 바퀴"),
    "모임이 취소됐어요",
  );
  check(
    "다가오는에서 빠짐",
    js("[...document.querySelectorAll('.my-tabs button')][0].textContent"),
    "다가오는3",
    { exact: true },
  );
});

await scenario("S13 만들기 · 공유 링크 · 독바", async () => {
  await open("today");
  click(".create-fab");
  check(
    "만들기 선택지 = 2",
    await waitFor("document.querySelectorAll('.create-choices button').length", "2", {
      exact: true,
    }),
    "2",
    { exact: true },
  );
  closeSheet();
  await open("community");
  check(
    "커뮤니티엔 만들기 버튼 없음",
    js("document.querySelector('.create-fab')?'shown':'none'"),
    "none",
    { exact: true },
  );
  await open("meet/" + id.ex);
  check("공유 링크로 상세 열림", await waitFor(text("dialog[open] h3"), "배드민턴"), "배드민턴");
  check(
    "독바 3칸 + 캐릭터",
    js(
      "document.querySelectorAll('.dock-tab').length+' '+!!document.querySelector('.dock-profile')",
    ),
    "3 true",
    { exact: true },
  );
});

await scenario("S14 입력 안내는 한국어", async () => {
  check(
    "브라우저 기본 안내 → 한국어",
    js(
      "(()=>{const f=document.createElement('form');f.innerHTML='<input type=number min=8 value=3><input required><input type=datetime-local min=2030-01-01T00:00 value=2026-01-01T00:00>';document.body.append(f);const r=[...f.elements].map(e=>{e.checkValidity();return e.validationMessage}).join(' | ');f.remove();return r})()",
    ),
    "8 이상으로 적어 주세요. | 이 칸을 채워 주세요. | 이미 지난 시간이에요. 이후 시간으로 골라 주세요.",
    { exact: true },
  );
});

await scenario(
  "S16 처음 온 사람 한 바퀴: 공유 링크 → 로그인 → 참여 → 대화 → 현장 인사 → 함께 주문",
  async () => {
    // Signed out, with the in-app login button set to log in as an account that has never saved a profile.
    js("fetch('/api/logout',{method:'POST'})");
    await sleep(300);
    js("document.cookie='qa_actor=newcomer; path=/'");
    await open("meet/" + id.ex);
    check("공유 링크 상세", await waitFor(text("dialog[open] h3"), "배드민턴"), "배드민턴");
    click("dialog[open] .guided-actions button", "참여");
    check(
      "로그인 안내",
      await waitFor("document.querySelector('dialog[open] .kakao-login')?'y':''", "y"),
      "y",
      { exact: true },
    );
    shot("s16-login");
    click("dialog[open] .kakao-login");
    await sleep(1500);
    check(
      "로그인 후 참여 화면으로 복귀",
      await waitFor("document.querySelector('dialog[open] .live-join-flow')?'y':''", "y", {
        timeout: 10000,
      }),
      "y",
      { exact: true },
    );
    shot("s16-join");
    const nameField = 'dialog[open] input[placeholder^="예: 느긋"]';
    check("처음이면 이름 입력칸", js(`document.querySelector('${nameField}')?'y':''`), "y", {
      exact: true,
    });
    fill(nameField, "새봄");
    click("dialog[open] button", "참여하고 대기실로");
    check(
      "참여 후 대기실",
      await waitFor("location.pathname", "/room/" + id.ex),
      "/room/" + id.ex,
      {
        exact: true,
      },
    );
    check("대기실에 새봄", await waitFor(text(".live-member-scene"), "새봄"), "새봄");
    shot("s16-room");
    click(".hello-launcher");
    check("현장에서 인사하기", await waitFor(text("dialog[open]"), "새봄"), "새봄");
    shot("s16-hello");
    closeSheet();
    await open("chat/" + id.ex);
    await waitFor("document.querySelector('#kchat-text')?'y':''", "y");
    fill("#kchat-text", "처음 왔어요, 잘 부탁해요!");
    click(".kchat-send");
    check("대화 보내기", await waitFor(text(".kchat-row.is-mine"), "잘 부탁해요"), "잘 부탁해요");
    await open("meet/" + id.ord);
    check("함께 주문 상세", await waitFor(text("dialog[open]"), "도시락"), "도시락");
    click("dialog[open] button", "메뉴 고르기");
    await waitFor(
      "document.querySelectorAll('dialog[open] .menu-stepper button').length>1?'y':''",
      "y",
    );
    js("document.querySelectorAll('dialog[open] .menu-stepper button')[1].click()");
    await sleep(300);
    click("dialog[open] .guided-actions .btn.primary");
    await sleep(800);
    js(
      "const c=document.querySelector('dialog[open] .checkbox-row input');if(c&&!c.checked)c.click()",
    );
    click("dialog[open] .guided-actions .btn.primary");
    check(
      "함께 주문 신청",
      await waitFor("location.pathname", "/room/" + id.ord),
      "/room/" + id.ord,
      {
        exact: true,
      },
    );
    shot("s16-order");
    js("document.cookie='qa_actor=; path=/; max-age=0'");
    await login("other");
    await open("today");
    check("모임지기에게 새 참여 알림", await inbox(), "새봄 님이 참여했어요");
    closeSheet();
  },
);

await scenario("S17 밸런스 게임 투표: 올리기 → 고르기 → 바꾸기", async () => {
  await login("host");
  await open("community");
  js("document.querySelector('.thread-main textarea').click()");
  fill(".thread-main textarea", "퇴근하고 한 잔, 뭐가 좋아요?");
  click(".thread-tools .thread-chip", "투표");
  fill('input[aria-label="선택지 1"]', "커피");
  fill('input[aria-label="선택지 2"]', "맥주");
  shot("s17-compose");
  await waitFor("document.querySelector('.thread-post:not([disabled])')?'y':''", "y");
  click(".thread-post");
  const card =
    "[...document.querySelectorAll('.board-post-main')].find(p=>p.textContent.includes('퇴근하고 한 잔'))";
  check("투표 글 게시", await waitFor(`${card}?.querySelector('.post-poll')?'y':''`, "y"), "y", {
    exact: true,
  });
  check(
    "밸런스 게임 표시",
    js(`${card}.querySelector('.board-category').textContent`),
    "밸런스 게임",
  );
  js(`${card}.querySelectorAll('.post-poll button')[0].click()`);
  check(
    "고르면 비율",
    await waitFor(`${card}.querySelector('.post-poll').textContent`, "100%"),
    "100%",
  );
  await login("guest");
  await open("community");
  await waitFor(`${card}?.querySelector('.post-poll')?'y':''`, "y");
  js(`${card}.querySelectorAll('.post-poll button')[1].click()`);
  check(
    "두 명이면 반반",
    await waitFor(`${card}.querySelector('.post-poll').textContent`, "50%"),
    "50%",
  );
  js(`${card}.querySelectorAll('.post-poll button')[0].click()`);
  check(
    "다른 쪽 누르면 바뀜",
    await waitFor(
      `${card}.querySelector('.post-poll button[aria-pressed=true]').textContent`,
      "커피",
    ),
    "커피",
  );
  check("2명 그대로", js(`${card}.querySelector('.post-poll p').textContent`), "2명이 골랐어요");
  shot("s17-voted");
  // A poll's meeting card is a /meet link inside the app; it must open the meeting, not just change the URL.
  js(`history.pushState(null,'','/meet/${id.ex}');dispatchEvent(new Event('eoulleong:route'))`);
  check(
    "앱 안 모임 링크로 상세 열림",
    await waitFor(text("dialog[open] h3"), "배드민턴"),
    "배드민턴",
  );
  closeSheet();
});

await scenario("S15 화면·팝업 넘침 (320/390/768/1280)", async () => {
  const bad = [];
  const probe = (label) => {
    const r = js(overflowScript);
    if (r !== "clean") bad.push(`[${label}] ${r.slice(0, 120)}`);
    if (js('document.documentElement.scrollWidth>innerWidth+1?"H":""') === "H")
      bad.push(`[${label}] 가로 스크롤`);
  };
  await login("admin");
  for (const size of ["320x700", "390x844", "768x1024", "1280x800"]) {
    browse("viewport", size);
    for (const page of [
      "today",
      "evening",
      "community",
      "ride",
      "room/" + id.ex,
      "chat/" + id.ex,
      "room/" + id.ord,
      "admin",
      "privacy",
    ]) {
      await open(page);
      await sleep(400);
      probe(`${size} ${page}`);
    }
    // Sheets: meeting detail, join, create.
    await open("meet/" + id.ex);
    await waitFor(text("dialog[open]"), "배드민턴");
    probe(`${size} 상세`);
    click("dialog[open] .guided-actions button", "참여");
    await waitFor("document.querySelector('dialog[open] .live-join-flow')?'y':''", "y");
    probe(`${size} 참여 창`);
    await open("today");
    click(".create-fab");
    await waitFor("document.querySelectorAll('.create-choices button').length", "2");
    probe(`${size} 만들기`);
    closeSheet();
  }
  browse("viewport", "390x844");
  check("넘침 없음", bad.join("\n") || "clean", "clean", { exact: true });
});

console.log(`\n결과: 통과 ${results.pass} · 실패 ${results.fail}`);
if (results.failures.length) console.log("실패:\n - " + results.failures.join("\n - "));
console.log(`스크린샷: ${OUT}`);
if (args.includes("--keep")) console.log(`미리보기 서버 유지: ${U}`);
else env.stop();
process.exit(results.fail ? 1 : 0);
