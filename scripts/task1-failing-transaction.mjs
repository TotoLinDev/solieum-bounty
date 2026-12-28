import { Connection, Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { readFileSync } from "node:fs";
import { checkRejection, checkUnaffordable, malaysiaTime, saveRun } from "./evidence.mjs";
import { homedir } from "node:os";
import { join } from "node:path";

const RPC_URL = "https://rpc.testnet.solieum.com/solana";
const WALLET_DIR = join(homedir(), ".solieum-bounty");
const AMOUNT_LAMPORTS = 100_000_000_000;

const connection = new Connection(RPC_URL, "processed");
const payer = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(readFileSync(join(WALLET_DIR, "testnet-keypair.json"), "utf8"))),
);
const recipient = Keypair.fromSecretKey(
  Uint8Array.from(
    JSON.parse(readFileSync(join(WALLET_DIR, "testnet-recipient-keypair.json"), "utf8")),
  ),
).publicKey;

const balanceBefore = await connection.getBalance(payer.publicKey, "processed");
checkUnaffordable(balanceBefore, AMOUNT_LAMPORTS);
const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("processed");

// Intentionally unaffordable: the node should refuse it at admission.
const transaction = new Transaction({ feePayer: payer.publicKey, blockhash, lastValidBlockHeight }).add(
  SystemProgram.transfer({
    fromPubkey: payer.publicKey,
    toPubkey: recipient,
    lamports: AMOUNT_LAMPORTS,
  }),
);
transaction.sign(payer);

const attemptedAt = new Date();
const response = await fetch(RPC_URL, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "sendTransaction",
    params: [transaction.serialize().toString("base64"), { encoding: "base64" }],
  }),
});
const body = await response.json();
const balanceAfter = await connection.getBalance(payer.publicKey, "processed");

const result = {
  attemptedAtUTC: attemptedAt.toISOString(),
  attemptedAtUTC8: malaysiaTime(attemptedAt),
  rpc: RPC_URL,
  payer: payer.publicKey.toBase58(),
  recipient: recipient.toBase58(),
  intendedAmountLamports: AMOUNT_LAMPORTS,
  balanceBefore,
  balanceAfter,
  blockhash,
  httpStatus: response.status,
  jsonRpcResponse: body,
  unexpectedSuccess: Object.hasOwn(body ?? {}, "result"),
};

const outputPath = saveRun("task1-failure", result, process.argv[2]);
console.log(JSON.stringify(result, null, 2));
console.log("wrote:", outputPath);
checkRejection(result);
console.log("Confirmed insufficient funds and an unchanged payer balance.");
