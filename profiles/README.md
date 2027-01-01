# Laptop launch profiles

These Linux x86-64 profiles capture the explicit server arguments, environment overrides and shared-library order from our single-model router. The reference laptop had a Ryzen 5 6600H, about 29 GiB usable RAM and a 4 GiB RTX 3050 Laptop GPU. We ran one model at a time.

**Compatibility.** Both profiles require modified llama.cpp builds. The JSON files describe the complete launch settings. They don't supply the engines, model weights, private chat templates or a source build recipe. A stock server can reject the flags or silently ignore custom environment switches. Anyone with Python 3.11+ can preview the command. Running the exact configurations requires the matching binaries.

| Setting | [Qwen4 35B A3B](qwen4.json) | [Muse Glimmer 1.5 30B Abliterated](glimmer.json) |
|---|---|---|
| Architecture | Mixture of experts, UD-Q4_K_M | Dense, INT4 Q4_K |
| Context capacity / slots | 131,072 / 1 | 262,144 / 1 |
| Batch / microbatch | 2,048 / 512 | 2,048 / 512 |
| CPU threads, decode / batch | 6 / 8 | 6 / 8 |
| Target / draft GPU layers | 16 / 0 | 4 / 1 |
| KV precision | Q8_0 | Global Q4_1, sliding window F16 |
| Speculation | Embedded MTP, one proposal, probabilistic | External DFlash2, up to three proposals |
| Draft microbatch | 256 | 128 |
| Sampling | Temperature 1, top-p 0.95, top-k 20 | Temperature 1, top-p 0.95, top-k 64 |
| Reasoning request | xhigh, 8,000-token budget | xhigh, no explicit budget argument |

Both use memory mapping, Flash Attention, explicit placement and disabled automatic fitting. The reasoning settings reflect the saved serving profiles. The controlled greedy benchmarks set their own sampling parameters. Context capacity alone says little about sustained throughput.

## Preview, verify, launch

From the repository root, preview either profile without files or a GPU.

```sh
python3 profiles/launch.py qwen4
python3 profiles/launch.py glimmer
```

For a matching installation, prepare one directory per profile. Symlinks are sufficient. Use the exact filenames in each JSON file's `weights` list inside `weights/`. Supply your compatible template as `template.jinja`. Store the base server and all of its normal companion libraries under `server/`. Keep the following directories in the listed search order.

- **Qwen4** uses `gate/` for the four KV and concurrency libraries, `grouped/` for the earlier grouped build, then `server/`, `cuda/` and `cuda64/`. The last two point to CUDA's x86-64 target library directory and lib64. Both model shards belong together. Only the first is passed on the command line.
- **Glimmer** uses `combined/` for the replacement CPU and base libraries plus `stripe.so`, followed by `server/`. The second GGUF is the matching DFlash draft. It is passed separately.

The JSON's SHA-256 entries identify the server executable and overlay binaries. The preflight verifies those files, checks that the model files and template exist, and refuses mismatched builds. It does not validate weights, template semantics, remaining dependencies, available memory or driver compatibility. Use a clean shell with trusted local files.

```sh
python3 profiles/launch.py qwen4 --root ./runtime/qwen4 --check
python3 profiles/launch.py qwen4 --root ./runtime/qwen4 --run --port 8080
```

Stop the first server before starting the other profile. Both bind to loopback.

```sh
python3 profiles/launch.py glimmer --root ./runtime/glimmer --check
python3 profiles/launch.py glimmer --root ./runtime/glimmer --run --port 8080
```

## Which changes earned their place?

**Qwen4.** Keep routed experts on CPU with the 41-layer CPU MoE setting and place the per-layer embedding tensor on CPU. The optimized build groups prompt work, stages transfers through pinned memory and overlaps shared branches. Its six-layer selective Q8 transfer activates at 32,768 padded cache cells. [The 32K comparison](../02-qwen4.md) measured that threshold on Abliterated weights. [Standard-weight parity](../qwen4-parity.md) was checked separately at 4K. The 30.75 tok/s peak used a different short screening setup.

**Glimmer.** Transfer the features needed by the draft, overlap global KV transfers within the validated range and upload weights three splits ahead. Use four-column CPU verification and distribute 25% of gate and up projection rows across the GPU on 16 layers. [The combined trial](../01-glimmer.md) gained 17.48% decode on the 4K fixture. The slower control also had more free VRAM. We did not measure a separate contribution from every switch.

## Adapting to another laptop

Start with a short fixed prompt and a 128-token greedy output. Record cache hits, prefill and decode separately, free VRAM, host memory and storage reads. Save generated IDs and top-20 log probabilities where available. Repeat in reverse order. Then try a longer input and a reused prefix. If memory runs low, reduce GPU placement or context one setting at a time and record the change. Keep the original comparison as a control. [See the measurement protocol](../CONTRIBUTING.md).

[Return to the lab](../README.md)
