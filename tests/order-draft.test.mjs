import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanOrderDraft, draftOrderWithPodongi } from "../server/podongi-ai.mjs";
import { validateOperation } from "../server/community-validation.mjs";

test("only well-formed order fields survive the model output", () => {
  const d = cleanOrderDraft({
    title: "치킨 반반",
    unitPrice: 9000,
    minimum: 3,
    maximum: 2,
    date: "2026-11-21",
    start: "19:00",
    end: "25:00",
    deadline: "2026-11-21T17:00",
    place: "옥천역",
    extra: "x",
    supplier: "",
  });
  assert.deepEqual(d, {
    title: "치킨 반반",
    unitPrice: 9000,
    minimum: 3,
    date: "2026-11-21",
    start: "19:00",
    deadline: "2026-11-21T17:00",
    place: "옥천역",
  });
});
test("Podongi order draft passes today to the model and returns a cleaned draft", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              reply: "몇 명까지 모을까요?",
              draft: {
                title: "토요일 치킨 반반",
                item: "치킨 반 마리",
                unitPrice: 9000,
                date: "2026-11-21",
                start: "19:00",
              },
            }),
          },
        },
      ],
    }),
  );
  const result = await draftOrderWithPodongi(
    { OPENAI_API_KEY: "k" },
    "split",
    [{ role: "user", content: "토요일 저녁 7시 치킨 반반 9천원" }],
    "2026-11-20 금요일",
  );
  assert.match(
    JSON.parse(request.mock.calls[0].arguments[1].body).messages[0].content,
    /2026-11-20 금요일/,
  );
  assert.equal(result.draft.unitPrice, 9000);
  assert.equal(result.reply, "몇 명까지 모을까요?");
  assert.equal(result.mode, "ai");
});
test("without a model the chat falls back to manual entry", async () => {
  const result = await draftOrderWithPodongi(
    {},
    "visit",
    [{ role: "user", content: "분갈이" }],
    "2026-11-20",
  );
  assert.equal(result.mode, "manual");
  assert.deepEqual(result.draft, {});
});
test("order draft requests are bounded", () => {
  assert.throws(() => validateOperation("order.draft", { kind: "split", turns: [] }));
  assert.equal(
    validateOperation("order.draft", { kind: "visit", turns: [{ role: "user", content: "안녕" }] })
      .kind,
    "visit",
  );
});

test("order draft keeps 2–8 named menus with prices and drops a single menu", async () => {
  const { cleanOrderDraft } = await import("../server/podongi-ai.mjs");
  assert.deepEqual(
    cleanOrderDraft({
      options: [
        { name: "김치찌개", price: 7000 },
        { name: "제육볶음", price: 8000 },
      ],
    }).options,
    [
      { name: "김치찌개", price: 7000 },
      { name: "제육볶음", price: 8000 },
    ],
  );
  assert.equal(
    cleanOrderDraft({ options: [{ name: "김치찌개", price: 7000 }] }).options,
    undefined,
  );
  assert.equal(
    cleanOrderDraft({
      options: [
        { name: "a", price: 1 },
        { name: "a", price: 2 },
      ],
    }).options,
    undefined,
  );
  assert.equal(
    cleanOrderDraft({
      options: [
        { name: "a", price: -1 },
        { name: "b", price: 2 },
      ],
    }).options,
    undefined,
  );
});
