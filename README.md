# Solieum Testnet Builder Bounty

My entry for the [Solieum Testnet Builder Bounty](https://dorahacks.io/hackathon/solieum-testnet-bounty/detail): testnet transfers with web3.js, a CradleScript contract, a fix for one of the vulnerable samples, and a write-up of what slowed me down.

- 2-minute video: [docs/demo.mp4](docs/demo.mp4) ([script and timings](docs/video-script.md))
- Task 4 write-up: [WRITEUP.md](WRITEUP.md)

Everything here runs on the Solieum testnet (chain id 6666), RPC `https://rpc.testnet.solieum.com/solana`. Test SOL only, no mainnet funds.

## How to run

Node.js 22.18+ and npm.

```bash
npm install
npm run wallet:new     # makes testnet-only keypairs in ~/.solieum-bounty (outside this repo)
npm run check          # reads slot, genesis hash and version from the RPC
```

Send the printed **payer** address to the [testnet faucet](https://faucet.solieum.com/testnet/) to get 0.1 test SOL.

```bash
npm run task1:transfers   # sends three 0.001 SOL transfers, waits for confirmation, writes results/task1-transfers.json
npm run task1:fail        # tries an unaffordable transfer, writes results/task1-failure.json
npm run task2:test        # puts Cradle's EVM bytecode on a local chain and runs the StudyLog tests
npm run task3:test        # tests the fixed unsafe_math sample
```

The keypairs are read from `~/.solieum-bounty/`, so they stay out of git. The task2 and task3 tests spin up a temporary ganache chain and need no wallet.

## Task 1: testnet transfers and an error

I sent three 0.001 SOL transfers with `@solana/web3.js` 1.99.0 on 2026-12-26 (UTC+8). After each one I checked the signature with `getSignatureStatuses` and the balances with `getBalance`; all three ended up `confirmed`. The slot and `blockTime` in the table come from `getTransactionDetail`.

| # | Time (UTC+8) | Slot | Transaction | Block |
|---:|---|---:|---|---|
| 1 | 17:29:34 | 1158 | [67frdS34…C8SBp8M](https://explorer.testnet.solieum.com/tx/67frdS34Ehdixa39SWzMNsyDn75pZ5Gv1yGwWhckNARQn5Yf56kimCAsPqzknkCRri88TGxZJgd5U4DigC8SBp8M) | [1158](https://explorer.testnet.solieum.com/block/1158) |
| 2 | 17:29:38 | 1159 | [5rfv2T5n…Rutkfa](https://explorer.testnet.solieum.com/tx/5rfv2T5n7C4YLPGKyXB2v4NmSMZi4sUPAoSt39anvZQfmZXYHn7f1BpqEVgHfgqJwKgtvCANvbPQxrgGDHRutkfa) | [1159](https://explorer.testnet.solieum.com/block/1159) |
| 3 | 17:29:44 | 1160 | [3enHnpcH…sZ56GD](https://explorer.testnet.solieum.com/tx/3enHnpcH2ZZNyMzpkNCz6mwX6XScuy23Fssz3SiNM3Suajy76ptN9qEuofUZWwtvK761xG3MXffDdXr783sZ56GD) | [1160](https://explorer.testnet.solieum.com/block/1160) |

- Payer: `5d2pPVHLn4VSKQv6FGYUCWa8Ew37e4YhV1JSHt18QZuZ`
- Recipient: `9S1W3hxbrz4memuVcGNQboQzKhF1oACcRbcpLuxAo1Wj`
- 0.001 SOL per transfer (1,000,000 lamports)
- Balance: 100,000,000 → 96,985,000 lamports; recipient 0 → 3,000,000 lamports
- Raw results: [`results/task1-transfers.json`](results/task1-transfers.json)

I also tried to send 100 SOL from a wallet with 96,985,000 lamports. This is what Solieum returned:

```text
JSON-RPC error -32002: Transaction simulation failed: Error processing Instruction 0: custom program error: 0x1
Program 11111111111111111111111111111111 invoke [1]
Transfer: insufficient lamports 96980000, need 100000000000
Program 11111111111111111111111111111111 failed: custom program error: 0x1
```

The balance was 96,985,000 lamports before and after, so the rejected call cost nothing. Full response: [`results/task1-failure.json`](results/task1-failure.json).

## Task 2: StudyLog in CradleScript

I wrote [`contracts/studylog.cradle`](contracts/studylog.cradle) for this task. The owner sets a study goal. Any address can add its own study minutes, and three read actions return `minutesOf(who)`, `total()` and `goal()`.

- Built in Solve · Cradle Studio in CradleScript mode
- `evmOk: true`, `solanaOk: true`, 0 USVE findings
- solc 0.8.35; EVM bytecode 2,233 bytes; generated Solana program 4,513 bytes
- Build files: [`results/task2/`](results/task2/) (`studylog.evm.sol`, `studylog.solana.rs`, `abi.json`, `bytecode.txt`, `compile-result.json`)
- Screenshot: [Cradle Studio compile result](docs/screenshots/cradle-studylog-compiled.png)

I could not find a hosted test runner in Studio, so I took the EVM bytecode from Cradle and ran it on a local ganache chain (7.9.2, hardfork shanghai) with ethers 6. That is the setup behind the table below, not a public testnet.

| Step | Result |
|---|---|
| Deploy `StudyLog` | address `0xe78A0F7E598Cc8b0Bb87894B0F60dD2a88d6a8Ab` (local chain) |
| Initial state | goal 60, total 0 |
| `logMinutes(30)` by owner | owner minutes 30, total 30 |
| `logMinutes(15)` by a second account | that account 15, total 45 |
| `setGoal(90)` by owner | goal 90 |
| `setGoal(120)` by a non-owner | rejected |
| `logMinutes(0)` | rejected (`InvalidInput`) |

Full statements, accounts and transaction hashes are in [`results/task2/local-test-results.json`](results/task2/local-test-results.json). Run it with `npm run task2:test`.

**How would this reach Solieum?** CradleScript compiles to a native Solana program; the `.cradle` file here produced both Solidity and Solana code. Solieum runs a fork of Agave's SVM, so a program compiled for Solana should run unchanged. On Solieum's public networks the program set is fixed at launch: programs are registered when a node starts, not deployed by a transaction. This contract would therefore have to be part of that program set, for example when a chain is launched. After that, a wallet could sign transactions that call its actions. The bounty doesn't ask for a deployment. See the [developer docs](https://solieum.com/developers) and [Solve notes](https://solieum.com/solve).

## Task 3: fixing `unsafe_math`

- Original: [`contracts/unsafe_math.original.cradle`](contracts/unsafe_math.original.cradle)
- Fixed: [`contracts/unsafe_math.fixed.cradle`](contracts/unsafe_math.fixed.cradle)
- Before: `USVE-DIV-001` (error) for division by `rate`, and `USVE-ARITH-001` (error) for unchecked multiplication in `scale`; plus 4 note-level findings
- After: 0 findings, `ok: true`, `evmOk: true`, `solanaOk: true`

What I changed:

- `compute(x)` did `x / rate`. `rate` starts at 0 and `setRate` accepted 0, so that could divide by zero. I added `ensure(rate > 0, InvalidInput)` and switched to `checked_div`.
- `scale(x)` did `x * 1000000` with no check. I switched to `checked_mul`.
- `setRate(0)` now fails early through `ensure(r > 0, InvalidInput)`.
- I added the `RateSet`, `Computed` and `Scaled` events and a `totalValue()` read action to clear the four notes.

How could the original be abused? Anyone could call `compute` while the rate was still 0, and anyone could pass a huge `x` to `scale` that doesn't fit after multiplying by 1,000,000. In the EVM output these revert with Panic 18 or 17 (Solidity 0.8 adds runtime checks), but the CradleScript source has no such guard and USVE rated both findings High. My fix puts the checks in the source. See [`results/task3/original-behavior-probe.txt`](results/task3/original-behavior-probe.txt).

After the fix, `compute` before setting a rate is rejected; `setRate(0)` is rejected; `setRate(2)` then `compute(10)` returns 5 (also via `totalValue()`); `scale(3)` gives 3,000,000; and `scale(2^64-1)` is rejected instead of wrapping. The deployment and three state-changing transactions are in [`results/task3/local-test-results.json`](results/task3/local-test-results.json); compile results are in [`compile-before.json`](results/task3/compile-before.json) and [`compile-after.json`](results/task3/compile-after.json). Run it with `npm run task3:test`.

## Notes

- The public RPC doesn't provide `getTransaction` or `getBlock`, so the scripts use `getSignatureStatuses` / `getBalance` and the explorer.
- `getTransactionDetail` is a Solieum-specific RPC method. I use it for `blockTime` and `slot`.
- Times are the explorer's `blockTime`, shown in UTC+8.
