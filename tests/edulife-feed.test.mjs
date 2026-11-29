import test from "node:test";
import assert from "node:assert/strict";
import {
  listProgramNumbers,
  parseProgramPage,
  placeQueries,
  programFrom,
  runEdulifeFeed,
  sessionOf,
} from "../server/edulife-feed.mjs";
import { officialProgram } from "../server/official-programs.mjs";

const row = (no, applyEnd, classStart) => `<tr>
  <td>${no}</td><td><span class="part_label">정보화교육</span></td>
  <td><a href="./viewTnCnteduProgrmU.do?progrmNo=${no}&amp;key=3890">강좌 ${no}</a></td>
  <td><span>2026-11-09(09:00)</span><br/><span>~</span><br/><span>${applyEnd}(18:00)</span></td>
  <td><span>${classStart}</span><br/><span>~</span><br/><span>2026-12-20</span></td>
</tr>`;
const list = `<table><thead><tr><th>번호</th></tr></thead><tbody>${row(2570, "2026-12-03", "2026-12-07")}${row(2561, "2026-11-26", "2026-11-30")}</tbody></table>`;

const detail = ({
  time = "매주 월~목(4일간) / 19:00~21:00",
  from = "2026-12-07",
  to = "2026-12-10",
  place = "주민정보화교육장(다목적회관 3층)",
} = {}) => `
<span class="category_title">(대기자:3명추가) ITQ 엑셀 자격증</span>
<ul class="desc_list">
 <li><span class="desc_title">신청기간</span> <span class="desc_text">
   2026-11-23 09:00
   ~
   2026-12-03 18:00
 </span></li>
 <li><span class="desc_title">교육기간</span> <span class="desc_text">${from} ~ ${to}</span></li>
 <li><span class="desc_title">교육시간</span> <span class="desc_text">${time}</span></li>
 <li><span class="desc_title">교육장소</span> <span class="desc_text">${place}</span></li>
 <li><span class="desc_title">교육대상</span> <span class="desc_text">옥천군민 누구나</span></li>
 <li><span class="desc_title">수강료</span> <span class="desc_text">무료</span></li>
 <li><span class="desc_title">신청/정원</span> <span class="desc_text">전체 : 3 / 18, 온라인 : 3 / 18</span></li>
</ul>
<pre>
○ 운영과정: ITQ 엑셀 자격증
○ 교육기간: 12.7.~12.10. / 19:00~21:00
○ 모집인원: 18명
○ 신청방법: 온라인 및 전화접수 / 선착순 마감
○ 문의전화: 043-730-3745
</pre>`;

const place = {
  id: "1",
  name: "다목적회관",
  address: "충북 옥천군 옥천읍",
  lat: 36.3,
  lng: 127.57,
};

test("list keeps only programs whose classes have not started", () => {
  assert.deepEqual(listProgramNumbers(list, "2026-12-01"), ["2570"]);
  assert.deepEqual(listProgramNumbers(list, "2026-11-29"), ["2570", "2561"]);
});

test("detail page fields are copied as written, waitlist note dropped from the title", () => {
  const p = parseProgramPage(detail());
  assert.equal(p.title, "ITQ 엑셀 자격증");
  assert.equal(p.applyFrom, "2026-11-23");
  assert.equal(p.applyTo, "2026-12-03");
  assert.equal(p.classFrom, "2026-12-07");
  assert.equal(p.capacity, 18);
  assert.equal(p.fee, "무료");
  assert.equal(p.how, "온라인 및 전화접수 / 선착순 마감");
  assert.equal(p.contact, "043-730-3745");
});

test("only after-work or weekend classes fit workers", () => {
  const fits = (time, from = "2026-12-07", to = "2026-12-10") =>
    sessionOf(parseProgramPage(detail({ time, from, to })))?.fits;
  assert.equal(fits("매주 월~목(4일간) / 19:00~21:00"), true);
  assert.equal(fits("매주 화, 목요일  18:30~20:30 / 총6회 수업"), true);
  assert.equal(fits("매주 월~금(10일간) / 13:30~15:30"), false);
  assert.equal(fits("매주 (월) 14:00~17:00 / 6차시"), false);
  assert.equal(fits("10:00~16:00", "2026-12-12", "2026-12-12"), true, "a single Saturday");
  assert.equal(fits("수요일, 금요일(10:00~12:00)"), false);
  assert.equal(fits("매주 월~금(10일간) / 10:00~12:00"), false, "10일간 is not Sunday");
  assert.equal(fits("토요일 10:00~12:00"), false, "no Saturday between Mon and Thu");
});

test("a class that fits only on its weekend day starts on that day, not the first weekday", () => {
  const at = (time, from, to) => sessionOf(parseProgramPage(detail({ time, from, to })));
  // 2026-12-09 is a Wednesday; the first Saturday after it is 12-12.
  assert.deepEqual(at("매주 수, 토 10:00~12:00", "2026-12-09", "2026-12-26"), {
    date: "2026-12-12",
    start: "10:00",
    end: "12:00",
    fits: true,
  });
  assert.equal(at("매주 (화·일) 14:00~16:00", "2026-12-08", "2026-12-31").date, "2026-12-13");
  assert.equal(at("주말 10:00~12:00", "2026-12-07", "2026-12-20").date, "2026-12-12");
  assert.equal(at("10:00~16:00", "2026-12-12", "2026-12-12").date, "2026-12-12");
});

test("program record passes the official program validator and names its source", () => {
  const p = parseProgramPage(detail());
  const program = officialProgram(programFrom("2570", p, place));
  assert.equal(program.slug, "edulife-2570");
  assert.equal(program.startsAt, "2026-12-07T19:00:00+09:00");
  assert.equal(program.capacity, 18);
  assert.match(program.description, /교육 일정: 2026-12-07 ~ 2026-12-10/);
  assert.match(program.description, /공공누리 제1유형/);
  assert.equal(program.cost, "수강료 무료 (공식 안내 기준)");
  assert.equal(programFrom("2571", parseProgramPage(detail({ time: "10:00~12:00" })), place), null);
  assert.equal(programFrom("2572", p, null), null, "no map place, no program");
  assert.equal(programFrom("2573", { ...p, capacity: 0 }, place), null, "no quota, no made-up 1명");
});

test("place search words come from the name, the building and the road address", () => {
  assert.deepEqual(placeQueries("주민정보화교육장(다목적회관 3층)"), {
    address: "",
    names: ["주민정보화교육장", "다목적회관"],
  });
  assert.deepEqual(placeQueries("옥천가양복합문화센터(옥천읍 가화4길 58) 2층 /학습1실"), {
    address: "충북 옥천군 옥천읍 가화4길 58",
    names: ["옥천가양복합문화센터"],
  });
});

test("daily run publishes evening classes, skips day classes and operator takedowns", async () => {
  const pages = {
    "cpn=1": list,
    "cpn=2": "<table></table>",
    "progrmNo=2570": detail(),
    "progrmNo=2561": detail({ time: "13:30~15:30", from: "2026-11-30" }),
  };
  const fetcher = async (url) => {
    if (url.includes("dapi.kakao.com"))
      return Response.json({
        documents: [
          {
            id: "9",
            place_name: "옥천군 다목적회관",
            address_name: "충북 옥천군 옥천읍 삼양리",
            x: "127.57",
            y: "36.3",
          },
        ],
      });
    const key = Object.keys(pages).find((k) => url.includes(k));
    return new Response(key ? pages[key] : "", { status: key ? 200 : 404 });
  };
  const writes = [];
  const sql = {
    unsafe: async () => [],
    begin: (work) =>
      work({
        unsafe: async (q, args) => {
          writes.push(args);
          return [{ id: "x", title: args[2], source_url: args[11] }];
        },
      }),
  };
  const now = Date.parse("2026-11-29T12:00:00+09:00");
  const result = await runEdulifeFeed({ KAKAO_REST_API_KEY: "k" }, sql, { now, fetcher });
  assert.deepEqual(result, { checked: 2, published: 1, skipped: 0 });
  assert.equal(writes[0][0], "edulife-2570");

  const hidden = { ...sql, unsafe: async () => [{ slug: "edulife-2570" }] };
  writes.length = 0;
  const again = await runEdulifeFeed({ KAKAO_REST_API_KEY: "k" }, hidden, { now, fetcher });
  assert.equal(again.published, 0);
  assert.equal(writes.length, 0);
});

test("one broken page or record is skipped, the rest still publish", async () => {
  const many = `<table>${row(2570, "2026-12-03", "2026-12-07")}${row(2571, "2026-12-03", "2026-12-07")}${row(2572, "2026-12-03", "2026-12-07")}</table>`;
  const pages = {
    "cpn=1": many,
    "cpn=2": "<table></table>",
    "progrmNo=2570": detail(),
    "progrmNo=2572": detail({ time: "21:00~19:00" }),
  };
  const fetcher = async (url) => {
    if (url.includes("dapi.kakao.com"))
      return Response.json({
        documents: [
          {
            id: "9",
            place_name: "다목적회관",
            address_name: "충북 옥천군 옥천읍",
            x: "127.57",
            y: "36.3",
          },
        ],
      });
    const key = Object.keys(pages).find((k) => url.includes(k));
    return new Response(key ? pages[key] : "down", { status: key ? 200 : 500 });
  };
  const writes = [];
  const sql = {
    unsafe: async () => [],
    begin: (work) =>
      work({
        unsafe: async (q, args) => {
          writes.push(args[0]);
          return [{ id: "x" }];
        },
      }),
  };
  const now = Date.parse("2026-11-29T12:00:00+09:00");
  const result = await runEdulifeFeed({ KAKAO_REST_API_KEY: "k" }, sql, { now, fetcher });
  assert.deepEqual(result, { checked: 3, published: 1, skipped: 2 });
  assert.deepEqual(writes, ["edulife-2570"]);
  assert.deepEqual(await runEdulifeFeed({}, sql, { now, fetcher }), {
    checked: 0,
    published: 0,
    skipped: 0,
  });
});

test("entities decode once", () => {
  const p = parseProgramPage(
    '<span class="category_title">AI &amp;lt;입문&amp;gt; &#40;야간&#41;</span>',
  );
  assert.equal(p.title, "AI &lt;입문&gt; (야간)");
});
