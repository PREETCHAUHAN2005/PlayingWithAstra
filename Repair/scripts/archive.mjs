import { lstat, readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { zipSync } from 'fflate';

export const filename = 'Last-Ferry.zip';
export const limit = 10_000_000;

export function checkBudget(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > limit)
    throw Error('Release size ' + bytes + ' bytes is outside the 1–' + limit + ' byte budget.');
}

// Only read project material. A checkout may contain other archives, a local
// dependency tree, editor metadata or development credentials.
export async function releaseFiles() {
  const names = [
    'dist/index.html',
    'verification/compare.html',
    'README.md',
    'MISSING.md',
    'VERIFICATION.md',
    'CREDITS.md',
    'LICENSES/three.txt',
    'package.json',
    'package-lock.json',
    'tsconfig.json',
    '.gitignore',
    '.gitattributes',
    '.prettierrc',
  ];
  const collect = async (dir, allowed) => {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      if (item.name.startsWith('.') || item.name === 'node_modules') continue;
      const path = dir + '/' + item.name;
      if (item.isDirectory()) await collect(path, allowed);
      else if (item.isFile() && allowed.test(item.name)) names.push(path);
    }
  };
  await collect('src', /\.(ts|html|css)$/);
  await collect('scripts', /\.[cm]js$/);
  await collect('tests', /\.(ts|mjs)$/);
  await collect('verification', /\.(json|jpg)$/);
  const entries = {};
  for (const name of names.sort()) {
    if (!(await lstat(name)).isFile()) throw Error('Not a release file: ' + name);
    entries[name] = await readFile(name);
  }
  for (const name of [
    'src/main.ts',
    'scripts/build.mjs',
    'scripts/package.mjs',
    'scripts/verify.mjs',
    'tests/acceptance.test.ts',
    'verification/browser.json',
    'verification/simulation.json',
  ]) {
    if (!entries[name]?.length) throw Error('Missing required file: ' + name);
  }
  return entries;
}

export function makeArchive(entries) {
  // Fixed local DOS date and stable order make repeats byte-identical.
  const bytes = Buffer.from(zipSync(entries, { level: 9, mtime: new Date(2026, 0, 1) }));
  checkBudget(bytes.length);
  return bytes;
}

// fflate emits a single ZIP32 directory without comments. Read the sizes
// from the actual directory, since deflating inputs separately can differ.
export function inspectArchive(bytes) {
  checkBudget(bytes.length);
  const end = bytes.length - 22;
  if (end < 0 || bytes.readUInt32LE(end) !== 0x06054b50) throw Error('Invalid ZIP end record');
  const count = bytes.readUInt16LE(end + 10);
  let cursor = bytes.readUInt32LE(end + 16);
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (bytes.readUInt32LE(cursor) !== 0x02014b50) throw Error('Invalid ZIP directory');
    const compressedBytes = bytes.readUInt32LE(cursor + 20);
    const originalBytes = bytes.readUInt32LE(cursor + 24);
    const length = bytes.readUInt16LE(cursor + 28);
    const extra = bytes.readUInt16LE(cursor + 30);
    const comment = bytes.readUInt16LE(cursor + 32);
    const name = bytes.toString('utf8', cursor + 46, cursor + 46 + length);
    entries.push({ name, compressedBytes, originalBytes });
    cursor += 46 + length + extra + comment;
  }
  if (cursor !== end) throw Error('Invalid directory length');
  entries.sort((a, b) => b.compressedBytes - a.compressedBytes);
  return {
    filename,
    bytes: bytes.length,
    limit,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    count,
    largestEntries: entries.slice(0, 3),
    entries,
  };
}
