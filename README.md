# StudyLog · Solieum Testnet Builder Bounty

StudyLog records each account’s study minutes and lets the owner set a shared goal. This repository also contains a transfer script, a corrected CradleScript sample and [six findings from the developer workflow](WRITEUP.md).

| [Bounty task](https://dorahacks.io/hackathon/solieum-testnet-bounty/detail) | Evidence | Status |
|---|---|---|
| 1 · Transfers on Testnet 6666 | [Three transfers and one rejection](#transfers) | Recorded on 26 December 2026 |
| 2 · StudyLog on Devnet 1111 | [Source, build and local tests](#studylog) | Public deployment and three calls pending |
| 3 · Fix a sample | [Original and corrected versions](#sample) | 0 remaining compiler findings |
| 4 · Developer feedback | [Reproduction notes](WRITEUP.md) | Updated 28 December 2026 |

[Earlier walkthrough](docs/demo.mp4) · [Recording notes and corrections](docs/video-script.md). This recording covers the local contract tests. A new recording will need to show the Devnet program and calls.

## Run the checks

Use Node.js 22.18 or later with npm. The following commands run the receipt tests and both local contracts without a wallet or public RPC connection.

```sh
npm ci
npm test
```

To run the transfer demo separately, first check connectivity and generate two test-only keypairs. Use only the printed payer address with the [Testnet faucet](https://faucet.solieum.com/testnet/).

```sh
npm run check
npm run wallet:new
# After funding the payer with test SOL
npm run task1:transfers
npm run task1:fail
```

The last two commands send transactions on **Solieum Testnet 6666**. The scripts read local test keys from `~/.solieum-bounty/`. Never share the key files. New receipts go to timestamped files in the ignored `runs/` directory. The original evidence stays in `results/`.

<a id="transfers"></a>

## Task 1 · Transfers and rejection

The [transfer script](scripts/task1-transfers.mjs) used `@solana/web3.js` 1.99.0 to send 0.001 test SOL three times through `https://rpc.testnet.solieum.com/solana`. All three transfers reached `confirmed`. The timestamps below come from `getTransactionDetail` on Solieum. The last column links to the separate Solana Devnet transaction that records the block’s settlement.

| 26 Dec 2026 (UTC+8) | Transfer | Solieum block | Settlement to Solana |
|---|---|---:|---|
| 17:29:34 | [67frdS34…C8SBp8M](https://explorer.testnet.solieum.com/tx/67frdS34Ehdixa39SWzMNsyDn75pZ5Gv1yGwWhckNARQn5Yf56kimCAsPqzknkCRri88TGxZJgd5U4DigC8SBp8M) | [1158](https://explorer.testnet.solieum.com/block/1158) | [Explorer](https://explorer.solana.com/tx/36c73nZ7VDd9xayQEcG7nRn1dA4FBnbX4xbMTKnKA2HWg1At8iGjhHfLMgVHHVZoP5NqBHPBnwSmnYk9XWZwxJny?cluster=devnet) · [Solscan](https://solscan.io/tx/36c73nZ7VDd9xayQEcG7nRn1dA4FBnbX4xbMTKnKA2HWg1At8iGjhHfLMgVHHVZoP5NqBHPBnwSmnYk9XWZwxJny?cluster=devnet) |
| 17:29:38 | [5rfv2T5n…HRutkfa](https://explorer.testnet.solieum.com/tx/5rfv2T5n7C4YLPGKyXB2v4NmSMZi4sUPAoSt39anvZQfmZXYHn7f1BpqEVgHfgqJwKgtvCANvbPQxrgGDHRutkfa) | [1159](https://explorer.testnet.solieum.com/block/1159) | [Explorer](https://explorer.solana.com/tx/SVfaikqXbX1tieeZpZip2yykjszm6DDXZVnibm5uiRug4UNUwaa9c4LcCN1uaginbZUmDnbEExt85hAoRea9gmk?cluster=devnet) · [Solscan](https://solscan.io/tx/SVfaikqXbX1tieeZpZip2yykjszm6DDXZVnibm5uiRug4UNUwaa9c4LcCN1uaginbZUmDnbEExt85hAoRea9gmk?cluster=devnet) |
| 17:29:44 | [3enHnpcH…3sZ56GD](https://explorer.testnet.solieum.com/tx/3enHnpcH2ZZNyMzpkNCz6mwX6XScuy23Fssz3SiNM3Suajy76ptN9qEuofUZWwtvK761xG3MXffDdXr783sZ56GD) | [1160](https://explorer.testnet.solieum.com/block/1160) | [Explorer](https://explorer.solana.com/tx/544vKpbk32uxu5LWxGzAjdKVEYeBoazKgoLcemS8v92Azm6Vt4Cr7x7anvCmu8idVkd8ZuhTKH52Sz7pQh8oaGEQ?cluster=devnet) · [Solscan](https://solscan.io/tx/544vKpbk32uxu5LWxGzAjdKVEYeBoazKgoLcemS8v92Azm6Vt4Cr7x7anvCmu8idVkd8ZuhTKH52Sz7pQh8oaGEQ?cluster=devnet) |

The [transfer receipts](results/task1-transfers.json) show these balances in lamports. The payer spent 3,000,000 on transfers and 15,000 on fees.

| Account | Before | After |
|---|---:|---:|
| Payer `5d2pPVHLn4VSKQv6FGYUCWa8Ew37e4YhV1JSHt18QZuZ` | 100,000,000 | 96,985,000 |
| Recipient `9S1W3hxbrz4memuVcGNQboQzKhF1oACcRbcpLuxAo1Wj` | 0 | 3,000,000 |

The [rejection script](scripts/task1-failing-transaction.mjs) requested 100 test SOL with only 96,985,000 lamports available. Solieum returned the following error.

```text
JSON-RPC error -32002: Transaction simulation failed: Error processing Instruction 0: custom program error: 0x1
Program 11111111111111111111111111111111 invoke [1]
Transfer: insufficient lamports 96980000, need 100000000000
Program 11111111111111111111111111111111 failed: custom program error: 0x1
```

The balance was 96,985,000 lamports before and after, so the rejected call cost nothing. See the [full response](results/task1-failure.json).

The original receipt’s `attemptedAtUTC8` value ends in `Z`, so that timestamp is UTC. It corresponds to 17:30:21.343 in Malaysia. New receipts include both UTC and UTC+8. The script checks the balance before signing and exits with an error unless the RPC reports insufficient lamports with code `-32002` and the balance stays unchanged.

<a id="studylog"></a>

## Task 2 · StudyLog in CradleScript

The [StudyLog contract](contracts/studylog.cradle) stores each account’s minutes independently. Use `minutesOf(who)` to read one account, `total()` for the combined minutes and `goal()` for the current target.

### Build and local checks

The [archived build](results/task2/compile-result.json) from [Cradle Studio](https://cradle.solvelang.com/) reports `evmOk` and `solanaOk` with no USVE findings. The EVM creation bytecode is 2,232 bytes after decoding the hex. The generated [Rust source](results/task2/studylog.solana.rs) is 4,825 UTF-8 bytes (4,513 characters). The [native SBF build](program/README.md) produced a 97,624-byte program. The generated Rust handler passed the in-memory test for the same three calls planned for Devnet.

[Compile screenshot](docs/screenshots/cradle-studylog-compiled.png) · [Build files](results/task2/) · [Local test receipts](results/task2/local-test-results.json)

`npm run task2:test` loads the archived bytecode into Ganache 7.9.2 with the Shanghai hard fork. The table shows the original two-account run on that temporary EVM. The current tests also check `setGoal(0)` and verify each rejection by its contract error name.

| Step | Result |
|---|---|
| Deploy `StudyLog` | address `0xe78A0F7E598Cc8b0Bb87894B0F60dD2a88d6a8Ab` (local chain) |
| Initial state | goal 60, total 0 |
| `logMinutes(30)` by owner | owner minutes 30, total 30 |
| `logMinutes(15)` by a second account | that account 15, total 45 |
| `setGoal(90)` by owner | goal 90 |
| `setGoal(120)` by a non-owner | rejected (`NotOwner`) |
| `logMinutes(0)` | rejected (`InvalidInput`) |

### Public Devnet verification pending

The [current task](https://solieum.com/events) requires a separate deployment with **Solieum Devnet (1111)** selected in Studio. It uses [test SEU](https://faucet.solieum.com/). The local EVM address above is valid only inside the local test.

Rebuild [studylog.cradle](contracts/studylog.cradle) in [Studio](https://cradle.solvelang.com/). Record the network, build output, program address and deployment receipt. Check that the program is live on the [Devnet explorer](https://explorer.solieum.com/). A successful build alone does not establish that it was deployed.

The [generated Solana source](results/task2/studylog.solana.rs) uses one state account. Its `Init` sets the owner and a 60-minute goal. Follow the current build’s initialization instructions, then use that same initialized account for all three calls. Use the owner as the signer.

| Separate call | Expected event | Owner minutes | Total | Goal |
|---|---|---:|---:|---:|
| `logMinutes(30)` | `Logged` | 30 | 30 | 60 |
| `logMinutes(15)` | `Logged` | 45 | 45 | 60 |
| `setGoal(90)` | `GoalChanged` | 45 | 45 | 90 |

The table gives **expected** values for a fresh instance. The second half of [the local test](scripts/task2-local-test.mjs) rehearses these three calls on another Ganache instance and checks every event and state change. For Devnet, save a separate successful transaction link for each call and check the resulting state. Keep the deployment and initialization receipts separate from the three calls.

<a id="sample"></a>

## Task 3 · Fixing `unsafe_math`

The [original](contracts/unsafe_math.original.cradle) produced [two errors and four notes](results/task3/compile-before.json). The [fixed version](contracts/unsafe_math.fixed.cradle) compiled for both targets with [zero findings](results/task3/compile-after.json).

| Finding | Effect in the original sample | Change |
|---|---|---|
| `USVE-DIV-001` | Computing with an unset or zero rate could stop the operation. | Check for a positive rate in `setRate` and `compute`, then use `checked_div`. |
| `USVE-ARITH-001` | A scaled value could exceed the range of a 64-bit unsigned integer. | Use `checked_mul` for the multiplication by 1,000,000. |
| Four notes | The sample lacked events and a read action. | Add `RateSet`, `Computed`, `Scaled` and `totalValue()`. |

The original EVM build already [reverted on both arithmetic errors](results/task3/original-behavior-probe.txt). The source now states the checks explicitly.

Run `npm run task3:test` to verify that both zero-rate cases return `InvalidInput`, a rate of 2 gives 5 for input 10, and scaling 3 gives 3,000,000. The last check verifies the arithmetic panic code at the upper bound. See the [original local results](results/task3/local-test-results.json).

## Reading the transfer times

The Testnet endpoint used for transfers provided `getSignatureStatuses` and `getBalance`. The [root endpoint](https://rpc.testnet.solieum.com/) provided the slot and block time through `getTransactionDetail`. See [the timing notes](WRITEUP.md#6-getting-a-transaction-time-took-an-extra-step) for details.
