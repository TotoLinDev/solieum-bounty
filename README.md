# Solieum Testnet Builder Bounty

Work for the [Solieum — Solana Layer 2 Testnet Builder Bounty](https://dorahacks.io/hackathon/solieum-testnet-bounty/detail).

**Status: Tasks 1–4 and the 2-minute walkthrough video are done. Final submission remains.**

See [WRITEUP.md](WRITEUP.md) for Task 4 — the real problems, confusing docs and missing tools I hit.

**2-minute video:** [`docs/demo.mp4`](docs/demo.mp4) · [script and timestamps](docs/video-script.md).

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
npm run task2:test        # deploys Cradle's EVM bytecode to a local test chain and runs the StudyLog tests
npm run task3:test        # deploys the fixed unsafe_math sample and runs its tests
```

The scripts read keypairs from `~/.solieum-bounty/`. They are never committed; `.gitignore` also excludes common key file names.

`npm run task2:test` starts a temporary local EVM (ganache), so no wallet or public network is needed.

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

## Task 2 — StudyLog (CradleScript)

[`contracts/studylog.cradle`](contracts/studylog.cradle) is a small original CradleScript contract. Its owner sets a study goal; anyone can log their own study minutes; read actions expose each address's minutes, the total, and the goal.

- Built in **Solve · Cradle Studio** in CradleScript mode.
- Compile result: `ok: true`, `evmOk: true`, `solanaOk: true`, **0 USVE findings**.
- solc: v0.8.35+commit.47b9dedd; EVM bytecode: 2,233 bytes; generated Solana program: 4,513 B.
- Build artifacts: [`results/task2/`](results/task2/) (`studylog.evm.sol`, `studylog.solana.rs`, `abi.json`, `bytecode.txt`, `compile-result.json`).
- Screenshot: [Cradle Studio compile result](docs/screenshots/cradle-studylog-compiled.png).

**Test transactions.** Cradle's compiler has no hosted test runner in the Studio at the time I used it, so I deployed the Cradle-emitted EVM bytecode to a temporary local EVM chain (ganache 7.9.2, hardfork shanghai) and sent transactions through ethers. This is the test environment used for the results below — not a public testnet.

| Step | Result |
|---|---|
| Deploy `StudyLog` | address `0xe78A0F7E598Cc8b0Bb87894B0F60dD2a88d6a8Ab` (local chain) |
| Initial state | goal 60, total 0 |
| `logMinutes(30)` by owner | owner minutes 30, total 30 |
| `logMinutes(15)` by a second account | that account 15, total 45 |
| `setGoal(90)` by owner | goal 90 |
| `setGoal(120)` by a non-owner | rejected |
| `logMinutes(0)` | rejected (`InvalidInput`) |

Full test statements, accounts, and transaction hashes: [`results/task2/local-test-results.json`](results/task2/local-test-results.json). Run with `npm run task2:test`.

**How would this reach Solieum?** CradleScript is compiled by CRADLE to a native Solana program (the source in this repo produced both Solidity and a Solana program from the same `.cradle` file). Solieum runs a fork of Agave's SVM, so a program compiled for Solana executes unchanged. On Solieum's public networks the program set is fixed at launch: programs are registered at node startup rather than deployed by a transaction. So this contract would have to be included in that registered program set (for example when a chain is launched), after which a wallet would sign transactions that call its actions. The bounty deliberately does not ask us to deploy it. See the official [developer docs](https://solieum.com/developers) and [Solve framework notes](https://solieum.com/solve).

## Task 3 — Fix one vulnerable sample: `unsafe_math`

- Original sample: [`contracts/unsafe_math.original.cradle`](contracts/unsafe_math.original.cradle)
- Fixed sample: [`contracts/unsafe_math.fixed.cradle`](contracts/unsafe_math.fixed.cradle)
- Before the fix: **USVE-DIV-001 (error)** — division by `rate`, not proven non-zero — and **USVE-ARITH-001 (error)** — unchecked multiplication in `scale`. There were 4 note-level findings too.
- After the fix: **0 findings**, `ok: true`, `evmOk: true`, `solanaOk: true`.

**What was wrong and what I changed**

- `compute(x)` did `x / rate`. `rate` starts at 0 and `setRate` accepted 0, so a caller could hit division by zero. I added `ensure(rate > 0, InvalidInput)` and used `checked_div`.
- `scale(x)` did `x * 1000000` without a guard. I changed it to `checked_mul`.
- `setRate(0)` now fails early (`ensure(r > 0, InvalidInput)`).
- I also added the `RateSet`, `Computed` and `Scaled` events and a `totalValue()` read action to clear the remaining note-level findings.

**How the original could be abused.** Anyone could call `compute` while the rate was still 0, causing a division-by-zero failure; and anyone could pass a huge `x` to `scale` that does not fit after multiplying by 1,000,000. On the EVM output, Solidity 0.8's runtime turns those two cases into a revert (Panic 18 / 17) rather than silently changing the stored value. But the CradleScript source itself encodes neither invariant and USVE rates both findings High — so the fix makes the checks explicit at the source level. (Probe: [`results/task3/original-behavior-probe.txt`](results/task3/original-behavior-probe.txt).)

**Tests after the fix** (`npm run task3:test`): a call to `compute` before setting a rate is rejected; `setRate(0)` is rejected; `setRate(2)` then `compute(10)` gives 5 (also readable via `totalValue()`); `scale(3)` gives 3,000,000; `scale(2^64-1)` is rejected rather than wrapping. Deployment + three state-changing transactions are recorded in [`results/task3/local-test-results.json`](results/task3/local-test-results.json); the before/after compile results are [`compile-before.json`](results/task3/compile-before.json) and [`compile-after.json`](results/task3/compile-after.json).

## Notes

- The public RPC does not provide `getTransaction` or `getBlock`; the scripts use `getSignatureStatuses` / `getBalance` and the explorer.
- `getTransactionDetail` is a Solieum-specific RPC method used here to read `blockTime` and `slot`.
- Transaction timestamps come from the explorer's `blockTime` and are shown in UTC+8.
- This repository is in progress; the 2-minute screen recording still needs to be added.
