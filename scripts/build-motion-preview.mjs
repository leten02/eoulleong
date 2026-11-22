import { readFile, writeFile } from "node:fs/promises";
const actions = [
  ["wave", "반가워요", "첫 인사 · 대기실 입장"],
  ["walk", "만나러 가는 중", "모임 장소로 이동"],
  ["cheer", "야호, 같이 어울렁!", "참여 완료 · 귀가 연결 완료"],
  ["meal", "같이 밥 한 끼", "식사 모임"],
  ["wait", "이웃을 기다려요", "참여자 모집 · 대화 준비"],
  ["rest", "심심해…", "모임이 없는 날"],
  ["together", "같이 집에 가요", "함께 귀가"],
  ["write", "하고 싶은 걸 적어요", "글쓰기 · 사람 모아보기"],
  ["home", "손잡고 같이 가요", "함께 귀가 소개"],
];
function art(id, label) {
  const inner = ["wave", "walk", "cheer", "meal", "write", "home"].includes(id)
    ? '<span class="mascot-sprite"></span>'
    : id === "together"
      ? '<span class="mascot-pair"><img src="/characters/eoulleong.png" alt=""><img src="/characters/sage.png" alt=""></span>'
      : `<img class="mascot-still" src="/characters/${id === "rest" ? "eoulleong-resting" : "eoulleong"}.png" alt="">`;
  return `<span class="mascot-motion motion-${id}" role="img" aria-label="${label}">${inner}</span>`;
}
const css = await readFile("src/characters/mascot-motions.css", "utf8");
await writeFile(
  "public/characters/motions/preview.html",
  `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>어울렁, 움직이는 친구들</title><style>@font-face{font-family:Pretendard;src:url('/PretendardVariable.woff2')}*{box-sizing:border-box}body{margin:0;background:#f6f7f9;color:#252b33;font:16px/1.6 Pretendard,sans-serif}main{max-width:1120px;margin:auto;padding:48px 28px 64px}header{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-bottom:32px}h1{font-size:32px;letter-spacing:-1px;margin:0 0 8px}header p{margin:0;color:#46515e}button,a{font:inherit;color:inherit}button{cursor:pointer;border:0}button:focus-visible,a:focus-visible{outline:3px solid #7b3694;outline-offset:4px}#pause{border-radius:40px;background:#252b33;color:white;padding:12px 22px;white-space:nowrap;min-height:48px}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}.card{background:#fff;border-radius:24px;padding:24px;min-width:0}.stage{display:grid;place-items:center;height:230px}.stage>.mascot-motion{width:215px;max-width:100%}.card h2{font-size:21px;letter-spacing:-.4px;margin:12px 0 4px}.card p{font-size:15px;color:#46515e;margin:0 0 18px}.controls{display:flex;gap:20px;align-items:center}.controls button{background:#f1f3f5;border-radius:24px;padding:8px 16px;font-size:14px}.controls a{color:#7b3694;font-size:14px;text-underline-offset:4px}.note{margin-top:30px;color:#46515e;font-size:14px}@media(max-width:760px){main{padding:28px 20px 40px}header{align-items:flex-start;flex-wrap:wrap;gap:16px}h1{font-size:28px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.card{padding:18px}.stage{height:170px}.stage>.mascot-motion{width:155px}.card h2{font-size:18px}.controls{gap:12px;flex-wrap:wrap}}@media(max-width:430px){.grid{grid-template-columns:1fr}.stage{height:220px}.stage>.mascot-motion{width:210px}.card h2{font-size:22px}}${css}</style></head><body><main><header><div><h1>어울렁, 움직이는 친구들</h1><p>상황에 맞춰 골라 쓰는 아홉 가지 동작</p></div><button id="pause" aria-pressed="false">모두 멈추기</button></header><section class="grid" aria-label="상황별 캐릭터 모션">${actions.map(([id, label, use]) => `<article class="card"><div class="stage">${art(id, label)}</div><h2>${label}</h2><p>${use}</p><div class="controls"><button class="toggle" aria-pressed="false">멈추기</button><a href="${["wave", "walk", "cheer", "meal", "write", "home"].includes(id) ? id + ".png" : id === "rest" ? "/characters/eoulleong-resting.png" : "/characters/eoulleong.png"}" download>원본 PNG</a></div></article>`).join("")}</section><p class="note">인사·걷기·점프·식사는 4장씩 그린 프레임 애니메이션입니다. 기다리기·쉬기·함께 귀가는 기존 그림에 웹 모션을 적용했습니다. 기기의 움직임 줄이기 설정을 따릅니다.</p></main><script>const cards=[...document.querySelectorAll('.card')];function set(card,paused){card.querySelector('.mascot-motion').dataset.paused=String(paused);const b=card.querySelector('.toggle');b.textContent=paused?'재생하기':'멈추기';b.setAttribute('aria-pressed',String(paused))}cards.forEach(card=>card.querySelector('.toggle').onclick=()=>set(card,card.querySelector('.mascot-motion').dataset.paused!=='true'));document.querySelector('#pause').onclick=e=>{const paused=e.currentTarget.getAttribute('aria-pressed')!=='true';cards.forEach(card=>set(card,paused));e.currentTarget.setAttribute('aria-pressed',String(paused));e.currentTarget.textContent=paused?'모두 재생하기':'모두 멈추기'}</script></body></html>`,
);
console.log("Motion preview generated");
