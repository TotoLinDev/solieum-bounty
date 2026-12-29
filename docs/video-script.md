# StudyLog walkthrough

[Watch the StudyLog demo on YouTube](https://youtu.be/_yE9wpvoonU) · 1080p · 1:19 · English narration and animated on-screen summaries.

This animated project showcase visualizes saved transaction receipts, compilation and local test results, public devnet deployment, and security checks. It includes AI-assisted visuals and synthesized English narration. It is not an official competition submission video.

| Time | Section | What to check |
|---|---|---|
| [0:00](https://youtu.be/_yE9wpvoonU?t=0) | StudyLog | Blockchain study-time tracker. |
| [0:06](https://youtu.be/_yE9wpvoonU?t=6) | Testnet transfers | Three transfers of 0.001 test SOL, each confirmed in a separate block. Transaction and block links are in the README. |
| [0:14](https://youtu.be/_yE9wpvoonU?t=14) | Rejected transfer | An unaffordable transfer was rejected with RPC error −32002. The payer balance did not change. |
| [0:21](https://youtu.be/_yE9wpvoonU?t=21) | CradleScript compilation | Anyone can log their own minutes; only the owner can change the goal. The two target builds passed with zero USVE findings. |
| [0:29](https://youtu.be/_yE9wpvoonU?t=29) | Local EVM tests | Valid entries, rejection of zero minutes, and owner-only goal updates. |
| [0:38](https://youtu.be/_yE9wpvoonU?t=38) | Public devnet deployment | Rust was built locally for SBPF v0 and deployed to Solieum devnet. The recorded program hash matches the local build. |
| [0:48](https://youtu.be/_yE9wpvoonU?t=48) | Public contract calls | Four confirmed calls: initialization, two logs of 30 and 15 minutes (45 total), and a 90-minute goal update. |
| [0:59](https://youtu.be/_yE9wpvoonU?t=59) | Security fix | Nonzero guard for division and checked multiplication to prevent overflow. |
| [1:07](https://youtu.be/_yE9wpvoonU?t=67) | Developer feedback | The report documents the wallet RPC setup and build errors. |
| [1:12](https://youtu.be/_yE9wpvoonU?t=72) | Repository | Code, receipts, tests, and reproducible verification. |

See the [deployment notes](DEPLOYMENT.md) for the local build and Node.js deployment path. Re-run the [offline checks](../scripts/verify-evidence.mjs) with `npm run verify`.

The [previous two-minute walkthrough](demo.mp4) is retained for reference.
