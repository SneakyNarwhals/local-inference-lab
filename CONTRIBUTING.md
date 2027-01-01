# Test one versus two draft tokens

Can a second speculative token pay for itself at longer context?

1. Choose a public or synthetic prompt. Record its token count after templating. Start at 16,384 tokens and repeat at 65,536 if memory permits.
2. Hold the model, quantization, runtime build, GPU placement, KV precision, sampler, seed and output budget fixed. Record the actual settings used.
3. Warm each draft length independently. Changing the horizon can change recurrent rollback storage, so a saved slot from another horizon may be incompatible.
4. Alternate the order across at least three pairs per context. Report each run, including failures. Keep cold prefill and warm decode separate.
5. Compare generated tokens per second, accepted and proposed counts, cached tokens, free VRAM and output agreement. Flag early stops or divergent continuations.

Include the CPU, GPU, memory capacities, public build revision and any modifications. Share a minimal synthetic example and a table of results. Omit private prompts, raw logs, machine names, local paths, environment dumps and credentials.
