# StudyLog on Solieum Devnet

**28 December 2026** · The native Rust handler passed its in-memory test. The [SBF build](https://github.com/TotoLinDev/solieum-bounty/actions/runs/52285779680) produced `studylog.so`. Public deployment and the three Devnet calls are still pending.

## Verify the build

1. Open [studylog.cradle](../contracts/studylog.cradle) in [Cradle Studio](https://cradle.solvelang.com/) and compile it. Compare the downloaded Rust file with [the generated source](../results/task2/studylog.solana.rs). The two matched byte for byte on 28 December. The [Studio report](StudyLog.report.txt) lists zero USVE findings. Its bytecode field concerns the EVM build. The [decoded EVM size](../README.md#studylog) is 2,232 bytes.
2. From the repository root, run the commands below. The [workflow](../.github/workflows/studylog-sbf.yml) used Ubuntu 24.04, host Rust 1.100.1, cargo-build-sbf 4.6.0 and platform-tools v1.58. [Cargo.lock](Cargo.lock) comes from the successful build.
3. Check the SBF file against the recorded digest. The GitHub Actions artifact `studylog-sbf` also includes `SHA256SUMS` and the lockfile, with 30-day retention. Keep generated keypair files private. Studio only needs the program file for this step.

```sh
cd program
cargo test --locked --test studylog_flow -- --nocapture
cargo install cargo-build-sbf --version 4.6.0 --locked --debug
cargo build-sbf --arch v0 -- --locked
shasum -a 256 target/deploy/studylog.so
```

| File | Bytes | SHA-256 from the verified build |
|---|---:|---|
| `studylog.solana.rs` | 4,825 | `1d42e4fe94f7ee308a16aaf29fdbb0927f1021a81b4b4ebc44a727149715fcff` |
| `studylog.so` | 97,624 | `6ca591db6651d0e3e30e58b91ed2289bd43fb456209fccf104147b127a584140` |

The build log includes warnings about generated field names, Solana macro configuration and link-time optimization for the two crate types. Installing cargo-build-sbf also reported yanked packages in the compiler tool’s own lockfile.

## What the test checks

The [Rust test](studylog_flow.rs) calls the generated handler on in-memory accounts. It checks the Borsh instruction bytes, the owner, the initialized flag, the owner’s minutes, the total and the goal after each step.

| Action | Instruction bytes (hex) | Owner minutes | Total | Goal |
|---|---|---:|---:|---:|
| Initialize | `00` | 0 | 0 | 60 |
| Log 30 minutes | `011e00000000000000` | 30 | 30 | 60 |
| Log 15 minutes | `010f00000000000000` | 45 | 45 | 60 |
| Set goal to 90 | `025a00000000000000` | 45 | 45 | 90 |

## Public verification still required

- Select **Solieum Devnet (1111)** in Studio and load the checked `studylog.so` under **Built program**. Use a dedicated test wallet with [test SEU](https://faucet.solieum.com/). The wallet that approves deployment becomes the program’s upgrade authority.
- Save the deployment receipt and confirm the program address on the [Devnet explorer](https://explorer.solieum.com/).
- Create the writable, program-owned state account and run `Init` in the same transaction. The serialized state occupies 53 bytes plus 40 bytes per unique account that logs minutes. Allocate at least 93 bytes for this one-user demo. Pass the caller (signer) first and the state account second.
- Use that owner and state account for the three remaining rows, each in its own transaction. Save three successful call links separately from deployment and initialization. Read back the state and compare the values against the table.
