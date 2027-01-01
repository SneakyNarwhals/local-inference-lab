# SneakyNarwhals · Local inference lab

**How far can we push local AI on hardware people already own?**

SneakyNarwhals documents inference engine optimizations, benchmarks, tradeoffs and failures on consumer hardware. These five studies used a laptop with a Ryzen 5 6600H, about 29 GiB of usable RAM and an NVIDIA RTX 3050 Laptop GPU with 4 GiB of VRAM.

**[397B from SSD](ssd/README.md)** · We reached **1.94 tok/s** across two short runs with approximate expert routing. With standard routing, direct scatter reads raised median generation speed **26.4%** while reading the same 2,072 MiB per token.

**[Qwen4 speed and parity](qwen4-parity.md)** · Our fastest individual runs reached **386.83 tok/s prefill** and **30.75 tok/s decode**. In a separate 4K test, the optimized standard model reached **245.22 prefill and 19.33 decode** with 128/128 generated token IDs and all 2,560 reported top-20 entries matching the control.

## Best recorded speeds

The fastest prompt and fastest generation came from different runs. Each row shows one complete measurement with **zero cached prompt tokens**. Bold marks the highest rate for that model among the archived runs we checked.

| Model and test | Input | Output | Prefill, tok/s | Decode, tok/s |
|---|---:|---:|---:|---:|
| Qwen4 35B A3B · staging verification | 5,155 | 96 | **386.83** | 18.40 |
| Qwen4 35B A3B · one draft token | 552 | 64 | 197.61 | **30.75** |
| Glimmer 1.5 30B · SoloSpec control | 7,541 | 128 | **291.49** | 3.05 |
| Glimmer 1.5 30B Abliterated · FFN placement test | 5,080 | 192 | 199.10 | **7.98** |

These single runs used different builds, prompts and settings. The Qwen4 peaks used standard weights. The Glimmer prefill control reported INT4 Q4_K in its loader metadata. Its exact weight identity relative to the decode run is unconfirmed. The Qwen4 decode peak covered just over two seconds of generation. Use the repeated trials below to judge the effect of each change.

## Controlled comparisons

| Study | What changed | Measured result |
|---|---|---|
| [01 · Glimmer 30B](01-glimmer.md) | Combined CPU, GPU and transfer changes at 4K | Prefill +11.63% and decode +17.48% |
| [02 · Qwen4 hybrid inference](02-qwen4.md) | Pinned staging with a larger draft microbatch, then a separate KV threshold test | 64K prefill +9.3% and 32K decode +9.03% in separate comparisons |
| [03 · Speculative decoding](03-mtp.md) | Increased the draft horizon from one to two at 16K | Sampled decode fell 16.1% despite more accepted tokens |
| [04 · llama.cpp and Strata](04-engines.md) | Compared fresh and warmed processes | The 512-token prefill ranking reversed |
| [05 · Streaming 397B from SSD](ssd/README.md) | Replaced intermediate copies with direct scatter reads | With substitution fixed at 0.15, median decode rose 30.3% to 1.94 tok/s |

## Check the numbers

Run `node check.mjs` with Node.js 22 or newer. No packages, GPU or model downloads are required. The checker recalculates headline results from the CSVs and checks local article links.

- [Peak timings](data/peaks.csv) give the original milliseconds. Divide input tokens by prompt seconds and output tokens minus one by generation seconds. The first token ends prefill.
- [Paired trials](data/paired.csv) record process order and throughput for the Glimmer and Qwen4 KV comparisons.
- [Draft trials](data/mtp.csv) record individual completions. [Draft summary](decode.csv) rounds the two-run means.
- [Engine trials](data/engines.csv) use `l` for llama.cpp and `s` for Strata. The `trial` rows use fresh processes. Match counts compare against llama.cpp at the same length and repeat.
- [Prefill screen](prefill.csv) contains rounded results from a separate Qwen4 optimization study.

The first four studies include 56 run records and four peak measurements. The [SSD study](ssd/ssd.csv) adds 18 runs. The [Qwen4 parity table](data/qwen4-parity.csv) includes the 32K runs already in the paired trials. We report arithmetic means for repeated trials in studies 1–4 and medians for study 5. Exact output agreement applies to the measured prompts only.

The archive contains measurements and methods. It omits raw prompts, responses, model weights, build patches and private configuration. The arithmetic can be checked independently. Recreating the original workloads exactly requires additional materials.

[How to contribute a matched draft comparison](CONTRIBUTING.md)
