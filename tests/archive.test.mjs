import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { checkBudget, inspectArchive, makeArchive } from '../scripts/archive.mjs';

test('Release limit uses decimal bytes and rejects even a one-byte overrun', () => {
  checkBudget(10_000_000);
  assert.throws(() => checkBudget(10_000_001), /budget/);
});

test('The ZIP directory reports actual compressed entry sizes and stable bytes', () => {
  const files = {
    'a.txt': Buffer.from('abc'.repeat(5000)),
    'dist/index.html': Buffer.from('<h1>hello</h1>'),
  };
  const bytes = makeArchive(files);
  assert.deepEqual(bytes, makeArchive(files));
  const info = inspectArchive(bytes);
  assert.equal(info.count, 2);
  assert.equal(info.bytes, bytes.length);
  assert.equal(info.largestEntries[0].name, 'a.txt');
  assert.ok(info.largestEntries[0].compressedBytes < files['a.txt'].length);
  for (const [name, data] of Object.entries(unzipSync(bytes)))
    assert.deepEqual(Buffer.from(data), files[name]);
});
