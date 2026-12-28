import { Connection, Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { readFileSync } from "node:fs";
import { malaysiaTime, saveRun } from "./evidence.mjs";
import { homedir } from "node:os";
import { join } from "node:path";

const RPC_URL = "https://rpc.testnet.solieum.com/solana";
const RPC_ROOT = "https://rpc.testnet.solieum.com/";
const WALLET_DIR = join(homedir(), ".solieum-bounty");
const TRANSFER_LAMPORTS = 1_000_000;
const TRANSFER_COUNT = 3;

const connection = new Connection(RPC_URL, "processed");
const payer = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(readFileSync(join(WALLET_DIR, "testnet-keypair.json"), "utf8"))),
);
const recipient = Keypair.fromSecretKey(
  Uint8Array.from(
    JSON.parse(readFileSync(join(WALLET_DIR, "testnet-recipient-keypair.json"), "utf8")),
  ),
).publicKey;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function rpc(method, params) {
  const response = await fetch(RPC_ROOT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
  if (body.error) throw new Error(JSON.stringify(body.error));
  return body.result;
}

async function waitForConfirmed(signature) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const { value } = await connection.getSignatureStatuses([signature]);
    const status = value[0];
    if (status?.err) throw new Error(`${signature} failed: ${JSON.stringify(status.err)}`);
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      return status;
    }
    await sleep(1000);
  }
  throw new Error(`${signature} was not confirmed after 120 s`);
}

const startBalance = await connection.getBalance(payer.publicKey, "processed");
const recipientStart = await connection.getBalance(recipient, "processed");
console.log("payer:", payer.publicKey.toBase58());
console.log("recipient:", recipient.toBase58());
console.log("balance before (lamports):", startBalance);
console.log("recipient before (lamports):", recipientStart);

const transfers = [];

for (let i = 1; i <= TRANSFER_COUNT; i += 1) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("processed");
  const transaction = new Transaction({ feePayer: payer.publicKey, blockhash, lastValidBlockHeight }).add(
    SystemProgram.transfer({
      fromPubkey: payer.publicKey,
      toPubkey: recipient,
      lamports: TRANSFER_LAMPORTS,
    }),
  );
  transaction.sign(payer);

  const signature = await connection.sendRawTransaction(transaction.serialize());
  console.log("Submitted:", signature);
  const status = await waitForConfirmed(signature);
  const detail = await rpc("getTransactionDetail", [signature]);
  if (detail?.status !== "success" || !Number.isSafeInteger(detail.slot) ||
      detail.slot < 0 || !Number.isSafeInteger(detail.blockTime) || detail.blockTime <= 0) {
    throw new Error(`Missing or invalid confirmed transaction details for ${signature}`);
  }
  const blockTime = detail.blockTime;

  const row = {
    index: i,
    signature,
    slot: detail.slot,
    blockTimeUnix: blockTime,
    timeUTC: new Date(blockTime * 1000).toISOString(),
    timeUTC8: malaysiaTime(new Date(blockTime * 1000)).slice(0, 19).replace("T", " ") + " UTC+8",
    lamports: TRANSFER_LAMPORTS,
    status: detail.status,
    confirmationStatus: status.confirmationStatus,
    explorerTx: `https://explorer.testnet.solieum.com/tx/${signature}`,
    explorerBlock: `https://explorer.testnet.solieum.com/block/${detail.slot}`,
  };
  transfers.push(row);
  console.log(`[${i}] ${JSON.stringify(row)}`);
  await sleep(1000);
}

const finalBalance = await connection.getBalance(payer.publicKey, "processed");
const recipientFinal = await connection.getBalance(recipient, "processed");
const result = {
  rpc: RPC_URL,
  payer: payer.publicKey.toBase58(),
  recipient: recipient.toBase58(),
  transferLamports: TRANSFER_LAMPORTS,
  balanceBefore: startBalance,
  balanceAfter: finalBalance,
  recipientBefore: recipientStart,
  recipientAfter: recipientFinal,
  transfers,
};

const outputPath = saveRun("task1-transfers", result, process.argv[2]);
console.log("balance after (lamports):", finalBalance);
console.log("recipient after (lamports):", recipientFinal);
console.log("wrote:", outputPath);
