import { test } from "node:test";
import assert from "node:assert/strict";
import { checkLicense, decidePlan, VALIDATE_URL } from "../scripts/license.mjs";

const seller = { storeId: 111, productIds: [222] };
const reply = (body, status = 200) => async () => ({ status, json: async () => body });
const good = { valid: true, error: null, license_key: { status: "active" }, meta: { store_id: 111, product_id: 222, customer_name: "Ann" } };

test("no key is the free plan without calling the server", async () => {
  let called = false;
  const r = await checkLicense("", { seller, fetchImpl: async () => { called = true; } });
  assert.equal(r.pro, false);
  assert.equal(called, false);
});

test("seller not configured never unlocks pro", async () => {
  const r = await checkLicense("k", { seller: { storeId: null }, fetchImpl: reply(good) });
  assert.equal(r.pro, false);
  assert.match(r.reason, /not configured/);
});

test("active key for this store and product is pro", async () => {
  let req;
  const r = await checkLicense("abc-123", { seller, fetchImpl: async (url, opts) => { req = { url, opts }; return reply(good)(); } });
  assert.equal(r.pro, true);
  assert.equal(req.url, VALIDATE_URL);
  assert.equal(req.opts.body, "license_key=abc-123");
});

test("invalid, expired, other-store and other-product keys are free", async () => {
  assert.equal((await checkLicense("k", { seller, fetchImpl: reply({ valid: false, error: "license_key not found." }, 404) })).pro, false);
  assert.equal((await checkLicense("k", { seller, fetchImpl: reply({ ...good, license_key: { status: "expired" } }) })).pro, false);
  assert.equal((await checkLicense("k", { seller, fetchImpl: reply({ ...good, meta: { ...good.meta, store_id: 999 } }) })).pro, false);
  assert.equal((await checkLicense("k", { seller, fetchImpl: reply({ ...good, meta: { ...good.meta, product_id: 999 } }) })).pro, false);
});

test("network failure falls back to free instead of throwing", async () => {
  const r = await checkLicense("k", { seller, fetchImpl: async () => { throw new Error("ECONNRESET"); } });
  assert.equal(r.pro, false);
  assert.match(r.reason, /could not reach/);
});

test("free plan is limited to fix and 1 task", () => {
  const p = decidePlan({ pro: false, mode: "requirements", maxTasks: "10" });
  assert.deepEqual([p.plan, p.mode, p.limit], ["free", "fix", 1]);
  assert.equal(p.notes.length, 1);
});

test("pro plan keeps the requested mode and limit", () => {
  assert.deepEqual(decidePlan({ pro: true, mode: "Run", maxTasks: "8" }), { plan: "pro", mode: "run", limit: 8, notes: [] });
  assert.equal(decidePlan({ pro: true, mode: "bogus", maxTasks: "x" }).mode, "fix");
  assert.equal(decidePlan({ pro: true, mode: "fix", maxTasks: "x" }).limit, 5);
});
