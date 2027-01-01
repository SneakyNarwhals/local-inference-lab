# Qwen4 35B A3B · Peak speed and output parity

## Two speed records on standard weights

| Measurement | Prompt → generated tokens | Prefill, tok/s | Decode, tok/s | What we checked |
|---|---:|---:|---:|---|
| Pinned staging, auxiliary request | 5,155 → 96 | **386.83** | 18.40 | No paired probability record |
| One-token multi-token prediction (MTP) | 552 → 64 | 197.61 | **30.75** | 29 of 33 proposals accepted |

Both requests started with zero cached prompt tokens. The first processed its prompt in 13.326 seconds. The second generated 63 intervals after the first token in 2.049 seconds. It reached the 64-token budget during reasoning, before a visible answer. The recorded generation differed from the no-draft run, and neither saved top-20 probabilities. Draft acceptance measures how often a proposal passed verification. It cannot establish output parity across builds.

## How fast did the matched outputs run?

| Variant and input | Control → optimized prefill | Control → optimized decode | Matching generated IDs | Matching top-20 rows |
|---|---:|---:|---:|---:|
| Standard, 4,096 | 222.58 → 245.22 | 14.27 → 19.33 | 128/128 | 128/128 |
| Abliterated, 32,768 | 297.44 → 297.63 | 15.65 → 17.06 | 128/128 | 128/128 |

Rates are tokens per second. Each row compares the same weights within one test. We checked the generated token ID and the full ordered list of 20 reported alternatives and log probabilities at each position. One matching completion covers **2,560 top-20 entries**. These checks cover the returned precision and selected prompts only.

**Standard at 4K.** The reference used the new runtime with grouping, MTP, concurrency and the serial override disabled. The staged and live profiles each matched the reference in a single greedy run. The table shows the live result. The previous production profile first diverged from this reference at token 11. The control choice matters.

**Abliterated at 32K.** We lowered the selective KV transfer threshold from 65,536 to 32,768 padded cells. The table shows the mean of two fresh runs per arm in control, candidate, candidate, control order. All four completions matched. Mean decode rose **9.03%**. This comparison isolates the threshold change.

[Original peak timings](data/peaks.csv) · [Per-run parity counts](data/qwen4-parity.csv) · [Hybrid inference methods](02-qwen4.md) · [Lab index](README.md)

The counts come from comparisons of archived responses. The public checker verifies the summary arithmetic. Independent token-by-token comparison would require the original response records, which remain private.
