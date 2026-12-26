import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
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

let rejected = false;
let rejection = "";
try {
  await contract.connect(other).setGoal(120);
} catch (error) {
  rejected = true;
  rejection = error.shortMessage || error.message;
}
assert.equal(rejected, true, "non-owner setGoal must be rejected");
record("non-owner setGoal rejected", rejected, true);

let rejectedZero = false;
try {
  await contract.logMinutes(0);
} catch (error) {
  rejectedZero = true;
}
assert.equal(rejectedZero, true, "logMinutes(0) must be rejected");
record("logMinutes(0) rejected", rejectedZero, true);

record("final total", Number(await contract.total()), 45);
record("final goal", Number(await contract.goal()), 90);

const result = {
  testEnvironment: "local EVM via ganache 7.9.2 (hardfork shanghai)",
  contract: "StudyLog",
  address,
  owner: ownerAddress,
  secondAccount: otherAddress,
  tests,
  transactions,
  rejectedCalls: {
    nonOwnerSetGoal: rejection,
    logMinutesZero: "rejected (InvalidInput)",
  },
};

writeFileSync("results/task2/local-test-results.json", JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
await provider.destroy?.();
await rawProvider.disconnect?.();
