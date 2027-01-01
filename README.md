# SneakyNarwhals · Local inference lab

**How far can we push local AI on hardware people already own?**

SneakyNarwhals documents inference engine optimizations, benchmarks, tradeoffs and failures on consumer hardware. These five studies used a laptop with a Ryzen 5 6600H, about 29 GiB of usable RAM and an NVIDIA RTX 3050 Laptop GPU with 4 GiB of VRAM.

[Testing methods](METHODS.md) · [Launch guide](profiles/README.md) · [Speed and parity](qwen4-parity.md) · [SSD research](ssd/appendix.md) · [Contribute results](CONTRIBUTING.md)

**Licensing** · [MIT](LICENSE) covers code and launch profiles. [CC BY 4.0](LICENSES/CC-BY-4.0.txt) covers documentation and benchmark datasets. Both permit commercial reuse. See the [scope and attribution guide](LICENSING.md).

## Start here

| If you're trying to… | Start with | Watch for |
|---|---|---|
| Fit a dense model into limited VRAM | [Glimmer 30B](01-glimmer.md) | More GPU work can leave too little memory for the next request. |
| Keep a mixture-of-experts model responsive at long context | [Qwen4](02-qwen4.md) | Count the cache cells that trigger transfers, including padding. |
| Choose a speculative draft length | [One to four draft tokens](03-mtp.md) | Higher accepted counts can accompany lower throughput. |
| Compare inference engines fairly | [llama.cpp and Strata](04-engines.md) | A warm process and a reused prompt are different conditions. |
| Serve a model larger than system RAM | [397B expert streaming](ssd/README.md) | Separate time spent waiting for reads from total bytes fetched. |

### Check the published data on any machine

With Git and Node.js 22 or newer, the following commands download this repository and run the offline checks. The two optional previews use Python 3.11 or newer. They print the command lines without starting a server.

```sh
git clone https://github.com/SneakyNarwhals/local-inference-lab.git
cd local-inference-lab
node check.mjs
python3 profiles/launch.py qwen4
python3 profiles/launch.py glimmer
```

No GPU, model weights or additional packages are required for those checks. To run inference, read the [custom runtime requirements](profiles/README.md) first. The repository includes measurements, launch configurations and validation tools. It does not distribute the modified engines.

## Laptop profiles and research appendix

| Start here | What's included |
|---|---|
| [Qwen4 35B A3B profile](profiles/qwen4.json) | 131,072 context, CPU experts, 16 GPU layers, Q8 KV and one-token MTP |
| [Glimmer 30B profile](profiles/glimmer.json) | 262,144 context, four GPU target layers, mixed KV precision and a DFlash2 draft |
| [Preview and verify the profiles](profiles/README.md) | Exact server flags, environment overrides, library ordering and a Python launcher. Both profiles require custom binaries, which are excluded. |
| [SSD paging appendix](ssd/appendix.md) | **Work in progress.** Our SSD-backed runtimes still have substantial I/O overhead. Fifteen investigations cover bandwidth, expert packing, routing and predictive reads. |

## Highlights

**[397B from SSD](ssd/README.md)** · We reached **1.94 tok/s** across two short runs with approximate expert routing. With standard routing, direct scatter reads raised median generation speed **26.4%** while reading the same 2,072 MiB per token.

**[Qwen4 speed and parity](qwen4-parity.md)** · Our fastest individual runs reached **386.83 tok/s prefill** and **30.75 tok/s decode**. In a separate 4K test, the optimized standard model reached **245.22 prefill and 19.33 decode** with 128/128 generated token IDs and all 2,560 reported top-20 entries matching the control.

**[Glimmer at 200,000 tokens](01-glimmer.md)** · A single long request completed at **196.15 tok/s prefill and 5.177 tok/s decode** with a minimum sampled 559 MiB of free VRAM. Its 128 output IDs matched the archived control. We lack probability records for that control.

## What slowed inference down?

These firsthand llama.cpp reports describe problems we also investigated. The measurements below come from our laptop. The reporters used different models, hardware or backends, and we haven't tested our changes on their machines.

| Reported symptom | What we changed | What to measure |
|---|---|---|
| [Prompt processing slows when weights exceed VRAM][offload] | On [Glimmer 30B](01-glimmer.md), we scheduled weight uploads ahead of use, reduced draft feature transfers and split part of the projection work across CPU and GPU. The combined build raised 4K prefill **11.63%** and decode **17.48%**. | Record both phases and minimum free VRAM. Our lowest sample fell from 1,157 to 859 MiB. The test measured the changes together. |
| [Generation slows as context fills][context] | On [Qwen4](02-qwen4.md), we activated selective Q8 cache transfers on six layers at 32,768 padded cells instead of 65,536. At 32K, decode rose **9.03%** with [matching output and top-20 probabilities](qwen4-parity.md). | Log occupied tokens, padded cells and transfer counts. Our control performed zero packed transfers and each candidate run performed 828. Longer contexts need their own comparisons. |
| [High draft acceptance still leaves decoding slower][speculation] | We [shortened Qwen4's draft horizon](03-mtp.md) from two tokens to one. Sampled throughput rose from **14.57 to 17.38 tok/s** with the same continuation. | Time completed output and count proposals. The reporter compared a separate draft model against plain decoding. Our comparison used two enabled MTP settings. |
| [Reading experts from disk stalls a model larger than RAM][disk] | We [packed expert weights and read directly into their destination buffers](ssd/README.md). With standard routing and the same pack, scatter reads raised median decode **26.4%** at unchanged read volume. | Measure exposed I/O wait per token. It fell from 657 to 382 ms. The report concerned prompt processing. Our reader comparison measured generation. |

For a first comparison, hold the weights and input fixed, record prompt reuse, and repeat in reverse order. In our [two-engine test](04-engines.md), warming the processes reversed the 512-token prefill ranking.

[offload]: https://github.com/ggml-org/llama.cpp/discussions/15211
[context]: https://github.com/ggml-org/llama.cpp/issues/28734
[speculation]: https://github.com/ggml-org/llama.cpp/issues/25908
[disk]: https://github.com/ggml-org/llama.cpp/issues/29130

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

## Where another machine would help

1. **Long-context speculation.** Does one draft token still beat two on a different CPU and GPU at 65,536 input tokens? The [paired procedure](CONTRIBUTING.md) keeps rollback state compatible.
2. **Sustained laptop performance.** Repeat the same prompt with a warm process, verify prefix reuse is disabled, and record clocks and throughput across consecutive runs.
3. **SSD read-ahead.** Can a predictor reduce exposed wait without flooding the drive with unnecessary requests? Our [prediction study](ssd/appendix.md) separates a perfect-information estimate from actual guesses.

We welcome regressions, failed reproductions and matching results. [Report a comparison](CONTRIBUTING.md) with the exact build, resource limits and an independent correctness check.
