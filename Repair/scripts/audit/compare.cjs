const fs = require('node:fs'),
  { save } = require('./support.cjs'),
  crypto = require('node:crypto');
const r = require('./out/schedules.json'),
  read = (hz, cycling) => JSON.parse(fs.readFileSync('trace-' + hz + '-' + cycling + '.json'));
const ref = read(60, false);
const result = {
  baseline: 'Edge 60 Hz quiet by tick. Pair runs by identical frame number and schedule.',
  columns: r.columns,
  comparisons: [],
};
for (const run of r.runs) {
  const { hz, cycling } = run,
    rows = read(hz, cycling),
    quiet = read(hz, false);
  function compare(which) {
    let first = null,
      firstAboveTolerance = null,
      maximum = {};
    for (const [i, row] of rows.entries()) {
      const other = which === 'tick' ? ref[row[0]] : quiet[i];
      for (const [j, k] of r.columns.entries()) {
        const diff = typeof row[j] === 'number' ? Math.abs(row[j] - other[j]) : +(row[j] !== other[j]);
        if (diff && !first) first = { frame: i, tick: row[0], k, observed: row[j], expected: other[j] };
        if (diff > 1e-10 && !firstAboveTolerance)
          firstAboveTolerance = { frame: i, tick: row[0], k, observed: row[j], expected: other[j] };
        maximum[k] = Math.max(diff, maximum[k] || 0);
      }
    }
    return { first, firstAboveTolerance, maximum };
  }
  const paired = compare('frame'),
    across = compare('tick');
  const traceSha256 = crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  result.comparisons.push({ hz, cycling, traceSha256, paired, across });
  console.log(hz, cycling, paired.first, across.first, Math.max(...Object.values(run.maxima)));
}
save('browser-comparisons', result);
