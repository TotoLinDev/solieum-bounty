import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkRejection, checkUnaffordable, expectRevert, malaysiaTime, saveRun } from "../scripts/evidence.mjs";

const receipt = JSON.parse(readFileSync(new URL("../results/task1-failure.json", import.meta.url)));
test("the recorded failure matches the test condition", () => checkRejection(receipt));

for (const [name, modify, pattern] of [
  ["HTTP error", r => r.httpStatus = 503, /HTTP/],
  ["unexpected result", r => r.jsonRpcResponse = { jsonrpc: "2.0", id: 1, result: "accepted" }, /accepted/],
  ["unrelated RPC error", r => r.jsonRpcResponse.error.code = -32603, /-32002/],
  ["wrong simulation error", r => r.jsonRpcResponse.error.data.logs = ["program failed"], /lamports/],
  ["missing error detail", r => delete r.jsonRpcResponse.error.data, /lamports/],
  ["malformed response", r => r.jsonRpcResponse = null, /response/],
  ["mismatched request ID", r => r.jsonRpcResponse.id = 2, /request ID/],
  ["balance change", r => r.balanceAfter--, /balance changed/],
]) {
  test("rejects " + name, () => {
    const copy = structuredClone(receipt);
    modify(copy);
    assert.throws(() => checkRejection(copy), pattern);
  });
}

test("do not send the negative test if it might succeed", () => {
  for (const available of [100, 120, NaN, -1]) {
    assert.throws(() => checkUnaffordable(available, 100), /Aborted/);
  }
  assert.doesNotThrow(() => checkUnaffordable(99, 100));
});

test("display the archived UTC time in Malaysia without changing the instant", () => {
  const date = new Date(receipt.attemptedAtUTC8);
  assert.equal(malaysiaTime(date), "2026-12-26T17:30:21.343+08:00");
  assert.equal(Date.parse(malaysiaTime(date)), date.valueOf());
  assert.equal(malaysiaTime(new Date("2026-12-31T16:00:00Z")), "2027-01-01T00:00:00.000+08:00");
});

test("never replace an existing run", t => {
  const dir = mkdtempSync(join(tmpdir(), "studylog-evidence-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const target = join(dir, "runs", "test.json");
  saveRun("test", { version: 1 }, target);
  assert.throws(() => saveRun("test", { version: 2 }, target), { code: "EEXIST" });
  assert.deepEqual(JSON.parse(readFileSync(target, "utf8")), { version: 1 });
});

test("a provider outage is not a contract revert", async () => {
  const offline = Object.assign(new Error("offline"), { code: "NETWORK_ERROR" });
  await assert.rejects(expectRevert(Promise.reject(offline), "NotOwner"), { code: "ERR_ASSERTION" });
});

test("a revert with the wrong reason fails the test", async () => {
  const wrong = { code: "CALL_EXCEPTION", revert: { name: "InvalidInput", args: [] } };
  await assert.rejects(expectRevert(Promise.reject(wrong), "NotOwner"), { code: "ERR_ASSERTION" });
});
