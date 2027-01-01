# 2 · Moving less data in hybrid Qwen4 inference

We tested two changes at different stages of development on Qwen4 35B A3B Abliterated, UD-Q4_K_M. One improved prompt processing. The other changed when a cache optimization turned on during generation. Each has its own baseline.

## Prompt processing

A fused-mask reference used a 128-token draft prefill microbatch. The target batch and microbatch stayed at 4,096 and 1,024. We tested a bounded staging buffer in pinned host memory on the existing CUDA stream, then paired it with a 256-token draft microbatch.

| 16,384-token input | Prefill, tok/s |
|---|---:|
| Reference | 314.27 |
| Larger draft microbatch alone | 325.59 |
| Staging alone | 327.57 |
| Both | 338.07 |

The combined change gained **7.6% at 16K** and **9.3% at 64K** (312.65 to 341.67 tok/s). These are uninstrumented screening measurements. A separate 16K Nsight trace recorded host-to-device traffic falling from 357.51 to 338.16 GiB. Transfer speed during copies changed only slightly, from 12.27 to 12.36 GiB/s.

Why stop at 256? The 512-token microbatch alone left only 43 MiB of sampled free VRAM. The selected combination left 121 MiB. An early expert callback improved the 16K result to 345.11 tok/s but finished at 341.33 at 64K, just below the simpler version.

A reported 4.1% decode slowdown prompted a follow-up. Restoring the same 65,532 cached tokens produced identical greedy continuations at 18.63 and 18.64 tok/s with 253 of 257 proposals accepted in both runs. The earlier slowdown did not recur in this pair.

## Generation at 32K

A later build packed Q8 key and value cache data for selective transfer on six layers. We changed a single threshold from 65,536 to 32,768 padded cache cells. Padding means the optimization can activate before the actual token count reaches that boundary.

| Threshold | Mean prefill, tok/s | Mean decode, tok/s | Packed transfers per run |
|---|---:|---:|---:|
| 65,536 | 297.44 | 15.65 | 0 |
| 32,768 | 297.63 | 17.06 | 828 |

With grouped prefill, logical dispatch, concurrent branches, one draft token and 131,072 capacity fixed, the lower threshold improved decode by **9.03%**. Prefill moved just 0.07%. Each fresh process received the same uncached 32,768-token prompt and produced 128 greedy tokens at seed 716. Control and candidate ran twice each in ABBA order. All IDs and recorded top-20 distributions matched, with 58 of 69 proposals accepted every time.

The activation count verifies that the experiment actually exercised the intended path. A replication should record padded occupancy as well as input length. This single prompt leaves the best threshold on other hardware unresolved.

[Prefill screen](prefill.csv) · [32K runs](data/paired.csv) · [Next experiment](03-mtp.md)
