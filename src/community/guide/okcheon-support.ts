// Okcheon/Chungbuk youth support, copied from the official page linked on each item (checked 2026-12-02).
// Where two official pages disagree, the item says so instead of picking one.
export type OkcheonSupportItem = {
  name: string;
  amount?: string;
  who: string;
  what: string;
  how?: string;
  sourceUrl: string;
  sourceLabel: string;
};
export const supportCheckedAt = "2026-12-02";
const oc = "https://oc.go.kr/www/contents.do?key=4840";
export const okcheonSupport: OkcheonSupportItem[] = [
  {
    name: "농어촌 기본소득",
    amount: "월 15만 원",
    who: "옥천군에 30일 이상 주민등록을 두고 실제로 사는 주민",
    what: "지역사랑상품권(카드·모바일)으로 매달 15만 원",
    how: "주소지 읍·면 행정복지센터 방문, 처음 한 번. 새로 전입하면 90일 실거주 확인 뒤 소급 지급",
    sourceUrl: "https://mafra.go.kr/bbs/home/883/577428/artclView.do",
    sourceLabel: "농식품부 발표",
  },
  {
    name: "청년지원 수당",
    amount: "최대 100만 원",
    who: "옥천에 살며 2026년 1월 1일 이후 중소기업에 취업한 19~39세",
    what: "6개월 근속 50만 원, 12개월 근속 50만 원",
    how: "2026년 7월 1일부터 주소지 읍·면 행정복지센터 방문 (근속수당은 2027년부터 지급)",
    sourceUrl: "https://www.chungbuk.go.kr/young/contents.do?key=5528",
    sourceLabel: "충북 청년포털",
  },
  {
    name: "청년 중개보수·이사비 지원",
    amount: "최대 50만 원",
    who: "2024년 이후 옥천으로 전입하거나 관내에서 이사한 19~39세 무주택 청년 가구 (중위소득 180% 이하)",
    what: "중개보수 30만 원 + 이사비 20만 원까지 실비",
    how: "연중 성장정책과 방문 신청, 예산이 떨어지면 마감",
    sourceUrl: "https://www.chungbuk.go.kr/young/contents.do?key=5531",
    sourceLabel: "충북 청년포털",
  },
  {
    name: "청년 동아리 활동 지원",
    amount: "팀당 100만 원",
    who: "옥천의 19~39세 청년 3명 이상 동아리 (8팀)",
    what: "동아리 활동비 100만 원",
    sourceUrl: oc,
    sourceLabel: "옥천군청",
  },
  {
    name: "청년 월세 지원",
    amount: "월 10만 원",
    who: "19~39세 무주택, 중위소득 180% 이하, 보증금 5천만 원·월세 50만 원 이하",
    what: "월 10만 원, 최대 4년",
    how: "매년 3월 모집 (2026년 모집은 끝났어요)",
    sourceUrl: "https://www.chungbuk.go.kr/young/contents.do?key=5008",
    sourceLabel: "충북 청년포털",
  },
  {
    name: "청년 전세대출 이자 지원",
    amount: "연 최대 200만 원",
    who: "19~39세 무주택, 중위소득 180% 이하, 전용 85㎡ 이하 주택",
    what: "전세대출 잔액의 3%, 최대 4년 (자녀 1명당 0.5% 더해 연 최대 250만 원)",
    how: "매년 3월 모집 (2026년 모집은 끝났어요)",
    sourceUrl: oc,
    sourceLabel: "옥천군청",
  },
  {
    name: "청년 로컬크리에이터",
    amount: "팀당 2,000만 원",
    who: "창업 5년 이내이거나 창업을 준비하는 19~39세",
    what: "사업화 자금과 교육·멘토링",
    how: "매년 3~4월 모집 (2026년 모집은 끝났어요)",
    sourceUrl: "https://www.chungbuk.go.kr/young/contents.do?key=5529",
    sourceLabel: "충북 청년포털",
  },
  {
    name: "결혼정착금",
    amount: "500만 원",
    who: "혼인신고 후 부부 모두 옥천에 주민등록하고 사는 부부 (나이 기준은 군청 19~50세, 충북 청년포털 19~49세로 달라요)",
    what: "1년 거주 시 200만 원, 3년 뒤 300만 원",
    how: "혼인신고 후 1년 거주하면 성장정책과 방문 신청",
    sourceUrl: oc,
    sourceLabel: "옥천군청",
  },
  {
    name: "충북행복결혼공제",
    amount: "5년 4,800만 원+이자",
    who: "충북 중소기업에 다니는 19~39세 미혼 청년 근로자·농업인·소상공인",
    what: "근로자는 매달 80만 원 적립(본인 30, 지자체 30, 기업 20). 농업인·소상공인은 매달 60만 원",
    sourceUrl: oc,
    sourceLabel: "옥천군청",
  },
  {
    name: "결혼비용 대출이자 지원",
    amount: "연 최대 50만 원",
    who: "중위소득 180% 이하 19~39세 신혼부부",
    what: "신용·주택자금 대출 이자, 최대 2년",
    sourceUrl: oc,
    sourceLabel: "옥천군청",
  },
];
