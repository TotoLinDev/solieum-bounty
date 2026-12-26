# What got in the way

This is my Task 4 write-up. All of it happened on 2026-12-26 (UTC+8). Code and results for Tasks 1–3 are in the [README](README.md).

## 1. Cradle Studio's certificate had expired

I opened `https://cradle.solvelang.com/` and Chrome gave `ERR_CERT_DATE_INVALID`. `curl` said `SSL certificate problem: certificate has expired`, and `openssl s_client` showed `notAfter=Dec 25 23:59:59 2026 GMT`.

Task 2 and Task 3 both point to this IDE, so my normal browser blocked it. I went through Chrome's "Advanced → Proceed to cradle.solvelang.com (not secure)", and after one reload the files and editor showed up.

To reproduce: open the Studio URL on 2026-12-26. What would help: renew the certificate; the Docs link uses the same host.

## 2. Task 2 asks for test transactions in "Cradle's test environment", but I couldn't find a test runner

I looked for where the task says to "run test transactions against it in Cradle's test environment". In the Studio I found Compiler and Deploy & Run. I did not find a test runner, a sandbox, or a button for "send a test transaction". The Studio guide covers compiling and deploying and has no testing section. The Deploy panel lists real EVM testnets and Solana clusters that need a wallet, and the same task says this bounty does not involve deploying.

So I took the EVM bytecode that Cradle produced and tested it on a local ganache chain (7.9.2, hardfork shanghai) with ethers. The StudyLog results and their transaction hashes are in [`results/task2/local-test-results.json`](results/task2/local-test-results.json). A Test tab, or just a note saying a local chain is fine, would make this clearer.

## 3. CradleScript: `minutes` is a reserved state-slot name on the EVM target

I first had a store field called `minutes: map<address, u64>;`. Compiling gave:

```text
CradleScript parse error: line 11: a state slot cannot be called `minutes` — it is a reserved word in Solidity (EVM), and the code generated there uses the name as it stands.
```

I renamed it to `studyMinutes` and it compiled. The message explained the problem well once I hit it, but there was no warning when I picked the name.

## 4. CradleScript custom error names need to be declared

I used `ensure(..., InvalidMinutes)` and `InvalidGoal`. The compiler said:

```text
CradleScript parse error: unknown error code `InvalidMinutes` — declare it with `error InvalidMinutes;` for a domain-specific revert, or use a built-in (Underpaid, NotOwner, NotAdmin, Overflow, Insufficient, NotAllowed, AlreadyDone, InvalidInput, GoalNotMet, Expired)
```

I switched to the built-in `InvalidInput`. Once again the error message was useful, but I only saw the list of built-in names after I caused it.

## 5. The developer quickstart uses devnet (1111, SEU); the bounty uses testnet (6666, SOL)

`solieum.com/developers` shows a quickstart with `https://rpc.devnet.solieum.com/solana` and a devnet coin called SEU. The `Solieum/solieum-examples` repo is also for devnet chain 1111. The bounty page asks for the public testnet, chain 6666, with test SOL. Both pages are official, so copying the quickstart without checking the network takes you to the wrong chain. I used `https://rpc.testnet.solieum.com/solana` and a separate testnet wallet.

What would help: a note on the developer page pointing bounty readers to the testnet RPC.

## 6. Getting a transaction time took an extra step

Task 1 asks for "transaction times". On the public `/solana` endpoint:

- `getTransaction` and `getBlock` are not available (the bounty page says this);
- `getSignatureStatuses` gives slot and status but no `blockTime`.

I ended up using `getTransactionDetail` from the API reference on the root endpoint (`https://rpc.testnet.solieum.com/`), which returns `blockTime` and `slot`. I then converted the time to UTC+8. The same method on `/solana` says:

```text
-32601 method not available through this endpoint: getTransactionDetail (not a method this endpoint forwards)
```

That works, but the bounty's quick start doesn't mention it. A two-line note about where to get a timestamp would save people this detour.

## What would help most

1. Renew the Studio certificate.
2. Make the Task 2 test step concrete: add a Test tab, or say a local chain is intended.
3. Add a devnet vs testnet note to the developer quickstart.
4. Document where to get a transaction timestamp without `getTransaction` or `getBlock`.

Commands and files for everything above are in the repo if you want to retry it.
