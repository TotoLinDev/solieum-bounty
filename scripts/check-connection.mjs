import { Connection } from "@solana/web3.js";

// The bounty's public testnet (chain id 6666).
const RPC_URL = "https://rpc.testnet.solieum.com/solana";
const connection = new Connection(RPC_URL, "processed");

const [slot, blockHeight, genesisHash, version] = await Promise.all([
  connection.getSlot("processed"),
  connection.getBlockHeight("processed"),
  connection.getGenesisHash(),
  connection.getVersion(),
]);

console.log("RPC:", RPC_URL);
console.log("slot:", slot);
console.log("blockHeight:", blockHeight);
console.log("genesisHash:", genesisHash);
console.log("version:", version);
