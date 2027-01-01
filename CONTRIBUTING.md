# Contributing a comparison

By submitting a contribution, you agree to license it under the [terms for that material](LICENSING.md). Code and launch profiles use MIT. Documentation and benchmark datasets use CC BY 4.0. Please identify any third-party material and its terms before submitting.

Open an issue with a short result and the run table below, or submit a pull request with a Markdown report and a small CSV. Include regressions, failed runs and changes that affected outputs. Please use public or synthetic inputs.

## What to include

- The question, control and single change under test. If several changes are bundled, list all of them.
- CPU, GPU, RAM, VRAM, operating system, runtime and build revision. Include storage type for paging experiments.
- Model and quantization, placement, KV precision, context capacity, rendered input length, sampler, seed and output cap.
- Warm-up order, whether the worker restarted and how you confirmed prefix reuse. State which times include loading.
- An independent correctness check and any differences between runs. Label simulations separately from live inference.

```csv
arm,repeat,order,input_tokens,cached_tokens,output_tokens,load_s,first_token_s,prefill_tok_s,decode_tok_s,free_vram_mib,output_check
```

Leave unavailable measurements blank. For SSD experiments add expert cache size, routing policy, worker count, read MiB per token and exposed stall time. For speculation add proposals, accepted tokens and draft length.

Remove private prompts, machine names, personal paths, credentials, environment dumps and raw sessions before sharing. Check your commit name and email. Include only material you have permission to share.

## Example · Test one versus two draft tokens

Can a second speculative token pay for itself at longer context?

1. Choose a public or synthetic prompt. Record its token count after templating. Start at 16,384 tokens and repeat at 65,536 if memory permits.
2. Hold the model, quantization, runtime build, GPU placement, KV precision, sampler, seed and output budget fixed. Record the actual settings used.
3. Warm each draft length independently. Changing the horizon can change recurrent rollback storage, so a saved slot from another horizon may be incompatible.
4. Alternate the order across at least three pairs per context. Report each run, including failures. Keep cold prefill and warm decode separate.
5. Compare generated tokens per second, accepted and proposed counts, cached tokens, free VRAM and output agreement. Flag early stops or divergent continuations.

Run `node check.mjs` after editing the published studies. The checker validates the repository's existing comparisons. New measurements need their own checks.

[Testing methods](METHODS.md) · [Lab index](README.md)
