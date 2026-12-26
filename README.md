# Solieum Testnet Builder Bounty

Work for the [Solieum — Solana Layer 2 Testnet Builder Bounty](https://dorahacks.io/hackathon/solieum-testnet-bounty/detail).

**Status: Task 1 complete. Task 2 and Task 3 are still to do.**

Network: Solieum public testnet, **chain id 6666**, RPC `https://rpc.testnet.solieum.com/solana`.
Test SOL has no value. Nothing here uses mainnet funds.

## Run it

Requirements: Node.js 22.18 or newer and npm.

```bash
npm install
npm run wallet:new     # creates testnet-only keypairs in ~/.solieum-bounty (outside this repo)
npm run check          # read-only connection check: slot, genesis hash, version
```

Send the printed **payer** address to the [testnet faucet](https://faucet.solieum.com/testnet/) to get 0.1 test SOL.

```bash
npm run task1:transfers   # sends three 0.001 SOL testnet transfers, waits for confirmation, writes results/task1-transfers.json
npm run task1:fail        # sends an intentionally unaffordable transfer, writes results/task1-failure.json
```

The scripts read keypairs from `~/.solieum-bounty/`. They are never committed; `.gitignore` also excludes common key file names.

## Task 1 — testnet transfers and error

Three transfers were sent with `@solana/web3.js` 1.99.0 on 2026-12-26 (UTC+8). Each result was read back with `getSignatureStatuses` and `getBalance`; transaction details and `blockTime` came from the explorer RPC. All three are `confirmed`.

| # | Time (UTC+8) | Slot | Transaction | Block |
|---:|---|---:|---|---|
| 1 | 17:29:34 | 1158 | [67frdS34…C8SBp8M](https://explorer.testnet.solieum.com/tx/67frdS34Ehdixa39SWzMNsyDn75pZ5Gv1yGwWhckNARQn5Yf56kimCAsPqzknkCRri88TGxZJgd5U4DigC8SBp8M) | [1158](https://explorer.testnet.solieum.com/block/1158) |
| 2 | 17:29:38 | 1159 | [5rfv2T5n…Rutkfa](https://explorer.testnet.solieum.com/tx/5rfv2T5n7C4YLPGKyXB2v4NmSMZi4sUPAoSt39anvZQfmZXYHn7f1BpqEVgHfgqJwKgtvCANvbPQxrgGDHRutkfa) | [1159](https://explorer.testnet.solieum.com/block/1159) |
| 3 | 17:29:44 | 1160 | [3enHnpcH…sZ56GD](https://explorer.testnet.solieum.com/tx/3enHnpcH2ZZNyMzpkNCz6mwX6XScuy23Fssz3SiNM3Suajy76ptN9qEuofUZWwtvK761xG3MXffDdXr783sZ56GD) | [1160](https://explorer.testnet.solieum.com/block/1160) |

- Payer: `5d2pPVHLn4VSKQv6FGYUCWa8Ew37e4YhV1JSHt18QZuZ`
- Recipient: `9S1W3hxbrz4memuVcGNQboQzKhF1oACcRbcpLuxAo1Wj`
- Amount per transfer: 0.001 SOL (1,000,000 lamports)
- Balance: 100,000,000 → 96,985,000 lamports; recipient 0 → 3,000,000 lamports
- Machine-readable results: [`results/task1-transfers.json`](results/task1-transfers.json)

**Intentionally failing transaction:** I tried to transfer 100,000,000,000 lamports with a 96,985,000-lamport balance. Solieum refused it at submission:

```text
JSON-RPC error -32002: Transaction simulation failed: Error processing Instruction 0: custom program error: 0x1
Program 11111111111111111111111111111111 invoke [1]
Transfer: insufficient lamports 96980000, need 100000000000
Program 11111111111111111111111111111111 failed: custom program error: 0x1
```

Balance before and after: both 96,985,000 lamports (no fee). Full response: [`results/task1-failure.json`](results/task1-failure.json).

## Notes

- The public RPC does not provide `getTransaction` or `getBlock`; the scripts use `getSignatureStatuses` / `getBalance` and the explorer.
- `getTransactionDetail` is a Solieum-specific RPC method used here to read `blockTime` and `slot`.
- Transaction timestamps come from the explorer's `blockTime` and are shown in UTC+8.
- This repository is in progress; Task 2 (CradleScript contract) and Task 3 (fix a vulnerable sample) will be added here.
