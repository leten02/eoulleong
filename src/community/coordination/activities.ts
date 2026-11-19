export const activityChoices = [
  "같이 저녁 먹기",
  "보드게임 한 판",
  "동네 한 바퀴",
  "커피와 수다",
];
const activityKeywords: [string, RegExp][] = [
  ["보드게임 한 판", /보드\s*게임|보드겜|카드\s*게임|게임\s*한\s*판/],
  ["동네 한 바퀴", /산책|걷|걸어|한 바퀴|둘레길|러닝|조깅/],
  ["커피와 수다", /커피|카페|라떼|수다|차 한 잔|티타임/],
  ["같이 저녁 먹기", /저녁|밥|식사|먹(?:자|어|을|고|는|으)|맛집|메뉴|고기|술\s*한\s*잔|술자리|맥주/],
];
// Only a clear mention picks an activity; otherwise the proposer chooses.
export function guessActivity(text: string) {
  const hits = activityKeywords.filter(([, re]) => re.test(text));
  return hits.length === 1 ? hits[0][0] : "";
}
