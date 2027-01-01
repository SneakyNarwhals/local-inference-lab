# Nearly 2 tokens per second on a laptop streaming a 397B model from SSD

[Research appendix · SSD bandwidth, routing and read-ahead](appendix.md) · [Lab index](../README.md)

**We measured 1.932 and 1.947 tokens per second in two short runs using approximate expert routing.** The laptop had room for only a fraction of the weights. Even with a 14.5 GiB expert cache, the engine fetched 804 MiB from SSD for every generated token.

We ran Ornith 1.5 397B IQ4_XS on a laptop with an RTX 3050 Laptop GPU (4 GiB) and roughly 29 GiB of usable RAM. The six GGUF mappings totaled about 197.7 GiB. Our experimental builds used BigMoeOnEdge 0.23.0. The runner cached selected mixture-of-experts weights in RAM and explicitly fetched missing experts from SSD. The measurements cover those reads, separate from operating-system swap and prompt caching.

## How we reached 1.94 tok/s

We allowed the router to substitute cached experts within a margin of 0.15. With that policy fixed, we changed how the reader delivered weights from the SSD. The original reader copied data from an intermediate buffer. Direct scatter reads put the same bytes straight into the buffers used for computation.

| Eight I/O workers | Decode runs, tok/s | Median stall per token | Expert reads per token |
|---|---:|---:|---:|
| Copied | 1.495, 1.481 | 325.5 ms | 804.05 MiB |
| Direct scatter | **1.932, 1.947** | **161.5 ms** | 804.05 MiB |

Median decode rose **30.3%**. All four runs used the same 22-token prompt and emitted identical text over 32 generated tokens. The first token still took about 26 seconds. Matching text here checks the reader change under the same substitution policy. It leaves output quality relative to standard routing open.

## Getting the first token sooner

The original loader asked Linux to populate mapped pages and read ahead across all six shards. We suppressed those requests for the model mappings. The runner still loaded dense weights and fetched selected experts as needed.

| One run each | Model load | First token including load | Decode |
|---|---:|---:|---:|
| Original | 188.622 s | 204.510 s | 0.747 tok/s |
| On demand | 12.609 s | 29.007 s | 0.615 tok/s |

The first token arrived **175.5 seconds sooner**. Generation slowed in the same pair. Both runs read 2,554.89 MiB per generated token with an 8 GiB expert cache and four I/O workers. The 22-token prompt and 32 output tokens were identical across the pair. A startup win alone tells us little about sustained generation.

## Cutting the wait for expert weights

First we packed each expert's three projections together on disk. The full raw pack cost **191.25 GiB of extra storage**. Then we replaced the intermediate copy with a positioned vectored read. One Linux `preadv()` call with direct I/O wrote the three projections into their destination buffers.

| Standard routing | Control tok/s | Candidate tok/s | Median change |
|---|---:|---:|---:|
| Original layout to full pack, four I/O workers | 0.655, 0.603 | 0.878, 0.872 | 0.629 → 0.875 (+39.1%) |
| Copied to scatter reads, eight I/O workers | 0.878, 0.932 | 1.092, 1.196 | 0.905 → 1.144 (+26.4%) |

Each comparison used the same 32-token bicycle prompt, 32 generated tokens, greedy sampling, seed 1234, six compute threads and a 14.5 GiB expert cache. We ran each arm twice in counterbalanced order. Emitted text matched byte for byte within each comparison. The two comparisons have different worker counts and separate controls.

In the scatter comparison, median exposed I/O stall fell from **657 to 382 ms per token**. The runner reported the same read volume in all four runs. A drive bandwidth benchmark alone would have missed this difference. Measure time spent waiting after overlap with compute, and keep the number of I/O workers fixed when comparing readers.

## A later 2.644 tok/s peak with more aggressive substitution

We also tried allowing cached experts to substitute for selected experts within a routing margin of 0.175. With more dense work on CUDA, eight I/O workers and a full pack, the fastest run reached **2.644 tok/s**, reading 406.01 MiB per token. It processed 39 input tokens and generated 64. This result belongs in a separate comparison because changing the experts can change the answer.

| Approximate routing, same prompt | Decode runs, tok/s | Median | Expert reads, MiB/token |
|---|---:|---:|---:|
| 15.5 GiB cache | 2.416, 2.602 | 2.509 | 465.38 |
| 18 GiB cache | 2.604, 2.644 | 2.624 | 406.01 |

The larger cache gained 4.6% in this pair of repeats. A separate fixed-text quality screen covered only 67 positions across three passages. Arithmetic top-1 agreement with the reference text stayed at 10/19, arithmetic perplexity rose from 10.54 to 11.67, and code top-1 fell from 13/26 to 12/26. That sample cannot establish general task quality. We would test the standard-routing reader first.

## Check the results

[Download the 18 run records](ssd.csv) or run `node check.mjs` in this directory. The CSV contains numeric measurements from the runner summaries. First-token time includes loading. Stall is the runner's exposed I/O wait after overlap. The quality screen is reported separately.

These short trials establish what happened on these prompts. They leave sustained throughput, longer prompts, filesystem cache effects and transfer to other SSDs open. The data supports arithmetic checks. Exact replay also requires the experimental binaries, weights, pack and prompt fixtures, which are omitted.
