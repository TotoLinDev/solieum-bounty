import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";

// The public devnet (chain 1111) is where studylog.cradle's SBF program is deployed.
// The /solana endpoint speaks Solana's JSON-RPC shapes. Transaction timestamps and slots
// come from the root gateway's getTransactionDetail, as in task 1.
const RPC_URL = "https://rpc.devnet.solieum.com/solana";
const RPC_ROOT = "https://rpc.devnet.solieum.com/";
const EXPLORER = "https://explorer.solieum.com";
const WALLET_DIR = join(homedir(), ".solieum-bounty");
const STATE_SPACE = 53 + 1024; // StudyLogState (53 B) + room for studyMinutes entries (40 B each)
const SECOND_ACCOUNT_LAMPORTS = 10_000_000; // test-only; the second account only pays its own fee

const connection = new Connection(RPC_URL, "processed");
const payer = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(readFileSync(join(WALLET_DIR, "testnet-keypair.json"), "utf8"))),
);

const deploymentFile = "results/task2/devnet-deployment.json";
const deployment = JSON.parse(readFileSync(deploymentFile, "utf8"));
const programId = new PublicKey(process.argv[2] ?? deployment.programId);
const outputPath = process.argv[3] ?? "results/task2/devnet-test-results.json";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function rpc(method, params) {
  const response = await fetch(RPC_ROOT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = await response.json();
  if (body.error) throw new Error(`${method}: ${JSON.stringify(body.error)}`);
  return body.result;
}

function u64le(value) {
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64LE(BigInt(value));
  return bytes;
}

function readU64(buffer, offset) {
  return Number(buffer.readBigUInt64LE(offset));
}

function decodeStudyLog(buffer) {
  let offset = 0;
  const owner = new PublicKey(buffer.subarray(offset, (offset += 32))).toBase58();
  const dailyGoal = readU64(buffer, offset);
  offset += 8;
  const totalMinutes = readU64(buffer, offset);
  offset += 8;
  const mapLength = buffer.readUInt32LE(offset);
  offset += 4;
  const studyMinutes = {};
  for (let i = 0; i < mapLength; i += 1) {
    const who = new PublicKey(buffer.subarray(offset, (offset += 32))).toBase58();
    studyMinutes[who] = readU64(buffer, offset);
    offset += 8;
  }
  const initialized = buffer[offset] === 1;
  return { owner, dailyGoal, totalMinutes, studyMinutes, initialized };
}

async function readState(state) {
  const account = await connection.getAccountInfo(state, "processed");
  if (!account) throw new Error(`state account ${state.toBase58()} is missing`);
  return decodeStudyLog(account.data);
}

async function waitForConfirmed(signature) {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const { value } = await connection.getSignatureStatuses([signature]);
    const status = value[0];
    if (status?.err) throw new Error(`${signature} failed: ${JSON.stringify(status.err)}`);
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      return status;
    }
    await sleep(500);
  }
  throw new Error(`${signature} was not confirmed after 120 s`);
}

const transactions = [];
const checks = [];

function record(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  checks.push({ name, actual, expected, ok });
  if (!ok) throw new Error(`${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

async function sendTx(label, tx, signers) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("processed");
  tx.feePayer = signers[0].publicKey;
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.sign(...signers);
  const signature = await connection.sendRawTransaction(tx.serialize());
  const status = await waitForConfirmed(signature);
  const detail = await rpc("getTransactionDetail", [signature]);
  const row = {
    step: label,
    signature,
    explorerTx: `${EXPLORER}/tx/${signature}`,
    slot: detail.slot,
    blockTimeUnix: detail.blockTime,
    timeUTC: new Date(detail.blockTime * 1000).toISOString(),
    timeUTC8: `${new Date((detail.blockTime + 8 * 3600) * 1000).toISOString().slice(0, 19).replace("T", " ")} UTC+8`,
    status: detail.status,
    confirmationStatus: status.confirmationStatus,
    feePayer: detail.feePayer ?? null,
    fee: detail.fee ?? null,
    logs: detail.logs ?? [],
  };
  transactions.push(row);
  console.log(`[${label}] ${signature} (${row.confirmationStatus})`);
  return row;
}

function programIx(caller, state, data) {
  return new TransactionInstruction({
    programId,
    keys: [
      { pubkey: caller, isSigner: true, isWritable: true },
      { pubkey: state, isSigner: false, isWritable: true },
    ],
    data,
  });
}

async function call(label, caller, state, data) {
  const tx = new Transaction().add(programIx(caller.publicKey, state, data));
  return sendTx(label, tx, [caller]);
}

const executable = await connection.getAccountInfo(programId, "processed");
if (!executable?.executable) throw new Error(`${programId.toBase58()} is not executable on devnet`);
const chainInfo = await rpc("getChainInfo", []);
if (chainInfo.chainId !== 1111) throw new Error(`expected devnet chain 1111, got ${chainInfo.chainId}`);
const [programDataAddress] = PublicKey.findProgramAddressSync([programId.toBuffer()], new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111"));
const programDataAccount = await connection.getAccountInfo(programDataAddress, "processed");
if (!programDataAccount) throw new Error("program-data account is missing");
const onChainElfHash = createHash("sha256").update(programDataAccount.data.subarray(45)).digest("hex");
if (deployment.artifact?.sha256) {
  record("deployed ELF matches built .so", onChainElfHash, deployment.artifact.sha256);
}

const seed = `studylog-${Date.now().toString(36)}`;
const state = await PublicKey.createWithSeed(payer.publicKey, seed, programId);
const rent = await connection.getMinimumBalanceForRentExemption(STATE_SPACE);
const second = Keypair.generate();

try {
  const initTx = new Transaction().add(
    SystemProgram.createAccountWithSeed({
      fromPubkey: payer.publicKey,
      newAccountPubkey: state,
      basePubkey: payer.publicKey,
      seed,
      lamports: rent,
      space: STATE_SPACE,
      programId,
    }),
    programIx(payer.publicKey, state, Buffer.from([0])),
  );
  await sendTx("Init (creates state account + sets owner)", initTx, [payer]);
  let current = await readState(state);
  record("initialized", current.initialized, true);
  record("initial owner", current.owner, payer.publicKey.toBase58());
  record("initial goal", current.dailyGoal, 60);
  record("initial total", current.totalMinutes, 0);

  await call("LogMinutes(30) by owner", payer, state, Buffer.concat([Buffer.from([1]), u64le(30)]));
  current = await readState(state);
  record("owner minutes after 30", current.studyMinutes[payer.publicKey.toBase58()], 30);
  record("total after 30", current.totalMinutes, 30);

  const funding = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: payer.publicKey,
      toPubkey: second.publicKey,
      lamports: SECOND_ACCOUNT_LAMPORTS,
    }),
  );
  await sendTx("Fund second test caller", funding, [payer]);

  await call(
    "LogMinutes(15) by second caller",
    second,
    state,
    Buffer.concat([Buffer.from([1]), u64le(15)]),
  );
  current = await readState(state);
  record("second caller minutes", current.studyMinutes[second.publicKey.toBase58()], 15);
  record("total after 15 more", current.totalMinutes, 45);

  await call("SetGoal(90) by owner", payer, state, Buffer.concat([Buffer.from([2]), u64le(90)]));
  current = await readState(state);
  record("goal after SetGoal(90)", current.dailyGoal, 90);
  record("final total", current.totalMinutes, 45);
  record("final owner minutes", current.studyMinutes[payer.publicKey.toBase58()], 30);
  record("final second caller minutes", current.studyMinutes[second.publicKey.toBase58()], 15);

  const result = {
    testEnvironment: "Solieum public devnet (chain 1111), SBF program deployed via the upgradeable loader",
    rpc: RPC_URL,
    explorer: EXPLORER,
    programId: programId.toBase58(),
    programExplorer: `${EXPLORER}/address/${programId.toBase58()}`,
    programDataAddress: programDataAddress.toBase58(),
    onChainElfSha256: onChainElfHash,
    stateAccount: state.toBase58(),
    stateSeed: seed,
    stateExplorer: `${EXPLORER}/address/${state.toBase58()}`,
    stateSpace: STATE_SPACE,
    stateRentLamports: rent,
    deployer: payer.publicKey.toBase58(),
    secondCaller: second.publicKey.toBase58(),
    finalState: current,
    checks,
    transactions,
  };
  writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify({ programId: result.programId, stateAccount: result.stateAccount, finalState: current }, null, 2));
  console.log("wrote:", outputPath);
} catch (error) {
  console.error(error);
  writeFileSync(
    "results/task2/devnet-test-failure.json",
    `${JSON.stringify({ programId: programId.toBase58(), stateAccount: state.toBase58(), error: error.message, transactions }, null, 2)}\n`,
  );
  throw error;
}
