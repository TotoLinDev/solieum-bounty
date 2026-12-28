import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expectRevert, saveRun } from "./evidence.mjs";
import ganache from "ganache";
import { BrowserProvider, ContractFactory } from "ethers";

const abi = JSON.parse(readFileSync("results/task2/abi.json", "utf8"));
const bytecode = readFileSync("results/task2/bytecode.txt", "utf8").trim();

const rawProvider = ganache.provider({
  logging: { quiet: true },
  chain: { hardfork: "shanghai" },
  wallet: { deterministic: true },
});
const provider = new BrowserProvider(rawProvider);
const owner = await provider.getSigner(0);
const other = await provider.getSigner(1);
const ownerAddress = await owner.getAddress();
const otherAddress = await other.getAddress();

const factory = new ContractFactory(abi, bytecode, owner);
const contract = await factory.deploy();
const deployReceipt = await contract.deploymentTransaction().wait();
const address = await contract.getAddress();

const transactions = [
  {
    step: "deploy StudyLog",
    txHash: contract.deploymentTransaction().hash,
    blockNumber: deployReceipt.blockNumber,
    gasUsed: deployReceipt.gasUsed.toString(),
  },
];
const tests = [];

function record(name, actual, expected) {
  assert.equal(actual, expected, `${name}: got ${actual}, expected ${expected}`);
  tests.push({ name, actual, expected, ok: true });
}

async function sendStep(step, tx) {
  const receipt = await tx.wait();
  transactions.push({
    step,
    txHash: tx.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
  });
  return receipt;
}

record("initial goal", Number(await contract.goal()), 60);
record("initial total", Number(await contract.total()), 0);
record("initial owner minutes", Number(await contract.minutesOf(ownerAddress)), 0);
record("initial second account minutes", Number(await contract.minutesOf(otherAddress)), 0);

const log30 = await contract.logMinutes(30);
await sendStep("logMinutes(30) by owner", log30);
record("owner minutes after 30", Number(await contract.minutesOf(ownerAddress)), 30);
record("total after 30", Number(await contract.total()), 30);

const log15 = await contract.connect(other).logMinutes(15);
await sendStep("logMinutes(15) by second account", log15);
record("second account minutes", Number(await contract.minutesOf(otherAddress)), 15);
record("total after 15 more", Number(await contract.total()), 45);

const setGoal = await contract.setGoal(90);
await sendStep("setGoal(90) by owner", setGoal);
record("goal after setGoal(90)", Number(await contract.goal()), 90);

const rejection = await expectRevert(contract.connect(other).setGoal.staticCall(120), "NotOwner");
record("non-owner setGoal rejected", rejection, "NotOwner");
const zeroMinutes = await expectRevert(contract.logMinutes.staticCall(0), "InvalidInput");
record("logMinutes(0) rejected", zeroMinutes, "InvalidInput");
const zeroGoal = await expectRevert(contract.setGoal.staticCall(0), "InvalidInput");
record("setGoal(0) rejected", zeroGoal, "InvalidInput");

record("final total", Number(await contract.total()), 45);
record("final goal", Number(await contract.goal()), 90);

// Rehearse the three demo calls on a fresh local instance using only the owner.
// Keep its receipts separate from the two-account test above.
const demo = await factory.deploy();
await demo.waitForDeployment();
const rehearsal = { localAddress: await demo.getAddress(), steps: [] };
for (const [method, value, event, args, minutes, goal] of [
  ["logMinutes", 30, "Logged", [ownerAddress, 30n, 30n], 30n, 60n],
  ["logMinutes", 15, "Logged", [ownerAddress, 15n, 45n], 45n, 60n],
  ["setGoal", 90, "GoalChanged", [ownerAddress, 90n], 45n, 90n],
]) {
  const tx = await demo[method](value);
  const receipt = await tx.wait();
  assert.equal(receipt.status, 1);
  const log = receipt.logs.find(item => item.fragment?.name === event);
  assert.ok(log, "Missing " + event);
  assert.deepEqual(Array.from(log.args), args);
  const state = await Promise.all([demo.minutesOf(ownerAddress), demo.total(), demo.goal()]);
  assert.deepEqual(state, [minutes, minutes, goal]);
  rehearsal.steps.push({
    action: method + "(" + value + ")", txHash: tx.hash, event,
    ownerMinutes: Number(state[0]), total: Number(state[1]), goal: Number(state[2]),
  });
}

const result = {
  testEnvironment: "local EVM via ganache 7.9.2 (hardfork shanghai)",
  contract: "StudyLog",
  address,
  owner: ownerAddress,
  secondAccount: otherAddress,
  tests,
  transactions,
  rehearsal,
  rejectedCalls: {
    nonOwnerSetGoal: rejection,
    logMinutesZero: zeroMinutes,
    setGoalZero: zeroGoal,
  },
};

console.log("wrote:", saveRun("task2-local", result));
console.log(JSON.stringify(result, null, 2));
await provider.destroy?.();
await rawProvider.disconnect?.();
