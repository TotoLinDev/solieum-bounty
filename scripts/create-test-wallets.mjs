import { Keypair } from "@solana/web3.js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// Testnet-only keypairs live outside the repository.
const walletDir = join(homedir(), ".solieum-bounty");
mkdirSync(walletDir, { recursive: true, mode: 0o700 });

function loadOrCreate(filename) {
  const file = join(walletDir, filename);
  if (existsSync(file)) {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(file, "utf8"))));
  }
  const keypair = Keypair.generate();
  writeFileSync(file, JSON.stringify(Array.from(keypair.secretKey)), { mode: 0o600 });
  return keypair;
}

const payer = loadOrCreate("testnet-keypair.json");
const recipient = loadOrCreate("testnet-recipient-keypair.json");

console.log("payer (fund this with testnet faucet):", payer.publicKey.toBase58());
console.log("recipient:", recipient.publicKey.toBase58());
console.log("keypairs saved under:", walletDir);
console.log("Never commit or share these keypair files.");
