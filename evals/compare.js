// Sums the run metrics in two result folders and prints them side by side.
// Usage: node evals/compare.js <old-dir> <new-dir>
const fs = require('fs');
const path = require('path');

const KEYS = ['verify_retries', 'review_failures', 'gate_rejections'];

// A run with any count missing or `unknown` is reported, never counted as zero.
function totals(dir) {
  const out = { runs: 0, unknown: 0 };
  for (const k of KEYS) out[k] = 0;
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const text = fs.readFileSync(path.join(dir, name), 'utf8');
    const values = KEYS.map((k) => text.match(new RegExp(`^- ${k}: (\\d+)\\s*$`, 'm')));
    if (values.some((v) => !v)) { out.unknown += 1; continue; }
    out.runs += 1;
    KEYS.forEach((k, i) => { out[k] += Number(values[i][1]); });
  }
  return out;
}

if (require.main === module) {
  const [a, b] = process.argv.slice(2);
  if (!a || !b) {
    console.error('Usage: node evals/compare.js <old-dir> <new-dir>');
    process.exit(1);
  }
  const left = totals(a);
  const right = totals(b);
  for (const k of ['runs', 'unknown', ...KEYS]) console.log(`${k.padEnd(16)} ${left[k]}\t${right[k]}`);
}

module.exports = { totals };
