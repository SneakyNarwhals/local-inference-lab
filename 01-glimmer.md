# 1 · Running a dense 30B model on a 4 GiB laptop GPU

On a 4,096-token prompt, the combined build saved about **5.5 seconds** across prompt processing and generation. Most of the time saved came after the first token.

| Mean of two runs | Installed build | Combined build |
|---|---:|---:|
| Prompt processing | 17.885 s | 16.021 s |
| Generation | 23.931 s | 20.329 s |
| Prefill | 229.03 tok/s | 255.66 tok/s |
| Decode | 5.318 tok/s | 6.248 tok/s |
| Lowest sampled free VRAM across runs | 1,157 MiB | 859 MiB |

### How we divided the work

We ran Muse Glimmer 1.5 30B Abliterated (INT4 Q4_K) with four target layers and one draft layer on the GPU. The candidate combined five changes. It transferred fewer DFlash features, moved global KV data asynchronously within a bounded window, looked ahead three splits for weight uploads, verified four columns together on the CPU, and ran 25% of gate and up projection rows concurrently across 16 layers.

Both builds used standard attention, DFlash2 depth three, a 262,144-token capacity, Q4_1 global KV and F16 sliding-window KV. Batch and microbatch were 2,048 and 512. Generation used six CPU threads and batching used eight.

### How we checked the gain

We launched fresh processes in control, candidate, candidate, control order. Each processed the same uncached prompt and generated 128 greedy tokens with seed 716. Both candidate runs beat both controls in each phase. Mean rates rose **11.63% for prefill and 17.48% for decode**. All generated IDs and all 128 recorded top-20 distributions matched across the four responses.

The combined build used more VRAM. The two control decode rates also varied from 5.07 to 5.57 tok/s. Clocks were uncontrolled and the comparison cannot assign credit to any individual change.

### Can it handle a much longer input?

A separate 200,000-token prompt completed at 196.15 tok/s prefill and 5.177 tok/s decode with 559 MiB minimum sampled free VRAM. Its 128 output IDs and text matched an archived run on the same input. The archive lacked probabilities. This single completion establishes feasibility for that input. It leaves long-context acceleration and retrieval accuracy open.

[Four measured runs](data/paired.csv) · [Next experiment](02-qwen4.md)
