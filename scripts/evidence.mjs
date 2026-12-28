import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

// Keep the original receipts in results/ unchanged, even after repeated runs.
export function saveRun(name, result, path) {
  const stamp = new Date().toISOString().replaceAll(":", "-");
  const target = path ?? join("runs", name + "-" + stamp + ".json");
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
  return target;
}

export function malaysiaTime(date) {
  const local = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return local.toISOString().replace("Z", "+08:00");
}

export function checkUnaffordable(balance, amount) {
  if (!Number.isSafeInteger(balance) || balance < 0 ||
      !Number.isSafeInteger(amount) || amount <= balance) {
    throw new Error("Aborted: the test transfer must exceed the available balance.");
  }
}

export function checkRejection(record) {
  const { httpStatus, jsonRpcResponse: body, balanceBefore, balanceAfter, intendedAmountLamports } = record;
  checkUnaffordable(balanceBefore, intendedAmountLamports);
  if (!Number.isInteger(httpStatus) || httpStatus < 200 || httpStatus >= 300) {
    throw new Error("HTTP failure cannot prove a transaction rejection.");
  }
  if (body?.jsonrpc !== "2.0" || body.id !== 1) {
    throw new Error("Invalid JSON-RPC response or request ID.");
  }
  if (Object.hasOwn(body, "result") || record.unexpectedSuccess) {
    throw new Error("The network unexpectedly accepted the transfer.");
  }
  const logs = body.error?.data?.logs;
  if (body.error?.code !== -32002 || !Array.isArray(logs) ||
      !logs.some(line => typeof line === "string" && /insufficient lamports/i.test(line))) {
    throw new Error("Expected -32002 with an insufficient lamports log.");
  }
  if (balanceBefore !== balanceAfter) {
    throw new Error("Payer balance changed during the rejected transfer.");
  }
}

// A provider failure or a different revert must fail the test.
export async function expectRevert(call, name, args = []) {
  let actual;
  await assert.rejects(call, error => {
    assert.equal(error.code, "CALL_EXCEPTION");
    actual = error.revert?.name;
    assert.equal(actual, name);
    assert.deepEqual(Array.from(error.revert.args), args);
    return true;
  }, "Expected contract error " + name);
  return actual;
}
