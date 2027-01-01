import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const article = read('README.md')
const [header, ...lines] = read('ssd.csv').trim().split(/\r?\n/)
assert.equal(lines.length, 18)
const rows = lines.map(line => {
  const fields = line.split(',')
  return Object.fromEntries(header.split(',').map((key,i) => [key, fields[i]]))
})
function pair(arm, metric = 'decode_tps') {
  const v = rows.filter(r => r.arm === arm).map(r => +r[metric])
  assert.equal(v.length, 2)
  return (v[0] + v[1]) / 2
}
function check(value, digits, expected) {
  assert.equal(value.toFixed(digits), expected)
  assert.ok(article.includes(expected))
}
check(+rows[0].first_token_s - rows[1].first_token_s, 1, '175.5')
check(pair('scatter015'),2,'1.94')
check(1000 * pair('copy015','stall_s_per_token'),1,'325.5')
check(1000 * pair('scatter015','stall_s_per_token'),1,'161.5')
for (const [a,b,gain] of [['original','packed','39.1'],['copy','scatter','26.4'],['small','large','4.6'],['copy015','scatter015','30.3']]) {
  check(100 * (pair(b) / pair(a) - 1), 1, gain)
  console.log(a, pair(a).toFixed(3), b, pair(b).toFixed(3), gain + '%')
}
const readers = rows.filter(r => r.experiment === 'reader')
assert.equal(readers.length, 4)
assert.ok(readers.every(r => r.expert_mib_per_token === '2072.47' && r.routing === 'standard'))
check(1000 * pair('copy','stall_s_per_token'), 0, '657')
check(1000 * pair('scatter','stall_s_per_token'), 0, '382')
const peak = rows.reduce((a,b) => +a.decode_tps > +b.decode_tps ? a : b)
assert.equal(peak.routing, 'approximate')
check(+peak.decode_tps, 3, '2.644')
