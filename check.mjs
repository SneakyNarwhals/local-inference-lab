import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
const articles = ['README.md', '01-glimmer.md', '02-qwen4.md', '03-mtp.md', '04-engines.md'].map(read)
for (const page of articles) {
  for (const [, path] of page.matchAll(/\]\(([^)]+)\)/g)) read(path)
}
function load(file, count) {
  const [header, ...lines] = read(file).trim().split(/\r?\n/)
  const keys = header.split(',')
  assert.equal(lines.length, count)
  return lines.map(line => {
    const values = line.split(',')
    assert.equal(values.length, keys.length)
    return Object.fromEntries(keys.map((key, i) => [key, values[i]]))
  })
}
function mean(rows, key) {
  assert.equal(rows.length, 2)
  return (+rows[0][key] + +rows[1][key]) / 2
}
function verify(page, value, digits, expected) {
  assert.equal(value.toFixed(digits), expected)
  assert.ok(articles[page].includes(expected), expected)
}
const peaks = load('data/peaks.csv', 4)
for (const row of peaks) {
  assert.equal(row.cached, '0')
  const rates = [row.input * 1000 / row.prompt_ms, (row.generated - 1) * 1000 / row.generation_ms]
  const display = [row.input, row.generated].map(v => Number(v).toLocaleString('en-US'))
  const cells = [...display, ...rates.map(v => v.toFixed(2))].join(' | ')
  assert.ok(articles[0].replaceAll('**', '').includes('| ' + cells + ' |'), cells)
  console.log(row.model, row.case, cells)
}
const change = (a, b) => 100 * (b / a - 1)
const paired = load('data/paired.csv', 8)
for (const [model, page, pp, dec] of [['glimmer', 1, '11.63', '17.48'], ['qwen4', 2, '0.07', '9.03']]) {
  const runs = paired.filter(r => r.model === model)
  assert.equal(runs.map(r => r.arm).join(','), 'control,candidate,candidate,control')
  for (const [metric, expected] of [['prefill', pp], ['decode', dec]]) {
    const rate = arm => mean(runs.filter(r => r.arm === arm), metric)
    verify(page, change(rate('control'), rate('candidate')), 2, expected)
  }
  console.log(model, 'prefill +' + pp + '%, decode +' + dec + '%')
}
const screen = load('prefill.csv', 11)
for (const [input, gain] of [[16384, '7.6'], [65536, '9.3']]) {
  const rate = (mode, batch) => screen.find(r => +r.prompt_tokens === input && r.staging === mode &&
    +r.draft_microbatch === batch && r.early_callback === 'no').prefill_tok_s
  verify(2, change(rate('off', 128), rate('same_stream', 256)), 1, gain)
}
const mtp = load('data/mtp.csv', 16)
const summary = load('decode.csv', 4)
for (const s of summary) {
  for (const mode of ['greedy', 'sampled']) {
    const runs = mtp.filter(r => r.horizon === s.draft_length && r.mode === mode)
    verify(3, mean(runs, 'decode'), 2, s[mode + '_tok_s'])
    if (mode === 'sampled') for (const r of runs) {
      assert.equal(r.accepted, s.sampled_accepted)
      assert.equal(r.proposed, s.sampled_proposed)
    }
  }
}
const sampled = h => mean(mtp.filter(r => r.horizon === h && r.mode === 'sampled'), 'decode')
verify(3, -change(sampled('1'), sampled('2')), 1, '16.1')
const engines = load('data/engines.csv', 32)
for (const [state, l, s] of [['trial', '40.9', '122.9'], ['warm', '174.2', '124.9']]) {
  const rows = engines.filter(r => r.state === state)
  for (const input of new Set(rows.map(r => r.input))) {
    const rate = (e, metric) => mean(rows.filter(r => r.engine === e && r.input === input), metric)
    if (input === '512') {
      verify(4, rate('l', 'prefill'), 1, l)
      verify(4, rate('s', 'prefill'), 1, s)
    }
    if (state === 'warm') for (const k of ['prefill', 'decode']) assert.ok(rate('l', k) > rate('s', k))
  }
}
const differences = engines.filter(r => r.engine === 's' && +r.positions_matching_llama !== 128)
assert.deepEqual(differences.map(r => [r.state,r.input,r.repeat,r.positions_matching_llama]), [['warm','1024','2','126']])
const parity = load('data/qwen4-parity.csv', 8)
const appendix = read('qwen4-parity.md')
for (const r of parity) {
  if (r.profile === 'previous') {
    assert.equal(r.first_id_difference, '11')
    assert.ok(+r.matching_ids < +r.output)
    continue
  }
  assert.equal(r.matching_ids, r.output)
  assert.equal(+r.matching_top20_rows * 20, 2560)
  assert.equal(r.first_id_difference, 'none')
  if (r.profile === 'live' || r.profile === 'control') {
    for (const k of ['prefill', 'decode']) assert.ok(appendix.includes(Number(r[k]).toFixed(2)))
  }
}
for (const [prefix, page] of [['', appendix], ['', read('METHODS.md')], ['', read('CONTRIBUTING.md')], ['ssd/', read('ssd/README.md')],
    ['ssd/', read('ssd/appendix.md')], ['profiles/', read('profiles/README.md')]]) {
  for (const [, path] of page.matchAll(/\]\(([^)]+)\)/g)) read(prefix + path)
}
await import('./ssd/check.mjs')
const bandwidth = load('ssd/bandwidth.csv', 8)
const peakMiB = Math.max(...bandwidth.map(r => +r.mib_per_s))
const notes = read('ssd/appendix.md')
for (const [raw, expected] of [[peakMiB * 2 ** 20 / 1e9, '4.88'], [5.141 / 1.094, '4.70'],
  [406.01 * 2.644 * 2 ** 20 / 1e9, '1.13'], [peakMiB / 2072.47, '2.25'],
  [peakMiB / 406.01, '11.47'], [1000 / (232 + 39), '3.69']]) {
  assert.equal(raw.toFixed(2), expected)
  assert.ok(notes.includes(expected))
}
const [tides, sky, probe, held] = load('ssd/prediction.csv', 4)
assert.equal((100 * tides.ready_by_deadline / tides.cold_reads).toFixed(1), '89.8')
assert.equal((100 * sky.ready_by_deadline / sky.cold_reads).toFixed(1), '93.7')
assert.equal((100 * probe.useful / probe.guesses).toFixed(1), '29.7')
assert.equal((100 * probe.useful / probe.cold_reads).toFixed(1), '47.4')
assert.equal(probe.guesses - probe.useful, 5136)
assert.equal((100 * held.useful / held.cold_reads).toFixed(1), '21.3')
for (const [name, capacity] of [['qwen4', '131072'], ['glimmer', '262144']]) {
  const p = JSON.parse(read('profiles/' + name + '.json'))
  assert.equal(p.args[p.args.indexOf('--host') + 1], '127.0.0.1')
  assert.equal(p.args[p.args.indexOf(name === 'qwen4' ? '--ctx-size' : '-c') + 1], capacity)
  assert.ok(Object.values(p.sha256).every(h => /^[a-f0-9]{64}$/.test(h)))
}
console.log('Five studies, SSD appendix and profile settings checked.')
