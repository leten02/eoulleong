import { test } from "node:test";
import assert from "node:assert/strict";
import { orderState } from "../src/orders/shared-orders.ts";
import { validateOperation } from "../server/community-validation.mjs";
const id = crypto.randomUUID();
const o = {
  quantity: 1,
  minimum: 2,
  maximum: 4,
  deadline: "2030-01-02T00:00:00Z",
  confirmedAt: null,
};
test("minimum quantity does not automatically confirm supplier fulfillment", () => {
  const now = Date.parse("2030-01-01");
  assert.equal(orderState(o, false, now), "collecting");
  assert.equal(orderState({ ...o, quantity: 2 }, false, now), "ready");
  assert.equal(orderState({ ...o, quantity: 4 }, false, now), "full");
  assert.equal(orderState({ ...o, quantity: 4 }, false, Date.parse("2030-01-03")), "expired");
  assert.equal(orderState({ ...o, confirmedAt: "2030-01-01" }, false, now), "confirmed");
  assert.equal(orderState({ ...o, confirmedAt: "2030-01-01" }, true, now), "cancelled");
});
test("reservation whitelists quantity and identity comes from authenticated session", () => {
  const persona = {
    name: "포동",
    avatar: "grape",
    accessory: "wave",
    nameMode: "nickname",
    mood: "",
  };
  const plan = { mode: "self" };
  const result = validateOperation("order.reserve", {
    gatheringId: id,
    quantity: 2,
    persona,
    plan,
    userId: "forged",
    unitPrice: 1,
    confirmed: true,
  });
  assert.deepEqual(
    Object.keys(result).sort(),
    ["gatheringId", "quantity", "items", "note", "persona", "plan"].sort(),
  );
  assert.equal(result.note, "");
  assert.throws(() =>
    validateOperation("order.reserve", {
      gatheringId: id,
      quantity: 1,
      persona,
      plan,
      note: "가".repeat(61),
    }),
  );
  for (const quantity of [0, -1, 6, 1.5, "2", null])
    assert.throws(() =>
      validateOperation("order.reserve", { gatheringId: id, quantity, persona, plan }),
    );
  assert.throws(() =>
    validateOperation("order.confirm", { gatheringId: id, supplierAgreed: "yes" }),
  );
});

test("menu options: 2–8 unique menus, and reserved counts must add up to the quantity", () => {
  const persona = {
    name: "포동",
    avatar: "grape",
    accessory: "wave",
    nameMode: "nickname",
    mood: "",
  };
  assert.deepEqual(
    validateOperation("order.reserve", {
      gatheringId: id,
      quantity: 3,
      items: [1, 2],
      persona,
      plan: { mode: "self" },
    }).items,
    [1, 2],
  );
  assert.throws(
    () =>
      validateOperation("order.reserve", {
        gatheringId: id,
        quantity: 2,
        items: [1, 2],
        persona,
        plan: { mode: "self" },
      }),
    /메뉴별/,
  );
  assert.throws(
    () =>
      validateOperation("order.reserve", {
        gatheringId: id,
        quantity: 1,
        items: [1.5],
        persona,
        plan: { mode: "self" },
      }),
    /메뉴별/,
  );
});
