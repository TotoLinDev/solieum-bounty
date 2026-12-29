# StudyLog on Solieum public devnet

This note records how the native Solana version of `studylog.cradle` was built, deployed and tested on **Solieum Devnet, chain id 1111**. It uses test SEU only. The Task 1 transfers in the [README](../README.md) remain on the separate testnet (6666, test SOL).

## Verified result

| Item | Value |
|---|---|
| Network | Solieum public devnet, chain id 1111 |
| RPC used by the client | `https://rpc.devnet.solieum.com/solana` |
| Explorer base | `https://explorer.solieum.com` |
| Program ID | `6bHUGAs1Q9F3scxvjBT6i2jZvWgApDC4yaFBw9gCfm5M` |
| Program Explorer | <https://explorer.solieum.com/address/6bHUGAs1Q9F3scxvjBT6i2jZvWgApDC4yaFBw9gCfm5M> |
| Program file | [`results/task2/studylog.so`](../results/task2/studylog.so) (also at `programs/studylog/target/deploy/studylog.so` after a build), 79,544 bytes |
| Program SHA-256 | `38f768212d756cf388b49385cef7764d7a3364724039da4268d9138ceca78435` |
| Deployer / upgrade authority | Test-only signer `5d2pPVHLn4VSKQv6FGYUCWa8Ew37e4YhV1JSHt18QZuZ` |
| Deployment receipts | [`results/task2/devnet-deployment.json`](../results/task2/devnet-deployment.json) |
| Contract calls and final state | [`results/task2/devnet-test-results.json`](../results/task2/devnet-test-results.json) |

The transaction IDs, Explorer links, slot numbers and UTC+8 times are in those JSON files. The deployment receipt also lists every chunk-upload signature.

## What blocked the browser path

### Backpack was connected to the wrong RPC

Studio read 10 SEU directly from the chain gateway while Backpack's own RPC was still its default. Backpack therefore simulated the first transfer on a network where the account had 0 SOL and displayed “transaction simulation failed / not enough SOL”. The approval popup was a separate Chrome window, which made it look as if no prompt had appeared.

The fix follows [Solieum's wallet documentation](https://solieum.com/wallets):

1. Open Backpack's account menu, then **Settings → Solana → RPC Connection**.
2. Choose **Custom**.
3. Set the RPC to `https://rpc.devnet.solieum.com/solana` (the `/solana` path is required).
4. Press **Update** and retry.

After this, Backpack opened the confirmation for Studio's test-only transfer and the approval succeeded. Backpack 0.10.223.2 warns that it does not simulate transactions on a custom RPC; confirm manually only for the intended test network. Studio's browser deployment then failed after the funding transfer with its own `undefined buffer` error. The Node deployment below is the reproducible fallback.

### The hosted Studio had no SBF builder

At the time of the repair, `GET https://cradle.solvelang.com/api/solana-toolchain` returned:

```json
{"canBuild":false,"canDeploy":false,"hasKeypair":false,"solanaVersion":null,"cluster":null,"cargo":null,"buildSbf":null,"solana":null,"buildService":false}
```

Posting the StudyLog source to `/api/solana-build` returned `Solana build toolchain not found (cargo build-sbf)`. CradleScript-to-Solidity compilation was healthy; the Rust-to-SBF worker was unavailable. Cradle's guide lists a local CLI, a hosted build worker, and a downloadable Cargo project. This repo uses the local CLI path.

### The program must target SBPFv0 for this runtime

`getVersion` reports `solana-core: 1.18.26` / `solieum-node: 0.1.0`. Cradle's own on-chain program metadata for its registered samples shows they were built with `solana-program 1.18.26` and `borsh 0.10.3`. The local Cargo project pins those versions.

`cargo-build-sbf 4.6.0` defaults to SBPFv3. A build selected with `--arch v1` was rejected by this runtime:

```text
Error: ELF error: Verifier error: cannot write into register r10 (insn #5)
```

The same source built with `--arch v0` produced the deployed 79,544-byte ELF. No generated instruction logic was changed.

### Older documentation versus the live chain

Cradle's guide, and the first version of this README, said Solieum programs could only be committed in genesis. The live devnet on 2026-12-29 advertises an open deployment window:

```json
{
  "chainId": 1111,
  "deploys": {
    "fromBlock": 600,
    "loader": "BPFLoaderUpgradeab1e11111111111111111111111"
  }
}
```

`getPrograms` also reports `deploysFromBlock` and the newly deployed program. The chain's observed state takes precedence over the stale prose.

## Rebuild exactly

Requirements: Node.js 22.18+, Rust/Cargo, and a `cargo-build-sbf` that supports `--arch v0` (used here: 4.6.0, platform-tools v1.58). The Cargo project contains Cradle's generated Rust at [`programs/studylog/src/lib.rs`](../programs/studylog/src/lib.rs); the code is unchanged from [`results/task2/studylog.solana.rs`](../results/task2/studylog.solana.rs), with only its trailing blank line removed.

```bash
npm ci
npm run task2:build
shasum -a 256 programs/studylog/target/deploy/studylog.so
```

`npm run task2:build` is `cargo-build-sbf --arch v0 --manifest-path programs/studylog/Cargo.toml`.

The final Cargo lockfile is [`programs/studylog/Cargo.lock`](../programs/studylog/Cargo.lock). It was generated by the host Cargo; the old Cargo bundled with Agave 1.18.26 cannot read lockfile v4 and also cannot parse some current transitive crates that require edition 2024. The modern builder with the explicit `v0` target works.

## Deploy

This section is for a first-time test-only deployment. To verify the already deployed program, use its public Explorer link and the recorded receipts above; there is no need to submit another deployment transaction.

The payer and new program keypair are loaded from `~/.solieum-bounty/` and never written into git:

- `testnet-keypair.json` — the existing test-only signer reused for this devnet deployment
- `studylog-program-keypair.json` — generated for this program if absent; its public key is the Program ID

The test signer needs devnet SEU. The faucet at <https://faucet.solieum.com> gives test SEU to an address; no real assets are used.

```bash
npm ci
npm run task2:devnet-deploy
```

The deploy script implements the standard `BPFLoaderUpgradeab1e` flow: initialize a buffer, write the ELF in 900-byte chunks, `DeployWithMaxDataLen`, then hand the upgrade authority to the test wallet. The public gateway allows only a small number of submissions per fee payer per minute, so the script funds short-lived fee payers and handles the gateway's `rate limited … try again in N s` response. The residual test lamports are returned to the payer. The script aborts unless the live chain reports chain id 1111 and an open deployment block.

Only the deployer's test key signs; Backpack's private key or recovery phrase is never requested. Backpack addresses the same wallet connection problem in Studio, but the Node flow gives a deterministic Program ID and avoids the Studio `undefined buffer` failure.

## Exercise the deployed program

The state account layout comes from Cradle's generated Rust:

```text
owner: Pubkey                 32 bytes
dailyGoal: u64                8
totalMinutes: u64             8
studyMinutes: BTreeMap<Pubkey,u64>
  Borsh length prefix         4
  each entry                 40
__initialized: bool           1
base                          53 bytes; this run reserves 1,024 extra bytes for the map
```

Each instruction uses accounts `[caller (signer), state (writable)]`; tags are `Init = 0`, `LogMinutes = 1`, `SetGoal = 2`. The test script creates a seeded state account owned by the program and sends `Init` in the same transaction.

```bash
npm run task2:devnet-test
```

The script creates a fresh state account, uses a generated second caller for one write, and verifies state after every confirmed call. It writes the final values, assertions, transaction signatures, slots, block times, decoded logs and Explorer links to `results/task2/devnet-test-results.json`. It uses the `/solana` RPC for transactions and the root gateway's `getTransactionDetail` for `blockTime` and `slot`.
