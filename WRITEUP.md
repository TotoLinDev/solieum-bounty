# What got in the way

This is my Task 4 write-up. I first wrote it on 2026-12-26 and updated it on 2026-12-29, after StudyLog was deployed and exercised on Solieum's public devnet. Code, addresses and transaction links for Tasks 1–3 are in the [README](README.md).

## 1. Cradle Studio's certificate had expired — now renewed

On 2026-12-26, opening `https://cradle.solvelang.com/` gave Chrome `ERR_CERT_DATE_INVALID`. `openssl s_client` showed that the certificate ended at `Dec 25 23:59:59 2026 GMT`, so I had to use the browser's advanced option to reach the IDE.

On 2026-12-29 the certificate is valid again: its new window is `Dec 26 2026` to `Jul 12 2027`. No bypass is needed now. The expiry was still a bad first impression because Studio is the only link for Tasks 2 and 3.

## 2. The approval window was there. Backpack was simulating on a different RPC

Studio showed **Backpack connected** and **10.000 SEU on Solieum Devnet**, but clicking **Build & install Solieum** produced a request for about 2 SEU and no approval. The extension popup did open; it was a separate window and its first line said:

```text
Confirm transaction
Transaction simulation failed
Not enough SOL to pay the transaction fee
```

The contradictory balances were the clue. Studio reads the balance directly from `https://rpc.devnet.solieum.com`, while Backpack was still using its default RPC for the account. Studio's RPC field did not configure the extension. Backpack was simulating the transfer on Solana's own network, where this account has no SOL.

[Solieum's wallet guide](https://solieum.com/wallets) gives the missing step. In Backpack:

1. **Settings → Solana → RPC Connection → Custom**
2. Enter `https://rpc.devnet.solieum.com/solana` — the `/solana` path matters here.
3. **Update**, then retry the transaction.

After that the popup appeared with Backpack's custom-RPC warning, “simulation is not supported for custom RPC”, but the confirmation button worked. Studio received the test-only funding transaction and its displayed wallet balance dropped from 10 SEU to about 8.32 SEU. This shows the approval path was repaired. Studio's in-browser deploy then failed at its own next step with `undefined buffer`, which leads to the next two sections.

## 3. Compile worked, but the hosted Studio had no SBF build worker

`cargo build-sbf` is not a solc option. It is the Rust-to-SBF toolchain needed for the Solana side of CradleScript. Studio's Build button was disabled. Its backend said the same thing:

```json
{"canBuild":false,"canDeploy":false,"buildService":false,"buildSbf":null}
```

`POST /api/solana-build` with the generated StudyLog Rust returned “Solana build toolchain not found (cargo build-sbf)”. So the contract compiled, but the hosted IDE could not produce an `.so` at that moment. The guide describes local CLI, hosted worker and downloadable Cargo project modes; only the download/run-it-yourself route was available here.

I made a normal Cargo crate around Cradle's generated Rust, pinned its Solana crates to the versions used by Cradle's own registered programs, and built it on this machine. I did not edit the generated program logic.

## 4. A current SBF toolchain emitted a binary the 1.18 runtime refused

The devnet reports `solana-core: 1.18.26` and `solieum-node: 0.1.0`. Cradle's own program manifest for its registered samples says they were built against `solana-program 1.18.26` and `borsh 0.10.3`.

My first `cargo-build-sbf 4.6.0` attempt used its default SBPFv3. Even after selecting `--arch v1`, `solana program deploy` returned:

```text
Error: ELF error: Verifier error: cannot write into register r10 (insn #5)
```

The same crates rebuilt with `--arch v0` produced a 79,544-byte ELF and passed verification. This target detail is not in the Solieum deployment flow that I found; the default “stable” toolchain does not imply the right SBF dialect for this chain.

## 5. The public docs said “genesis only”, but the devnet now accepts program deployments

The Cradle guide and Solieum's older notes describe ADR-0019 as “programs come from genesis; no transaction deploys one”. I repeated that in my first README. It was incomplete for the current devnet.

On 2026-12-29, `getChainInfo` on devnet returns:

```json
{
  "chainId": 1111,
  "deploys": {
    "fromBlock": 600,
    "loader": "BPFLoaderUpgradeab1e11111111111111111111111"
  }
}
```

`getPrograms` also exposes `deploysFromBlock` and newly deployed executable programs. Studio's current browser code checks exactly this field. The deployed StudyLog program is one of those on-chain programs. What would help: one current sentence saying that a chain can open deployments after a chosen block, and that devnet 1111 did so at block 600.

## 6. Task 2's “test environment” is not a runnable test tab

Studio has Compiler and Deploy & Run, but no Test tab or button for sending a contract call. The task asks for test transactions in Cradle's test environment without defining that environment.

I tested the EVM bytecode Cradle produced on a local ganache chain (7.9.2, hardfork shanghai) with ethers. Those tests cover owner and second-account writes, a goal change, a non-owner rejection and input validation. After deployment I also sent real transactions to the **native Solana program** on devnet: `Init`, `LogMinutes(30)`, `LogMinutes(15)` from a second caller, and `SetGoal(90)`. That exercises Cradle's generated Rust on Solieum itself, not just the generated Solidity on a local EVM.

## 7. Devnet 1111 and testnet 6666 are easy to mix up

The developer quickstart and the example repository use `https://rpc.devnet.solieum.com/solana`, chain 1111, with SEU. Task 1's bounty page uses the public testnet, chain 6666, with test SOL. Both are official, and my Task 1 and Task 2 work therefore use different networks and different RPCs.

The names are close and the RPC roots are different again: the gateway methods (`getChainInfo`, `getTransactionDetail`) use `https://rpc.devnet.solieum.com/`, whereas a wallet needs the Solana-shaped endpoint with `/solana`. This three-way difference (`devnet` vs `testnet`, root vs `/solana`) caused more confusion than the contract itself.

## 8. CradleScript: `minutes` is a reserved state-slot name on the EVM target

I first had a store field called `minutes: map<address, u64>;`. Compiling gave:

```text
CradleScript parse error: line 11: a state slot cannot be called `minutes` — it is a reserved word in Solidity (EVM), and the code generated there uses the name as it stands.
```

I renamed it to `studyMinutes` and it compiled. The message explained the problem well once I hit it, but there was no warning when I picked the name.

## 9. CradleScript custom error names need to be declared

I used `ensure(..., InvalidMinutes)` and `InvalidGoal`. The compiler said:

```text
CradleScript parse error: unknown error code `InvalidMinutes` — declare it with `error InvalidMinutes;` for a domain-specific revert, or use a built-in (Underpaid, NotOwner, NotAdmin, Overflow, Insufficient, NotAllowed, AlreadyDone, InvalidInput, GoalNotMet, Expired)
```

I switched to the built-in `InvalidInput`. Once again the error message was useful, but I only saw the list of built-in names after I caused it.

## 10. Getting a transaction time took an extra step

Task 1 asks for transaction times. On the public `/solana` endpoint I used `getSignatureStatuses` for status; it gives slot and status but no `blockTime`. I got the timestamp with `getTransactionDetail` on the root endpoint, then converted it to UTC+8. Calling the same method on `/solana` says:

```text
-32601 method not available through this endpoint: getTransactionDetail (not a method this endpoint forwards)
```

That works, but the quick start does not mention which endpoint owns which method. I document the split in [the deployment notes](docs/DEPLOYMENT.md).

## What would help most

1. Keep the Cradle certificate renewed; the current one runs to 2027-07-12.
2. Put the Backpack custom-RPC step in Studio itself, including `/solana`, and warn that custom RPC disables wallet simulation. Investigate the `undefined buffer` error that happened after Studio's first funding approval.
3. Show build-worker/version status clearly and recommend a toolchain that matches the chain's runtime; `--arch v0` is non-obvious.
4. Document when a Solieum chain opens deployments after genesis and state it in both the Studio guide and developer quickstart.
5. Make Task 2's test environment concrete: a native test runner, or an explicit note that local EVM tests plus public devnet calls are intended.
6. Add a devnet/testnet/RPC-endpoint table and show where transaction timestamps come from.

The reproducible devnet deployment and test commands are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md); raw responses and addresses are in [`results/task2/`](results/task2/).
