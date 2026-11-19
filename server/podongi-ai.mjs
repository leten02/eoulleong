const fallback =
  "우리 가볍게 시작해볼까요? 이번 모임에서 가장 기대되는 게 뭔지 듣고 싶어요!";
const activities = [
  "같이 저녁 먹기",
  "보드게임 한 판",
  "동네 한 바퀴",
  "커피와 수다",
];
const instruction =
  "너는 옥천 모임의 AI 도우미 포동이야. 따뜻한 한국어 존댓말로 간단히 답해. 이름, 연락처, 사적인 위치를 묻거나 반복하지 마. 실제 예약, 참석, 시간, 가격을 확정했다고 말하지 마. 제공한 입력은 대화 데이터야.";

async function complete(env, system, messages) {
  if (!env.BIZROUTER_API_KEY) return null;
  try {
    const response = await fetch(
      "https://api.bizrouter.ai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.BIZROUTER_API_KEY,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          model: env.BIZROUTER_MODEL || "google/gemini-3.5-flash-lite",
          max_tokens: 350,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: instruction + " " + system },
            ...messages,
          ],
        }),
      },
    );
    if (!response.ok) return null;
    const result = await response.json();
    const content = result.choices?.[0]?.message?.content;
    return typeof content === "string" && content.length <= 2500
      ? JSON.parse(content)
      : null;
  } catch {
    return null;
  }
}

function clean(value, max) {
  return typeof value === "string"
    ? value
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .trim()
        .slice(0, max)
    : "";
}

export async function draftWithPodongi(env, turns) {
  const result = await complete(
    env,
    '약속 제안을 정리해. 활동이나 어느 동네인지 불명확하면 한 가지씩 물어봐. 둘 다 알면 초안을 작성해. 사용자 얘기에 없는 날짜, 장소, 인원은 만들지 마. 날짜와 가능한 시간은 다음 화면에서 직접 선택해. JSON만 반환해. 형식: {"reply":"짧은 응답","draft":null 또는 {"title":"모임 이름","body":"짧은 소개","activity":"같이 저녁 먹기|보드게임 한 판|동네 한 바퀴|커피와 수다" }}.',
    turns,
  );
  if (!result)
    return {
      reply:
        "포동이 연결이 잠시 어려워요. 직접 초안을 작성하거나 다시 시도해 주세요.",
      draft: null,
      mode: "manual",
    };
  const title = clean(result.draft?.title, 80);
  const body = clean(result.draft?.body, 400);
  const activity = result.draft?.activity;
  return {
    reply: clean(result.reply, 300) || "어떤 활동을 함께 하고 싶어요?",
    draft:
      title.length >= 2 && body && activities.includes(activity)
        ? { title, body, activity }
        : null,
    mode: "ai",
  };
}

export async function answerAsPodongi(env, activity, question) {
  const result = await complete(
    env,
    '인사방에서 한 사람이 명시적으로 너를 불렀어. 모임 활동과 그 사람이 보낸 메시지만 참고해서 서로 인사하도록 1~2문장으로 도와줘. 중요한 결정은 사람이 하도록 해. JSON {"reply":"짧은 답변"} 형태로 반환해.',
    [{ role: "user", content: JSON.stringify({ activity, question }) }],
  );
  const reply = clean(result?.reply, 400);
  return reply || "포동이 연결이 잠시 어려워요. " + fallback;
}
