# What got in the way

Task 4 write-up for the Solieum Testnet Builder Bounty. Everything below is from my own run on **2026-12-26 (UTC+8)**. Task 1–3 results and code are in the [README](README.md).

## 1. Cradle Studio's HTTPS certificate had expired

Opening `https://cradle.solvelang.com/` gave Chrome `ERR_CERT_DATE_INVALID`. `curl` reported `SSL certificate problem: certificate has expired`; `openssl s_client` showed `notAfter=Dec 25 23:59:59 2026 GMT` for `cradle.solvelang.com`.

This is the IDE the bounty sends you to for Task 2 and Task 3, so the normal browser path was blocked on the day I tried it. I got in with Chrome's **Advanced → Proceed to cradle.solvelang.com (not secure)**, and after one reload the sample files and editor appeared.

**To reproduce:** open the Studio URL on 2026-12-26 → certificate warning.  
**Suggested fix:** renew the certificate (and the guide link uses the same host).

## 2. Task 2 asks for test transactions in "Cradle's test environment" — I could not find a test runner

The task says to "run test transactions against it in Cradle's test environment". In the Studio I found **Compiler** and **Deploy & Run**, but no visible test runner, sandbox, or "send a test transaction" button. The Studio guide describes compile and deploy; it has no testing section. Deploy exposes real EVM testnets and Solana clusters that need a wallet; the same task says this bounty does not involve deploying.

I did not want to invent a result, so I tested the **Cradle-emitted EVM bytecode** on a temporary local EVM chain (ganache 7.9.2, hardfork shanghai) with ethers. The StudyLog tests and their transaction hashes are in [`results/task2/local-test-results.json`](results/task2/local-test-results.json). A dedicated "Test" tab, or a sentence explaining that a local chain is intended, would remove the guesswork.

## 3. CradleScript compiler: `minutes` is a reserved state-slot name on the EVM target

I first named a store field `minutes: map<address, u64>;`. Compiling gave:

```text
CradleScript parse error: line 11: a state slot cannot be called `minutes` — it is a reserved word in Solidity (EVM), and the code generated there uses the name as it stands.
```

Renaming it to `studyMinutes` fixed it. The message is clear once you hit it, but there is no warning before you choose the name.

## 4. CradleScript custom error names have to be declared first

I used `ensure(..., InvalidMinutes)` and `InvalidGoal`. The compiler answered:

```text
CradleScript parse error: unknown error code `InvalidMinutes` — declare it with `error InvalidMinutes;` for a domain-specific revert, or use a built-in (Underpaid, NotOwner, NotAdmin, Overflow, Insufficient, NotAllowed, AlreadyDone, InvalidInput, GoalNotMet, Expired)
```

I switched to the built-in `InvalidInput`. Again the message tells you what to do, but a new user does not know the built-in list until this error appears.

## 5. The developer quickstart is for devnet (1111, SEU), while the bounty uses testnet (6666, SOL)

`solieum.com/developers` uses `https://rpc.devnet.solieum.com/solana` and a devnet coin called SEU in its quickstart, and the `Solieum/solieum-examples` repository is also for devnet chain 1111. The bounty page asks for the **public testnet, chain 6666, with test SOL**. The two pages are both official, so copying the quickstart without checking the network sends you to the wrong chain. I used `https://rpc.testnet.solieum.com/solana` and kept a separate testnet wallet.

**Suggested fix:** put a one-line callout on the developer page pointing bounty readers at the testnet RPC.

## 6. Getting the transaction time took an extra, non-obvious RPC call

Task 1 asks for "transaction times". On the public `/solana` endpoint:

- `getTransaction` and `getBlock` are not available (the bounty page says so);
- `getSignatureStatuses` returns the slot and status, but no `blockTime`.

I finally used `getTransactionDetail` from the API reference against the root endpoint (`https://rpc.testnet.solieum.com/`), which returns `blockTime` and `slot`, then converted it to UTC+8. The same method on the `/solana` endpoint answers:

```text
-32601 method not available through this endpoint: getTransactionDetail (not a method this endpoint forwards)
```

That works, but the bounty's quick-start does not mention it. A two-line snippet in the quick-start — "to get a time, use the explorer, or call `getTransactionDetail` on the root endpoint" — would save the detour.

---

## What I would fix first

1. Renew the Studio certificate.
2. Make the Task 2 "test environment" concrete: a Test tab, or say "use a local chain".
3. Add a testnet-vs-devnet callout to the developer quickstart.
4. Document how to get a transaction timestamp without `getTransaction`/`getBlock`.

Everything above is reproducible from the commands and files in this repository. I have not included guesses or results I did not run.
