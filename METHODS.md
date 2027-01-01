# Measuring a change on your own machine

Start with the user-visible delay you want to reduce. A change can shorten model loading, improve prompt processing or speed up generation. Those gains can move in opposite directions. Our [on-demand loader](ssd/README.md) delivered the first token 175.5 seconds sooner while decoding more slowly.

## 1. Choose a comparison

| Where the model fits | First comparison | Check before interpreting it |
|---|---|---|
| Entire active workload fits in GPU memory | Compare drafting off against one draft token at fixed placement. | Include KV, draft weights and temporary buffers in the memory budget. The laptop studies do not establish gains for fully GPU-resident models. |
| Weights fit in RAM with partial GPU placement | Hold layer placement fixed and change one transfer or batching option. | Record host paging, free VRAM and the split between CPU and GPU work. A larger batch can crowd out the cache. |
| Weights exceed RAM | Start with standard routing and change reader layout or worker count. | Confirm actual expert reads, cache hits and exposed I/O waits. Run approximate routing separately and score quality. |

A mixture-of-experts model selects a subset of experts for each token. A dense model uses its dense layers on every token. A placement that saves expert reads on Ornith may have no equivalent on Glimmer. Check the architecture before copying a setting.

## 2. Define one reproducible workload

Record the model revision, weight quantization, runtime revision, local modifications, linked libraries and driver. Save the actual server flags and sampling overrides without private paths. Record CPU model, system RAM, GPU and VRAM, power mode and storage type. On a laptop, note whether it was plugged in and how clocks changed during the run.

Choose a synthetic or public prompt. Save the exact rendered input or a public generator plus its seed. Record the token count after templating. Changing the template, tool definitions or reasoning settings can change the model input even when the visible question is identical.

For a first screen, use a 4,096-token prompt and 128 greedy output tokens if they fit. Then test a longer input representative of your own workload. Keep input IDs, output cap and sampler fixed across each pair. If one run stops early, preserve that observation and report the actual generated length.

## 3. Separate four cache conditions

| Condition | Procedure | What it measures |
|---|---|---|
| New process | Restart between requests. Record weight loading separately. | Startup cost. The OS page cache may still be warm. |
| Warm process, new prompt | Keep the worker loaded, displace prior prompt state and verify cached token counts. | How quickly a resident model handles new work. |
| Reused prefix | Repeat a request, append a turn, then branch from an earlier message. | How much computation a valid prefix saves and whether branching remains correct. |
| Expert cache pressure | Change topics and return to the initial task. Retain the same memory budget. | Whether eviction and re-reading overwhelm useful work. |

For the first two conditions, run control → candidate → candidate → control. Repeat with the opposite order if practical. Report all measurements and their spread. Two observations per arm describe a fixture, with little information about variance. Keep instrumented traces separate from performance measurements.

## 4. Calculate rates without mixing timing boundaries

The [peak records](data/peaks.csv) use the runner's prompt and generation durations. For the short Qwen4 MTP run, the prompt had 552 tokens and the response had 64. The first token ended prefill.

```text
Prefill = 552 / 2.793423 s = 197.61 tok/s
Decode  = (64 - 1) / 2.048854 s = 30.75 tok/s
```

The same row supplies both rates. The 386.83 tok/s prefill record came from a separate 5,155-token prompt. Combining those peaks into an estimated request time would describe a run we never observed.

For a comparison, calculate each run's rate before averaging. Use the raw precision, then round the final change. For instance, the [MTP trials](data/mtp.csv) average 17.3776 and 14.5739 tok/s. Moving from one draft token to two reduced throughput by 16.1%. Using the displayed rates alone gives 16.2%.

For streamed weights, multiply expert MiB per token by decode tokens per second to estimate average expert traffic. Multiply by 1,048,576 and divide by 1,000,000,000 for decimal GB/s. Compare the result with [direct read tests](ssd/bandwidth.csv) and a measured device timeline. Only the timeline can show whether the device stayed busy during the critical intervals.

## 5. Check correctness before interpreting speed

- **Visible text** can match even when token IDs or probabilities change. Report exactly which representation you compared.
- **Token IDs** can be compared position by position when tokenizers match. Also record the first difference. In the [engine comparison](04-engines.md), an 86-token common prefix and 126 matching positions out of 128 described the same output pair.
- **Top-20 parity** compares the ordered returned tokens and their reported log probabilities at every output position. It covers part of the distribution at the available precision. [Qwen4 results](qwen4-parity.md) distinguish this from draft acceptance.
- **Task quality** needs an independent expected result. For code, execute a separate test. For retrieval, verify the requested value. For a change to expert selection, use held-out tasks and report failures by category.
- **Context capacity** is the configured upper bound. A long completion demonstrates feasibility on that input. It does not establish reliable retrieval throughout the window.

## 6. What can be checked here?

| Evidence | Available | Still needed for independent reproduction |
|---|---|---|
| [Timing and throughput](data/paired.csv) | Numeric rows, run order and arithmetic checker | Original requests and matching runtime |
| [Qwen4 output comparisons](data/qwen4-parity.csv) | Counts, control identity and first ID difference | Full recorded token sequences and probability rows |
| [Laptop profiles](profiles/README.md) | Arguments, explicit environment settings, library order and selected binary hashes | Matching custom builds, compatible templates and weights |
| [Expert streaming](ssd/appendix.md) | Live measurements, bandwidth trials and prediction summaries | Original pack, runtime, trace files and replay inputs |

[Submit a comparison](CONTRIBUTING.md) · [Return to the lab](README.md)
