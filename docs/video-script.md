# Recording notes

The [December 26 walkthrough](demo.mp4) is a historical recording of the Testnet transfers and local EVM tests. It runs for 2:06 at 1280 × 720, 30 fps (H.264 and AAC).

## Corrections to the recording

- **00:35** — The rejection uses a separate script, `task1-failing-transaction.mjs`.
- **00:55** — The decoded EVM bytecode measures 2,232 bytes. The Rust source contains 4,513 characters or 4,825 UTF-8 bytes. The graphic and narration use the wrong byte counts.
- **01:14** — Ganache provides local regression checks. The updated task requires a public deployment and three calls on Solieum Devnet 1111.

The [original transcript](https://github.com/TotoLinDev/solieum-bounty/blob/c4af293018274e943d8ae6753111671976601183/docs/video-script.md#transcript) follows the audio, including the errors noted above.

## Original timings

| Time | Section | What's on screen |
|---|---|---|
| 0:00 – 0:12 | Intro | StudyLog · Solieum Testnet Builder Bounty |
| 0:12 – 0:35 | Task 1 | three confirmed transfers: 17:29:34 / :38 / :44 UTC+8, slots 1158–1160 |
| 0:35 – 0:55 | Task 1 failure | JSON-RPC -32002, insufficient lamports, balance unchanged |
| 0:55 – 1:14 | Task 2 | StudyLog CradleScript, 0 USVE findings, Cradle Studio compile screen |
| 1:14 – 1:33 | Task 2 tests | logMinutes 30 + 15, goal 90, owner guard, rejected inputs |
| 1:33 – 1:53 | Task 3 | unsafe_math before → after, checked_div / checked_mul |
| 1:53 – 2:06 | Task 4 + close | six friction points, links to WRITEUP and README |

## Next screen recording

Record only completed operations. Keep wallet prompts and secret material out of frame.

| Time | What to show |
|---|---|
| 0:00–0:10 | StudyLog and the two network names |
| 0:10–0:31 | Three Testnet transfers and one block’s settlement links |
| 0:31–0:43 | Rejected transfer, error code and unchanged balance |
| 0:43–1:00 | CradleScript source and successful build |
| 1:00–1:30 | Devnet program address and three verified calls, followed by the total and goal |
| 1:30–1:48 | Corrected sample, warning count and functional checks |
| 1:48–2:00 | One reproducible issue and the linked write-up |

### Narration draft

1. StudyLog lets each person record study time. Only the owner can change the shared goal. I used two Solieum networks for different tasks.
2. On Testnet 6666, I sent three transfers of 0.001 test SOL each. They landed in blocks 1158 through 1160. Open a row to compare the transfer time with the separate settlement on Solana Devnet.
3. A separate script tried to send 100 test SOL. The node reported insufficient funds, and the payer’s balance stayed the same.
4. Here’s the CradleScript source. It keeps a running total for each account and another for the group. Both minutes and goals must be positive.
5. **Record after verification only.** Show the program address on Solieum Devnet 1111. Open each successful call and describe its observed result. Show how the final total and goal compare with the [expected values](../README.md#studylog).
6. The original sample had two arithmetic errors and four notes. With a positive rate check, checked arithmetic, events and a getter, the compiler reports zero findings. The local tests check what happens with valid and invalid inputs.
7. One issue took an extra step to solve. The status endpoint showed the block but left out its time. The write-up shows how to retrieve it. Thanks for watching.
