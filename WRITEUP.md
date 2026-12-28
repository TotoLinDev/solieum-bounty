# What got in the way

These observations come from the 26 December 2026 run (UTC+8). The 28 December updates distinguish the original workflow from the current deployment requirement. See the [README](README.md) for the code and receipts.

## 1. Cradle Studio's certificate had expired

I opened `https://cradle.solvelang.com/` and Chrome gave `ERR_CERT_DATE_INVALID`. `curl` said `SSL certificate problem: certificate has expired`, and `openssl s_client` showed `notAfter=Dec 25 23:59:59 2026 GMT`.

The browser blocked the normal entry point for Tasks 2 and 3. This describes the certificate served on 26 December. A current visit may show a renewed certificate. Certificate expiry monitoring would help protect both the editor and the documentation on this host.

## 2. The contract test environment changed

On 26 December the task referred to “Cradle's test environment”. Opening Studio showed Compiler and Deploy & Run, but there was no obvious test runner. I tested the generated EVM bytecode with Ganache and saved [the local results](results/task2/local-test-results.json).

On 28 December the [bounty page](https://dorahacks.io/hackathon/solieum-testnet-bounty/detail) specified Solieum Devnet 1111, a program address and at least three calls. These are separate from the earlier Ganache run. A dated change note near the task would help participants spot the new evidence requirements.

## 3. In CradleScript, `minutes` is a reserved state-slot name on the EVM target

I first had a store field called `minutes: map<address, u64>;`. The compiler reported the following error.

```text
CradleScript parse error: line 11: a state slot cannot be called `minutes` — it is a reserved word in Solidity (EVM), and the code generated there uses the name as it stands.
```

I renamed it to `studyMinutes` and it compiled. The message explained the problem well once I hit it, but there was no warning when I picked the name.

## 4. CradleScript custom error names need to be declared

I used `ensure(..., InvalidMinutes)` and `InvalidGoal`. The compiler returned the following message.

```text
CradleScript parse error: unknown error code `InvalidMinutes` — declare it with `error InvalidMinutes;` for a domain-specific revert, or use a built-in (Underpaid, NotOwner, NotAdmin, Overflow, Insufficient, NotAllowed, AlreadyDone, InvalidInput, GoalNotMet, Expired)
```

I switched to the built-in `InvalidInput`. Once again the error message was useful, but I only saw the list of built-in names after I caused it.

## 5. Two tasks use different networks

The [developer quickstart](https://solieum.com/developers) uses Devnet 1111 and test SEU. Copying its endpoint directly into the transfer demo would send Task 1 to the wrong network. Compare the network name, chain ID and faucet before running each task.

| Task | Network | Test currency | Explorer |
|---|---|---|---|
| 1 · Transfers | Testnet 6666 | SOL | [Testnet](https://explorer.testnet.solieum.com/) |
| 2 · Contract deployment and calls | Devnet 1111 | SEU | [Devnet](https://explorer.solieum.com/) |

A chain ID and faucet label next to each example would make the difference clear.

## 6. Getting a transaction time took an extra step

Task 1 asks for "transaction times". On the public `/solana` endpoint I ran into two limitations.

- `getTransaction` and `getBlock` are not available.
- `getSignatureStatuses` gives slot and status but no `blockTime`.

I ended up using `getTransactionDetail` from the API reference on the root endpoint (`https://rpc.testnet.solieum.com/`), which returns `blockTime` and `slot`. I then converted the time to UTC+8. The same method on `/solana` returned the following error.

```text
-32601 method not available through this endpoint: getTransactionDetail (not a method this endpoint forwards)
```

That works, but the bounty's quick start doesn't mention it. A two-line note about where to get a timestamp would save people this detour.

## Suggested improvements

1. Monitor certificate expiry for both Studio and its documentation.
2. Add dated changes to the task description and show an example Devnet receipt.
3. Add a devnet vs testnet note to the developer quickstart.
4. Document where to get a transaction timestamp without `getTransaction` or `getBlock`.

The [project instructions](README.md) link to the original receipts and describe how to repeat the local tests.
