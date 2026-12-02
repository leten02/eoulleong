// Only places whose own public page (or a public directory) confirms what is listed here.
// Checked 2026-12-02. Unconfirmed entries from team notes were left out on purpose.
export type OkcheonPlace = {
  name: string;
  kind: string;
  what: string;
  address?: string;
  contact?: string;
  sourceUrl: string;
  sourceLabel: string;
};
export const placesCheckedAt = "2026-12-02";
export const okcheonPlaces: OkcheonPlace[] = [
  {
    name: "청년이랑 (옥천군 청년센터)",
    kind: "청년센터",
    what: "공유주방·강당·세미나실을 쓰고, 소셜다이닝 ‘밥먹어랑’과 원데이클래스가 열려요. 평일 10~21시, 토 10~17시.",
    address: "충북 옥천군 옥천읍 중앙로 73",
    contact: "043-730-3786",
    sourceUrl: "https://www.chungbuk.go.kr/young/contents.do?key=5010",
    sourceLabel: "충북 청년포털",
  },
  {
    name: "온봄달열하루",
    kind: "라탄 공방",
    what: "라탄 트레이 원데이클래스(1.5~2시간)를 예약제로 운영해요.",
    address: "충북 옥천군 옥천읍 향수4길 21",
    contact: "0507-1329-6985",
    sourceUrl: "https://blog.naver.com/311studio",
    sourceLabel: "공방 블로그",
  },
  {
    name: "숲속작은목공방",
    kind: "목공방",
    what: "옥천 나무로 소품을 만드는 체험 프로그램이 있어요.",
    contact: "0507-1428-8687",
    sourceUrl: "https://playok.kr/all/?idx=165667625&bmode=view",
    sourceLabel: "플레이옥천",
  },
  {
    name: "옥천FM 공동체라디오",
    kind: "동네 라디오",
    what: "주민이 직접 DJ·PD가 되어 방송을 만들어요. 라디오 체험 프로그램도 있어요.",
    contact: "043-731-7531",
    sourceUrl: "https://playok.kr/all/?idx=165667729&bmode=view",
    sourceLabel: "플레이옥천",
  },
  {
    name: "옥천맛있는사회적협동조합",
    kind: "먹거리 협동조합",
    what: "옥천 로컬푸드로 요리 교육을 하고, 원데이 쿠킹클래스를 열어요.",
    contact: "010-8583-3638",
    sourceUrl: "https://playok.kr/all/?idx=164060605&bmode=view",
    sourceLabel: "플레이옥천",
  },
  {
    name: "라온사회적협동조합",
    kind: "마을교육 협동조합",
    what: "보드게임·놀이 교육과 퍼실리테이션을 하는 동네 교육 공동체예요.",
    contact: "010-4590-4969",
    sourceUrl: "https://playok.kr/all/?idx=165663789&bmode=view",
    sourceLabel: "플레이옥천",
  },
  {
    name: "둠벙",
    kind: "복합문화공간",
    what: "월간 옥이네를 만드는 지역문화활력소 고래실이 운영하는 문화 공간이에요.",
    contact: "043-732-8116",
    sourceUrl: "https://playok.kr/all/?idx=166452586&bmode=view",
    sourceLabel: "플레이옥천",
  },
  {
    name: "옥천향수신문 문화달력",
    kind: "매달 일정",
    what: "옥천의 공연·전시·강좌 일정을 매달 한 번에 정리해요. 12월호는 11월 26일에 나왔어요.",
    sourceUrl: "https://okhsnews.com/news/articleView.html?idxno=38809",
    sourceLabel: "12월 문화달력",
  },
];
