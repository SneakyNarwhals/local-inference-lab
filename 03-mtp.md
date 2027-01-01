# 3 · When more accepted drafts slow generation

At 16,384 input tokens, doubling the speculative horizon from one to two accepted 49 additional proposals over a 512-token completion. **Sampled throughput fell 16.1%.** The two horizons produced the same continuation within each decoding mode.

| Draft tokens | Greedy tok/s | Sampled tok/s | Sampled accepted / proposed per run | Acceptance |
|---:|---:|---:|---:|---:|
| 1 | 19.94 | 17.38 | 207 / 303 | 68.3% |
| 2 | 18.52 | 14.57 | 256 / 507 | 50.5% |
| 3 | 15.94 | 15.07 | 285 / 675 | 42.2% |
| 4 | 12.62 | 12.39 | 289 / 885 | 32.7% |

The second position required 204 additional proposals and widened the target model's verification work. The lower acceptance fraction helps explain why the extra work paid poorly. Lengths three and four also changed the greedy continuation, limiting comparisons of identical work.

## Setting up a fair comparison

We used Qwen4 35B A3B Abliterated with embedded multi-token prediction (MTP), a 131,072-token slot, Q8_0 target KV and a 256-token draft prefill microbatch. That microbatch controls prompt processing independently of the number of proposed tokens per generation step.

We first tried restoring one saved slot across all horizons. The backend rejected it because the recurrent rollback state had different dimensions. We seeded each horizon independently with the same input, then measured two warm completions per mode at seed 716, high reasoning and a 512-token budget. Sampled runs used temperature 1.0 and the model profile's remaining sampler settings. Rates are means of the two runs. Acceptance counts repeated within each pair.

A separate 65,536-token greedy comparison also favored one draft token, 18.64 versus 17.22 tok/s. Both produced the same continuation. Two-token MTP accepted 310 of 401 proposals versus 253 of 257 with one.

For this setup we'd keep one draft token. When tuning another system, measure completed output per second alongside proposal counts and verify continuation agreement. The four-way screen compares enabled horizons only.

[Individual runs](data/mtp.csv) · [Rounded summary](decode.csv) · [Next experiment](04-engines.md)
