# Appendix · What limited SSD-backed 397B inference?

> **Work in progress.** Our SSD-backed runtimes still spend a substantial part of each token waiting for expert weights. Even our fastest run spent 107 of 378 ms per token waiting on storage. Predictive loading and cache reuse across prompts remain open research questions.

The storage benchmark reached **4.88 GB/s**. A replay of packed expert reads reached **4.70 GB/s**. The fastest live generation run averaged **1.13 GB/s of expert data** across the whole decode. Each number measures a different part of the workload.

[Main experiment](README.md) · [18 live run records](ssd.csv) · [Eight bandwidth trials](bandwidth.csv)

## When does bandwidth set the limit?

The direct I/O benchmark issued 4 MiB requests for ten seconds per setting. With four compute threads, measured throughput climbed from 1,285.4 MiB/s at one lane to 4,100.8 at four and 4,656.5 at eight. Average reported latency rose from 2.89 to 6.58 ms. The eight-lane run without compute reached 4,630.2 MiB/s. These are observed rates for this access pattern.

A simple estimate divides sustained read bandwidth by bytes fetched per token. At 4,656.5 MiB/s, a standard-routing run requiring 2,072.47 MiB/token has a **2.25 tok/s storage-only ceiling** under that assumption. With 406.01 MiB/token from the approximate-routing peak, the same calculation yields **11.47 tok/s**. Neither calculation includes compute, scheduling or time waiting for the model to choose its next experts.

The 2.644 tok/s run took about 378 ms per generated token. The runner attributed 232 ms to compute, 39 ms to cache management and 107 ms to remaining I/O stalls after overlap. Eliminating all exposed I/O would give roughly **3.69 tok/s if the other costs stayed fixed**. The aggregate rate of 406.01 × 2.644 MiB/s includes time outside reads. It cannot tell us whether the drive saturated during individual bursts.

A useful next measurement would align device throughput and outstanding read counts with layer boundaries, cache misses and compute intervals. High bandwidth with queued reads suggests reducing bytes. Gaps with no outstanding requests suggest looking at when reads become eligible. This trace remains an open experiment.

## Could predictive expert loading hide the wait?

The router determines which expert weights a layer needs. If we can predict a cache miss before that decision, the engine can fetch those weights while earlier layers compute. Predicting an expert already in RAM saves no disk time.

We replayed two traces using the original layer start times, measured read latencies, a 128 MiB staging limit, two layers of lead and four lanes. With exact knowledge of future misses and spare I/O capacity, the following reads **finished** before their consuming layer started.

| Trace | Reads ready on time | Layer groups with every required read ready | Peak staging |
|---|---:|---:|---:|
| Tides | 4,116 / 4,583 (89.8%) | 2,060 / 2,156 | 82.875 MiB |
| Sky | 4,974 / 5,306 (93.7%) | 2,354 / 2,439 | 76.5 MiB |

These are offline readiness estimates. Removing stalls would advance later layers, reducing the available lead time. Live speculative requests would also compete with demand reads.

The recent-route heuristic produced no cold candidates. A two-layer stale-gate probe proposed up to two nonresident experts per layer. On tides it predicted 2,172 of 4,583 misses (47.4% coverage), but only 2,172 of 7,308 guesses were useful (29.7% precision). Fetching every guess immediately would have risked 5,136 unnecessary reads for those batches. We did not measure that as live traffic.

Selecting layers on the first 32 tokens and scoring the next 32 produced 366 useful guesses out of 768, covering 366 of 1,722 misses. The next test should score predictions by **exposed wait saved per extra byte**. Compare demand-only reads against bounded read-ahead with demand priority, then verify unchanged routing and output.

[Prediction and readiness counts](prediction.csv)

## Experiment index

The comparisons below span multiple builds and prompts. Compare each row internally. Figures come from the archived study summaries unless linked to individual run records.

| Area | Observation | What it tells us |
|---|---|---|
| 01 · Startup | Suppressing eager mapping reduced load from 188.622 to 12.609 s. Decode fell from 0.747 to 0.615 tok/s. | Measure startup separately. |
| 02 · Reader count | With 14.5 GiB cache, four and eight readers reached 0.528 and 0.521 tok/s in one early pair. | More workers alone didn't fix that configuration. |
| 03 · Expert cache | At eight readers, moving from 8 to 12 GiB reduced reads from 2,555 to 2,336 MiB/token and raised decode from 0.599 to 0.705. | Report cache size and miss traffic together. |
| 04 · Embedding rows | Streaming embedding rows with a larger cache raised 0.528 to 0.607 tok/s. | Two changes prevent isolating either contribution. |
| 05 · Approximate routing | Substitution margins 0, 0.075 and 0.15 yielded 0.528, 0.706 and 1.097 tok/s. Perplexity rose 2.28% and 3.61% relative to standard routing over 67 positions. | Substitution can change answers at fixed weight precision. |
| 06 · Layout | Packing four layers gained 4.5% on one prompt. Twelve gained 13.3% on another. Full packing gained 39.1% in the [matched series](README.md). | These prompts cannot establish a scaling law. The full pack needed 191.25 GiB extra. |
| 07 · Compression | Raw packing finished the read replay in 1.094 s versus 1.272 s compressed. | CPU decompression and barriers matter alongside physical bytes. |
| 08 · Prompt lookup | A 0.516 tok/s control fell to 0.512 and 0.498 on two lookup settings. Reads increased. | This speculation strategy did not pay off. |
| 09 · Output head | Initial CUDA attempts hit a sampling timeout or memory guard. Keeping experts on CPU removed a 512 MiB staging arena. | Budget staging allocations before moving tensors. |
| 10 · Scatter reads | At eight readers the standard-routing median rose from 0.905 to 1.144 tok/s with matching output text. | Direct placement reduced exposed waits at unchanged read volume. |
| 11 · Expanded GPU placement | Standard routing with an 18 GiB cache measured 1.376 tok/s in a serial tides run. | This was a separate setup from the scatter trial. |
| 12 · Faster approximate routing | Expanded CUDA placement, margin 0.175 and 18 GiB cache reached 2.644 tok/s. | The short quality screen leaves general task quality open. |
| 13 · Ideal drafts | Replay with known future tokens moved the 1.376 reference to 1.574, 1.668 and 1.763 tok/s at widths 2, 4 and 8. | These are simulations with advance knowledge. |
| 14 · Read-ahead | With perfect miss knowledge, 89.8% of tides and 93.7% of sky reads finished by the layer deadline. | The real predictor recovered fewer misses and made false predictions. |
| 15 · Scheduling | Selective reader wakeups gained 0.4% on one prompt and lost 1.9% on another. Six compute threads reached 1.930 tok/s versus 1.9265 at eight. | Keep a simple schedule until a wider test shows a consistent benefit. |

## Storage replay details

Four lanes replayed 769 fetches from 604 experts across 127 layer groups. Each layout ran three times in rotating order with layer barriers. All compressed records decompressed to their original bytes.

| Layout | Median wall time | Device reads | Median p95 layer wait |
|---|---:|---:|---:|
| Separate projection reads | 2.776 s | 5.150 GB | 42.74 ms |
| One raw record per expert | 1.094 s | 5.141 GB | 13.91 ms |
| Zstandard records | 1.272 s | 3.255 GB | 16.90 ms |

Raw packing delivered the shortest wall time. Compression saved 36.8% of physical reads versus separate projections. No live generation result was measured for compression.

## Cases where the apparent win reversed

With standard routing and streamed embeddings, increasing cache from 14.5 to 15.5 GiB helped the bicycle prompt by 2.2% and slowed tides by 7.1%, even though reads fell on both. Deferring page release in another screen helped sky by 0.9% while tides dropped from 2.0525 to 1.814 tok/s. A single prompt can reward the wrong configuration.

Keep the expert cache and prompt KV cache separate when recording results. Resident weights save storage reads. Reusing a prompt prefix avoids recomputing prompt tokens. One does not establish the other.

## What happens on the next prompt?

The archived chat bridge requested a KV reset on every generation. Its worker could stay loaded between requests, but the bridge requested no prompt-prefix reuse. The short benchmarks above do not establish multi-turn performance.

For a follow-up, keep the worker and memory budget fixed. Compare the reset policy against reuse of a verified common token prefix. Use independent sessions and invalidate incompatible state. Retain a bounded expert cache, fetch actual misses on demand and give speculative reads lower priority. Test the following sequence with prediction off and on.

| Request | Check |
|---|---|
| Cold prompt, then exact repeat | Record initial load separately. Verify how many prompt tokens the second request actually reused. |
| Append a user turn | Compare the reused prefix with the fully rendered token sequence, including template and tools. |
| Change an earlier turn | Reuse only the valid prefix. Compare the new continuation with a clean run. |
| Switch topics or sessions | Check state isolation, eviction pressure and performance with no reusable conversation history. |
| Return after eviction or restart | Require a correct cold fallback and record its cost. |

Record time to first token, uncached input tokens, decode rate, expert cache hits, demand bytes, speculative bytes, late reads, evictions and exposed wait on every request. Compare generated IDs and routing against clean controls before claiming speedups. Report median and tail latency across repeats so a fast second turn cannot hide later stalls.
