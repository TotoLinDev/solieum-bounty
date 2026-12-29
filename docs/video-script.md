# StudyLog walkthrough

[Watch the two-minute demo](demo.mp4) · 1080p · English narration and on-screen summaries.

The walkthrough combines an original Studio screenshot, saved transaction receipts, local test results and a replay of the offline verification command. The public devnet and feedback sections use on-screen text and short audio cues.

| Time | Section | What to check |
|---|---|---|
| 0:00 | StudyLog | StudyLog   /   Solieum Testnet Builder Bounty |
| 0:04 | Testnet transfers | I used a Node.js script and Solana web3.js to send three test transfers. The script checked signature status and balances after each transfer. Each transfer moved 0.001 test SOL. All three were confirmed. The payer finished with 0.096985 SOL after transfers and fees. The README links to all three transactions and their blocks. |
| 0:26 | Rejected transfer | I tried to transfer 100 SOL with only 0.096985 SOL available. The RPC rejected the request with error −32002. The log shows insufficient lamports. The payer balance did not change. |
| 0:43 | CradleScript compilation | StudyLog lets each user record study time. Only the owner can change the goal. Cradle Studio compiled both targets with zero USVE findings. |
| 0:54 | Local EVM tests | I tested the generated EVM bytecode locally with Ganache and ethers. Two accounts logged 30 and 15 minutes, bringing the total to 45. The owner set the goal to 90. The contract rejected an unauthorized change. The zero-minute entry was rejected. All 13 checks passed. |
| 1:10 | Public devnet deployment | The hosted build worker was unavailable. I built the generated Rust locally for SBPF v0. I deployed with Node.js on Solieum devnet. The program hash matched the local build. |
| 1:19 | Public contract calls | The deployer initialized StudyLog. Two accounts logged 30 and 15 minutes. The owner changed the goal to 90 minutes. All four calls succeeded. |
| 1:29 | Security fix | USVE flagged two errors in unsafe_math. The original code could divide by zero or overflow during multiplication. I added a nonzero guard, checked arithmetic, events and a total getter. The new scan returned zero findings. All seven regression checks passed. |
| 1:46 | Developer feedback | The wallet and Studio were using different RPC endpoints. The report documents the deployment failure and the working build settings. |
| 1:54 | Repository | The code, receipts, tests and write-up are in the repository. Thank you. |

See the [deployment notes](DEPLOYMENT.md) for the local build and Node.js deployment path. Re-run the [offline checks](../scripts/verify-evidence.mjs) with `npm run verify`.
