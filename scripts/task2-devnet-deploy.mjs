import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";

// Deploy with the standard Solana upgradeable loader. The public Solieum gateway limits each
// fee payer to a small number of transactions per minute, so writes are paid by short-lived
// signer-only fee payers. The wallet itself only funds the deployer and remains upgrade authority.
// This is the same flow Cradle's Solieum panel implements, with a Node Buffer and a retry loop.
const RPC_URL = "https://rpc.devnet.solieum.com/solana";
const RPC_ROOT = "https://rpc.devnet.solieum.com/";
const EXPLORER = "https://explorer.solieum.com";
const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const WALLET_DIR = join(homedir(), ".solieum-bounty");
const PROGRAM_FILE = "programs/studylog/target/deploy/studylog.so";
const OUT_FILE = "results/task2/devnet-deployment.json";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const payer = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(readFileSync(join(WALLET_DIR, "testnet-keypair.json"), "utf8"))),
);

function loadProgramKeypair() {
  const path = join(WALLET_DIR, "studylog-program-keypair.json");
  if (!existsSync(path)) {
    const generated = Keypair.generate();
    writeFileSync(path, JSON.stringify(Array.from(generated.secretKey)), { mode: 0o600 });
    return generated;
  }
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, "utf8"))));
}

const programKp = loadProgramKeypair();
const elf = readFileSync(PROGRAM_FILE);
if (elf.length < 4 || elf[0] !== 0x7f || elf[1] !== 0x45 || elf[2] !== 0x4c || elf[3] !== 0x46) {
  throw new Error(`${PROGRAM_FILE} is not an ELF file`);
}
const elfSha256 = createHash("sha256").update(elf).digest("hex");

let lastCall = 0;
const unwrap = (value) =>
  value && typeof value === "object" && !Array.isArray(value) && Object.hasOwn(value, "value")
    ? value.value
    : value;

async function solanaRpc(method, params) {
  for (let attempt = 0; ; attempt += 1) {
    const wait = lastCall + 450 - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    let response;
    try {
      response = await fetch(RPC_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (error) {
      if (attempt >= 12) throw error;
      console.log(`  ${method}: network wait — retrying the same request`);
      await sleep(1000);
      continue;
    }
    if (response.status === 429) {
      if (attempt >= 12) throw new Error(`${method}: HTTP 429 after 12 retries`);
      const seconds = Number(response.headers.get("retry-after")) || 5;
      console.log(`  ${method}: gateway rate limit — waiting ${seconds} s`);
      await sleep(seconds * 1000);
      continue;
    }
    if (!response.ok) throw new Error(`${method}: HTTP ${response.status}`);
    const body = await response.json();
    if (body.error) {
      const message = body.error.message || JSON.stringify(body.error);
      const limited = /rate limited[\s\S]*?try again in (\d+) s/i.exec(message);
      if (limited && attempt < 12) {
        const seconds = Number(limited[1]) + 1;
        console.log(`  ${method}: per-payer rate limit — waiting ${seconds} s`);
        await sleep(seconds * 1000);
        continue;
      }
      throw new Error(`${method}: ${message}${body.error.data ? ` ${JSON.stringify(body.error.data)}` : ""}`);
    }
    return body.result;
  }
}

async function rootRpc(method, params) {
  const response = await fetch(RPC_ROOT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = await response.json();
  if (body.error) throw new Error(`${method}: ${JSON.stringify(body.error)}`);
  return body.result;
}

async function getBalance(pubkey) {
  const result = await solanaRpc("getBalance", [pubkey.toBase58()]);
  return Number(unwrap(result));
}

let cachedBlockhash = null;
async function blockhash() {
  if (!cachedBlockhash || Date.now() - cachedBlockhash.at > 4000) {
    const result = await solanaRpc("getLatestBlockhash", []);
    const value = unwrap(result);
    cachedBlockhash = { ...value, at: Date.now() };
  }
  return cachedBlockhash;
}

async function waitForConfirmed(signature) {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const result = await solanaRpc("getSignatureStatuses", [[signature]]);
    const status = unwrap(result)[0];
    if (status?.err) throw new Error(`${signature} failed: ${JSON.stringify(status.err)}`);
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      return status;
    }
    await sleep(200);
  }
  throw new Error(`${signature} was not confirmed after 120 s`);
}

const transactions = [];
let needLamports = 0;
let programId = programKp.publicKey;
let authority = payer.publicKey;
let chunks = 0;
let ephemeralFeePayers = 0;

async function sendTx(label, instructions, feePayer, signers) {
  const bh = await blockhash();
  const tx = new Transaction({
    feePayer: feePayer.publicKey,
    blockhash: bh.blockhash,
    lastValidBlockHeight: bh.lastValidBlockHeight,
  }).add(...instructions);
  tx.sign(...signers);
  const signature = await solanaRpc("sendTransaction", [
    tx.serialize().toString("base64"),
    { encoding: "base64", skipPreflight: true },
  ]);
  const status = await waitForConfirmed(signature);
  transactions.push({ label, signature, explorer: `${EXPLORER}/tx/${signature}`, status: status.confirmationStatus });
  return signature;
}

const u32 = (value) => {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value >>> 0);
  return buffer;
};
const u64 = (value) => {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64LE(BigInt(value));
  return buffer;
};
const loaderIx = (keys, data) => new TransactionInstruction({ programId: LOADER, keys, data });

const chain = await rootRpc("getChainInfo", []);
if (Number(chain.chainId) !== 1111) throw new Error(`expected devnet 1111, got ${chain.chainId}`);
if (!chain.deploys || chain.deploys.fromBlock == null || Number(chain.blocks) + 1 < Number(chain.deploys.fromBlock)) {
  throw new Error(`this chain does not accept program deployments: ${JSON.stringify(chain.deploys)}`);
}
const existing = await solanaRpc("getAccountInfo", [programKp.publicKey.toBase58(), { encoding: "base64" }]);
if (unwrap(existing) !== null) throw new Error(`Program Id ${programKp.publicKey.toBase58()} already exists on this chain`);

const fee = Number(chain.flatFee) || 5000;
const perWindow = Number(chain.admission?.payerRate?.max) || 1;
const perWriter = perWindow > 1 ? perWindow - 1 : Infinity;
const chunkSize = 900;
const chunksTotal = Math.ceil(elf.length / chunkSize);
const rent = async (space) => Number(await solanaRpc("getMinimumBalanceForRentExemption", [space]));
const rentBuffer = await rent(37 + elf.length);
const rentProgram = await rent(36);
const rentProgramData = await rent(45 + elf.length);
const rent0 = await rent(0);

const deployer = Keypair.generate();
const buffer = Keypair.generate();
const payers = Number.isFinite(perWriter)
  ? Array.from({ length: Math.ceil(chunksTotal / perWriter) }, () => Keypair.generate())
  : [];
const payerFund = rent0 + 2 * fee * (Math.min(perWindow, chunksTotal) + 1);
const fundBatchSize = 7;
const fundBatches = Math.ceil(payers.length / fundBatchSize);
needLamports =
  rentBuffer +
  rentProgram +
  rentProgramData +
  payers.length * payerFund +
  fee * (6 + fundBatches + (payers.length ? 0 : chunksTotal)) +
  1_000_000;
chunks = chunksTotal;
ephemeralFeePayers = payers.length;

console.log(`Program: ${programKp.publicKey.toBase58()}`);
console.log(`ELF: ${elf.length} bytes, SHA-256 ${elfSha256}`);
console.log(`Plan: ${chunksTotal} writes, ${payers.length} ephemeral fee payers, ${needLamports} lamports to deployer`);

async function returnFunds() {
  for (const p of payers) {
    try {
      const balance = await getBalance(p.publicKey);
      if (balance > fee * 2) {
        await sendTx(
          `Return unused deployer funds from ${p.publicKey.toBase58().slice(0, 6)}`,
          [SystemProgram.transfer({ fromPubkey: p.publicKey, toPubkey: payer.publicKey, lamports: balance - fee * 2 })],
          p,
          [p],
        );
      }
    } catch (error) {
      console.warn(`Refund from ${p.publicKey.toBase58()} failed: ${error.message}`);
    }
  }
  try {
    const balance = await getBalance(deployer.publicKey);
    if (balance > fee * 2) {
      await sendTx(
        "Return unused deployer funds",
        [SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: payer.publicKey, lamports: balance - fee * 2 })],
        deployer,
        [deployer],
      );
    }
  } catch (error) {
    console.warn(`Refund from deployer failed: ${error.message}`);
  }
}

try {
  const startBalance = await getBalance(payer.publicKey);
  await sendTx(
    "Fund ephemeral deployer from test wallet",
    [SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: deployer.publicKey, lamports: needLamports })],
    payer,
    [payer],
  );

  await sendTx(
    "Create and initialize upload buffer",
    [
      SystemProgram.createAccount({
        fromPubkey: deployer.publicKey,
        newAccountPubkey: buffer.publicKey,
        lamports: rentBuffer,
        space: 37 + elf.length,
        programId: LOADER,
      }),
      loaderIx(
        [
          { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
          { pubkey: deployer.publicKey, isSigner: false, isWritable: false },
        ],
        u32(0),
      ),
    ],
    deployer,
    [deployer, buffer],
  );
  console.log("  upload buffer created");

  for (let i = 0; i < payers.length; i += fundBatchSize) {
    const batch = payers.slice(i, i + fundBatchSize);
    await sendTx(
      `Fund fee payers ${i + 1}-${i + batch.length} of ${payers.length}`,
      batch.map((p) =>
        SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: p.publicKey, lamports: payerFund }),
      ),
      deployer,
      [deployer],
    );
  }
  if (payers.length) console.log(`  funded ${payers.length} ephemeral fee payers`);

  for (let i = 0; i < chunksTotal; i += 1) {
    const offset = i * chunkSize;
    const part = elf.subarray(offset, Math.min(offset + chunkSize, elf.length));
    const payerIndex = payers.length ? Math.floor(i / perWriter) : 0;
    const writerPayer = payers.length ? payers[payerIndex] : deployer;
    await sendTx(
      `Write SBF chunk ${i + 1}/${chunksTotal}`,
      [
        loaderIx(
          [
            { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
            { pubkey: deployer.publicKey, isSigner: true, isWritable: false },
          ],
          Buffer.concat([u32(1), u32(offset), u64(part.length), part]),
        ),
      ],
      writerPayer,
      payers.length ? [writerPayer, deployer] : [deployer],
    );
    if ((i + 1) % 15 === 0 || i + 1 === chunksTotal) console.log(`  wrote ${i + 1}/${chunksTotal}`);
  }

  const [programData] = PublicKey.findProgramAddressSync([programKp.publicKey.toBuffer()], LOADER);
  await sendTx(
    "Deploy program",
    [
      SystemProgram.createAccount({
        fromPubkey: deployer.publicKey,
        newAccountPubkey: programKp.publicKey,
        lamports: rentProgram,
        space: 36,
        programId: LOADER,
      }),
      loaderIx(
        [
          { pubkey: deployer.publicKey, isSigner: true, isWritable: true },
          { pubkey: programData, isSigner: false, isWritable: true },
          { pubkey: programKp.publicKey, isSigner: true, isWritable: true },
          { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
          { pubkey: new PublicKey("SysvarRent111111111111111111111111111111111"), isSigner: false, isWritable: false },
          { pubkey: new PublicKey("SysvarC1ock11111111111111111111111111111111"), isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          { pubkey: deployer.publicKey, isSigner: true, isWritable: false },
        ],
        Buffer.concat([u32(2), u64(elf.length)]),
      ),
    ],
    deployer,
    [deployer, programKp],
  );

  await sendTx(
    "Transfer upgrade authority to test wallet",
    [
      loaderIx(
        [
          { pubkey: programData, isSigner: false, isWritable: true },
          { pubkey: deployer.publicKey, isSigner: true, isWritable: false },
          { pubkey: payer.publicKey, isSigner: false, isWritable: false },
        ],
        u32(4),
      ),
    ],
    deployer,
    [deployer],
  );
  await returnFunds();
  const finalAccount = await solanaRpc("getAccountInfo", [programKp.publicKey.toBase58(), { encoding: "base64" }]);
  if (!unwrap(finalAccount)?.executable) throw new Error("deployment finished but program is not executable");
  const endBalance = await getBalance(payer.publicKey);
  const deploySignature = transactions.find((tx) => tx.label === "Deploy program")?.signature;
  const result = {
    deployedAtUTC: new Date().toISOString(),
    network: "Solieum public devnet",
    chainId: 1111,
    rpc: RPC_URL,
    explorer: EXPLORER,
    programId: programKp.publicKey.toBase58(),
    programExplorer: `${EXPLORER}/address/${programKp.publicKey.toBase58()}`,
    programDataAddress: programData.toBase58(),
    deploySignature,
    deployExplorerTx: deploySignature ? `${EXPLORER}/tx/${deploySignature}` : null,
    upgradeAuthority: authority.toBase58(),
    authorityWallet: "external Backpack wallet Bkyi3RmXCanVtr3e9BEM9rGsqEmvvrdrRwSC6hpB8ejv remains separate",
    artifact: {
      file: PROGRAM_FILE,
      bytes: elf.length,
      sha256: elfSha256,
      compiler: "CradleScript compiler in Cradle Studio",
      toolchain: "cargo-build-sbf 4.6.0, platform-tools v1.58, --arch v0",
      crate: "solana-program 1.18.26 / borsh 0.10.3",
    },
    signer: payer.publicKey.toBase58(),
    balanceBeforeLamports: startBalance,
    balanceAfterLamports: endBalance,
    netLamports: startBalance - endBalance,
    chunks: chunksTotal,
    ephemeralFeePayers,
    transactionCount: transactions.length,
    transactions,
  };
  writeFileSync(OUT_FILE, `${JSON.stringify(result, null, 2)}\n`);
  console.log(`DEPLOYED ${programKp.publicKey.toBase58()}`);
  console.log(`wrote ${OUT_FILE}`);
} catch (error) {
  console.error(`Deployment failed: ${error.message}`);
  await returnFunds();
  writeFileSync(
    "results/task2/devnet-deployment-failure.json",
    `${JSON.stringify({ error: error.message, programId: programId.toBase58(), transactions }, null, 2)}\n`,
  );
  throw error;
}
