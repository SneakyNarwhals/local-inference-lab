# 4 · How warm-up reversed an engine comparison

Which engine processes a 512-token prompt faster? On the same laptop with the same Inkling 2 Mini UD-Q4_K_M file, the answer changed when we kept each engine running.

| Mean 512-token prefill | llama.cpp | Strata |
|---|---:|---:|
| Fresh process | 40.9 tok/s | 122.9 tok/s |
| Warm process | 174.2 tok/s | 124.9 tok/s |

The two fresh llama.cpp measurements were 25.93 and 55.91 tok/s. That spread was reason enough to investigate before picking an engine. Model loading was excluded in both procedures.

## Two procedures

Both used six CPU compute threads, one slot, 4,608 context, 8-bit K/V, greedy decoding and no draft model. We supplied identical input IDs. Decode covers the 127 intervals after the first of 128 generated tokens.

- **Fresh processes.** At each of 512 and 4,096 tokens we ran llama.cpp, Strata, Strata, llama.cpp. The operating system's file cache was uncontrolled.
- **Warm processes.** Each engine first handled a 4,096-token prompt and 128 output tokens. We discarded that warm-up, then measured 512, 2,048, 128, 4,096, 256 and 1,024 tokens in that order and in reverse. A separate two-token request displaced the previous prefix before each measurement. We checked reuse and excluded the displacement request from timing.

The installed llama.cpp build based on revision 02227e8 used custom dynamic memory and mixture-of-experts caching. Strata revision 464a7bde used its default placement. This compares two configurations. It cannot isolate the effect of the engine implementation, memory placement or filesystem caching.

## Checking the output

Across all six warmed lengths, llama.cpp led on mean prefill and decode. Eleven of twelve paired warm outputs matched completely. At 1,024 tokens in repeat two, the common prefix was 86 tokens. Positions 87 and 112 differed, so **126 of 128 positions matched**. Prefix length alone would substantially overstate the disagreement.

For an interactive service, report a warmed comparison with prefix reuse controlled. For occasional command-line use, report fresh-process results and measure loading separately. Publish both when users may run either way.

[All 32 runs](data/engines.csv) · [Back to the lab](README.md)
