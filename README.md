# Solieum Testnet Builder Bounty

My entry for the [Solieum Testnet Builder Bounty](https://dorahacks.io/hackathon/solieum-testnet-bounty/detail): testnet transfers with web3.js, a StudyLog CradleScript contract deployed on the public devnet, a fix for one of the vulnerable samples, and a write-up of what slowed me down.

- 2-minute video: [docs/demo.mp4](docs/demo.mp4) ([script and timings](docs/video-script.md))
- Task 4 write-up: [WRITEUP.md](WRITEUP.md)
- StudyLog devnet deployment notes: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

Task 1 runs on the Solieum testnet (chain id 6666), RPC `https://rpc.testnet.solieum.com/solana`, with test SOL. Task 2's native StudyLog program is deployed on the public devnet (chain id 1111), RPC `https://rpc.devnet.solieum.com/solana`, with test SEU. No mainnet funds or assets are used.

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
npm run task2:build       # builds the native StudyLog SBF program for Solieum's 1.18 runtime
npm run task2:devnet-deploy  # deploys StudyLog to devnet 1111 with test SEU
npm run task2:devnet-test    # calls the deployed SBF program and records real devnet transactions
npm run task3:test        # tests the fixed unsafe_math sample
```

The keypairs are read from `~/.solieum-bounty/`, so they stay out of git. Task 1 needs test SOL from the [testnet faucet](https://faucet.solieum.com/testnet/). The devnet deployment requires test SEU for the local test signer; Backpack is not asked for its private key or recovery phrase. The local task2 and task3 tests spin up a temporary ganache chain and need no wallet.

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
- solc 0.8.35; EVM bytecode 2,233 bytes; generated Solana Rust source 4,513 characters; compiled SBF program 79,544 bytes
- Build files: [`results/task2/`](results/task2/) (`studylog.evm.sol`, `studylog.solana.rs`, `abi.json`, `bytecode.txt`, `compile-result.json`)
- Screenshot: [Cradle Studio compile result](docs/screenshots/cradle-studylog-compiled.png)

I could not find a hosted test runner in Studio, so I took the EVM bytecode from Cradle and ran it on a local ganache chain (7.9.2, hardfork shanghai) with ethers 6. That is the setup behind this first table, not a public testnet.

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

### Public devnet deployment

The native Solana program generated from the same CradleScript source is now deployed on **Solieum public devnet, chain id 1111**, using test SEU only:

- **Program ID:** `6bHUGAs1Q9F3scxvjBT6i2jZvWgApDC4yaFBw9gCfm5M`
- **Program Explorer:** <https://explorer.solieum.com/address/6bHUGAs1Q9F3scxvjBT6i2jZvWgApDC4yaFBw9gCfm5M>
- **Program-data account:** `FU5d7WCR3TixYK26uGFXC3zYw1UAKMwefG2e166AbHci`
- **Upgrade authority:** test-only signer `5d2pPVHLn4VSKQv6FGYUCWa8Ew37e4YhV1JSHt18QZuZ`
- **Program file:** [`results/task2/studylog.so`](results/task2/studylog.so), 79,544 bytes
- **SHA-256:** `38f768212d756cf388b49385cef7764d7a3364724039da4268d9138ceca78435` — equal to the SHA-256 of the ELF read back from the program-data account
- **Deployment transaction:** [slot 3083, 2026-12-29 08:24:07 UTC+8](https://explorer.solieum.com/tx/2JPBicBUZepMgFQqMKF19Yg27ncFyKBeR1xGeVLkKnm9KZysuhPwrB8udmrVBEQZRVvD6M48riPNoB4JtSuATPqp); its logs contain `Deployed program 6bHUGAs1Q9F3scxvjBT6i2jZvWgApDC4yaFBw9gCfm5M`. All 109 deployment signatures are in [`results/task2/devnet-deployment.json`](results/task2/devnet-deployment.json).

This required bypassing two issues that are not contract bugs. Backpack was still simulating on its default RPC instead of the Solieum devnet `/solana` endpoint, and Cradle's hosted Studio had no Rust-to-SBF build worker (and its browser deploy later failed with `undefined buffer`). I built the generated Rust locally with `cargo-build-sbf 4.6.0`, `--arch v0`, `solana-program 1.18.26` and `borsh 0.10.3`; the current toolchain's default SBPFv3/v1 output was rejected by the devnet's 1.18.26 runtime. The Cargo source has the same generated code as [`results/task2/studylog.solana.rs`](results/task2/studylog.solana.rs); only the trailing blank line was trimmed. Full commands and diagnosis: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

The live devnet's `getChainInfo` advertises `deploys.fromBlock: 600`, and `getPrograms` lists this program as executable with four invocations. Older Cradle/Solieum notes say public programs only come from genesis; that statement is stale for devnet 1111 as observed on 2026-12-29.

After deployment I sent four real transactions **to the StudyLog SBF program** (there is also a separate test transfer that funds the second caller):

| Step | Time (UTC+8) | Slot | Transaction |
|---|---|---:|---|
| `Init` — creates state account, sets owner | 08:25:47 | 3099 | [2xnZ5cyA…GiWBKS](https://explorer.solieum.com/tx/2xnZ5cyAyPXrj6irHTrMjXtDMogWiAasFeRiWc9fcJfVoKvtDd1auQPmSUzRE89UGo3DRMe5wrJGEopttoGiWBKS) |
| `LogMinutes(30)` by owner | 08:25:53 | 3100 | [5GtAajhs…P5X](https://explorer.solieum.com/tx/5GtAajhsUP73FTvx44RVnHDNXAqdFuq4ZbMN19UEGAMKqK3dPVa4z7hP8KzEd61tu4uqEMCMUz8HwPfSHnnNhP5X) |
| `LogMinutes(15)` by a second caller | 08:26:04 | 3102 | [LPvjxVTP…2d4](https://explorer.solieum.com/tx/LPvjxVTPqYzruXe21wYRypdvg58BK7q6nE79kUwhxuCmHSAMbjeggc6dL5vRnVt1SUvcgQy4YZuL7awSaQWe2d4) |
| `SetGoal(90)` by owner | 08:26:11 | 3103 | [3UMTDkTG…we7X](https://explorer.solieum.com/tx/3UMTDkTGSzgwvMXCpQyXZ79jr2cp7spKq2Sw8HoCR3MLJTM5KBXz9N9mev4XXV3fEPTWdVbCyXoBe9XU3xYnwe7X) |

State account: [`A2fvciNUQUcjzyj8gkHpU3ZKk6aJadRWpj9FACCk6zN3`](https://explorer.solieum.com/address/A2fvciNUQUcjzyj8gkHpU3ZKk6aJadRWpj9FACCk6zN3) (1,077 bytes, 8,386,800 lamports rent). The final decoded state is `initialized: true`, owner `5d2p…QZuZ`, `dailyGoal: 90`, `totalMinutes: 45`, with 30 minutes for the owner and 15 for `AL5ZNZGgJngNsKpiQqC2yez6ZSiRJddR8HyvQo9LgXtk`. Every assertion, signature, slot, timestamp and decoded log is in [`results/task2/devnet-test-results.json`](results/task2/devnet-test-results.json). Re-run the calls with `npm run task2:devnet-test`.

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
