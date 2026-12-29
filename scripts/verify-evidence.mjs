// Offline consistency checks only. No network access, secrets, or writes.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url));
const result = (name) => JSON.parse(read("results/" + name + ".json"));
const readme = read("README.md").toString();
const transfers = result("task1-transfers").transfers;
assert.deepEqual(transfers.map(t => t.slot), [1158, 1159, 1160]);
assert.equal(new Set(transfers.map(t => t.signature)).size, 3);
for (const t of transfers) {
  assert.equal(t.lamports, 1000000);
  assert.equal(t.status, "success");
  assert.equal(t.confirmationStatus, "confirmed");
  assert.ok(readme.includes(t.explorerTx) && readme.includes(t.explorerBlock));
  const row = readme.split("\n").find(line => line.startsWith("| [" + t.slot + "]"));
  const signature = row?.match(/explorer\.solana\.com\/tx\/(\w+)\?cluster=devnet/);
  assert.ok(signature && row.includes("solscan.io/tx/" + signature[1] + "?cluster=devnet"));
}
const failure = result("task1-failure");
assert.equal(failure.jsonRpcResponse.error.code, -32002);
assert.equal(failure.balanceBefore, failure.balanceAfter);
console.log("Testnet 6666    3 transfers confirmed   |   -32002, no fee");

const deployment = result("task2/devnet-deployment");
const dev = result("task2/devnet-test-results");
assert.equal(deployment.chainId, 1111);
assert.equal(deployment.programId, dev.programId);
assert.ok(deployment.transactions.some(t => t.label === "Deploy program" &&
  t.signature === deployment.deploySignature && t.status === "confirmed"));
assert.ok(readme.includes(deployment.deployExplorerTx));
const bytes = read("results/task2/studylog.so");
const digest = createHash("sha256").update(bytes).digest("hex");
assert.equal(bytes.length, deployment.artifact.bytes);
assert.equal(digest, deployment.artifact.sha256);
assert.equal(digest, dev.onChainElfSha256);
console.log("Devnet 1111     " + dev.programId);
console.log("ELF verified    " + bytes.length + " bytes, matches recorded on-chain hash");
const calls = dev.transactions.filter(t => t.step !== "Fund second test caller");
assert.deepEqual(calls.map(t => t.slot), [3099, 3100, 3102, 3103]);
assert.equal(new Set(calls.map(t => t.signature)).size, 4);
for (const t of calls) {
  assert.equal(t.status, "success");
  assert.equal(t.confirmationStatus, "confirmed");
  assert.ok(t.logs.includes("Program " + dev.programId + " success"));
  assert.ok(readme.includes(t.explorerTx));
  console.log("Slot " + t.slot + "       " + t.step.split(" ")[0].padEnd(21) + "confirmed");
}
const state = dev.finalState;
assert.deepEqual([state.initialized, state.studyMinutes[state.owner],
  state.studyMinutes[dev.secondCaller], state.totalMinutes, state.dailyGoal],
  [true, 30, 15, 45, 90]);
assert.equal(dev.checks.length, 13);
assert.ok(dev.checks.every(check => check.ok));
console.log("Final state     30 + 15 = 45 minutes   |   goal 90");
const before = result("task3/compile-before");
assert.equal(before.findings.length, 6);
for (const file of ["task2/compile-result", "task3/compile-after"]) {
  const build = result(file);
  assert.ok(build.evmOk && build.solanaOk);
  assert.deepEqual(build.findings, []);
}
for (const [task, count] of [["task2", 13], ["task3", 7]]) {
  const tests = result(task + "/local-test-results").tests;
  assert.equal(tests.length, count);
  assert.ok(tests.every(test => test.ok));
}
console.log("USVE            6 findings resolved    |   20 local tests passed");
