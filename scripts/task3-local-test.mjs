import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expectRevert, saveRun } from "./evidence.mjs";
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

const uninitialized = await expectRevert(contract.compute.staticCall(10), "InvalidInput");
record("compute rejected while rate = 0", uninitialized, "InvalidInput");
const zeroRate = await expectRevert(contract.setRate.staticCall(0), "InvalidInput");
record("setRate(0) rejected", zeroRate, "InvalidInput");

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
const overflow = await expectRevert(contract.scale.staticCall(maxUint64), "Panic", [0x11]);
record("scale(2^64-1) rejected instead of wrapping", overflow, "Panic");

const result = {
  testEnvironment: "local EVM via ganache 7.9.2 (hardfork shanghai)",
  contract: "UnsafeMath (fixed)",
  address,
  owner: await owner.getAddress(),
  tests,
  transactions,
};

console.log("wrote:", saveRun("task3-local", result));
console.log(JSON.stringify(result, null, 2));
await provider.destroy?.();
await rawProvider.disconnect?.();
