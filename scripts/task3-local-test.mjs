import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import ganache from "ganache";
import { BrowserProvider, ContractFactory } from "ethers";

const abi = JSON.parse(readFileSync("results/task3/abi.json", "utf8"));
const bytecode = readFileSync("results/task3/bytecode.txt", "utf8").trim();

const rawProvider = ganache.provider({
  logging: { quiet: true },
  chain: { hardfork: "shanghai" },
  wallet: { deterministic: true },
});
const provider = new BrowserProvider(rawProvider);
const owner = await provider.getSigner(0);

const factory = new ContractFactory(abi, bytecode, owner);
const contract = await factory.deploy();
const deployReceipt = await contract.deploymentTransaction().wait();
const address = await contract.getAddress();

const transactions = [
  {
    step: "deploy UnsafeMath (fixed)",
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

let zeroRateRejected = false;
console.error("testing compute while rate = 0");
try {
  await contract.compute.staticCall(10);
} catch (error) {
  zeroRateRejected = true;
}
assert.equal(zeroRateRejected, true, "compute must reject when rate is 0");
record("compute rejected while rate = 0", zeroRateRejected, true);

let zeroSetRateRejected = false;
console.error("testing setRate(0)");
try {
  await contract.setRate.staticCall(0);
} catch (error) {
  zeroSetRateRejected = true;
}
assert.equal(zeroSetRateRejected, true, "setRate(0) must be rejected");
record("setRate(0) rejected", zeroSetRateRejected, true);

console.error("sending setRate(2)");
const setRate = await contract.setRate(2);
await sendStep("setRate(2)", setRate);
record("rate after setRate(2)", Number(await contract.rate()), 2);

console.error("sending compute(10) with rate 2");
const compute = await contract.compute(10);
await sendStep("compute(10)", compute);
record("total after compute(10) with rate 2", Number(await contract.total()), 5);
record("computed value exposed by totalValue()", Number(await contract.totalValue()), 5);

const scale = await contract.scale(3);
await sendStep("scale(3)", scale);
record("total after scale(3)", Number(await contract.total()), 3_000_000);

const maxUint64 = 2n ** 64n - 1n;
let overflowRejected = false;
try {
  await contract.scale.staticCall(maxUint64);
} catch (error) {
  overflowRejected = true;
}
assert.equal(overflowRejected, true, "scale(2^64-1) must revert on overflow");
record("scale(2^64-1) rejected instead of wrapping", overflowRejected, true);

const result = {
  testEnvironment: "local EVM via ganache 7.9.2 (hardfork shanghai)",
  contract: "UnsafeMath (fixed)",
  address,
  owner: await owner.getAddress(),
  tests,
  transactions,
};

writeFileSync("results/task3/local-test-results.json", JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
await provider.destroy?.();
await rawProvider.disconnect?.();
