# Video notes

[`demo.mp4`](demo.mp4) — 2:06, 1280×720, 30 fps, H.264 + AAC.

This is the short version. The numbers come from files in `results/`, and the Cradle shot is from my own Studio screen.

> **Update 2026-12-29:** this two-minute recording is the 2026-12-26 snapshot. Since then StudyLog's native Solana program has been deployed and called on public devnet 1111, and the friction report was expanded. See [the current README](../README.md), [deployment notes](DEPLOYMENT.md) and [WRITEUP](../WRITEUP.md) for the newer results. The transcript below is kept as recorded.

| Time | Section | What's on screen |
|---|---|---|
| 0:00 – 0:12 | Intro | StudyLog · Solieum Testnet Builder Bounty |
| 0:12 – 0:35 | Task 1 | three confirmed transfers: 17:29:34 / :38 / :44 UTC+8, slots 1158–1160 |
| 0:35 – 0:55 | Task 1 failure | JSON-RPC -32002, insufficient lamports, balance unchanged |
| 0:55 – 1:14 | Task 2 | StudyLog CradleScript, 0 USVE findings, Cradle Studio compile screen |
| 1:14 – 1:33 | Task 2 tests | logMinutes 30 + 15, goal 90, owner guard, rejected inputs |
| 1:33 – 1:53 | Task 3 | unsafe_math before → after, checked_div / checked_mul |
| 1:53 – 2:06 | Task 4 + close | six friction points, links to WRITEUP and README |

## Transcript

1. Hello. This is my two-minute walkthrough for the Solieum Testnet Builder Bounty. I will show the three build tasks and the real friction I hit, using only the Solieum public testnet, chain six six six six.
2. Task one. I wrote a Node script with Solana web three J S, version one. It sends and reads back results using getSignatureStatuses and getBalance. Three transfers of zero point zero zero one S O L landed in slots eleven fifty-eight, eleven fifty-nine and eleven sixty. All were confirmed. The payer balance went from zero point one to zero point zero nine six nine eight five S O L. The transaction and block links are in the repository.
3. The same script sends a transaction that should fail. It tried to move one hundred S O L while only zero point zero nine seven S O L was available. Solieum refused it at submission with JSON RPC error minus thirty-two thousand and two. The log says: insufficient lamports. Balance before and after stayed the same, so the failed call paid no fee.
4. Task two. I wrote an original CradleScript contract called StudyLog. An owner sets a study goal, and anyone can log their own minutes. In Cradle Studio it compiled with zero USVE findings for both the E V M and Solana targets. The E V M bytecode is two thousand two hundred thirty-three bytes, and the generated Solana program is four thousand five hundred thirteen bytes.
5. The Studio did not show a test runner, so I took its E V M bytecode and tested it on a local ganache chain with ethers. The owner logged thirty minutes, a second account logged fifteen, and the total became forty-five. The owner changed the goal to ninety. A non-owner could not change the goal, and logging zero minutes was rejected. All tests passed.
6. For task three I picked the unsafe math sample. Before the fix, USVE reported two errors: division by a value not proven non-zero, and unchecked multiplication. I added a non-zero guard and checked division, used checked multiplication, and added events plus a total getter. After the fix, USVE reports zero findings, and the tests still pass.
7. My write-up lists six real friction points, including an expired certificate on Cradle Studio and no visible test environment for task two. The code, transactions, tests and write-up are all linked in the repository. Thank you for watching.
