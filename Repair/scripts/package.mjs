import { readFile, writeFile, rename } from 'node:fs/promises';
import { filename, inspectArchive, makeArchive, releaseFiles } from './archive.mjs';

const files = await releaseFiles();
const bundle = JSON.parse(await readFile('.tmp/build.json', 'utf8'));
if (files['dist/index.html'].length !== bundle.fileBytes)
  throw Error('Stale bundle report. Run npm run build.');
const bytes = makeArchive(files);
await writeFile('.tmp/' + filename, bytes);
await rename('.tmp/' + filename, filename);
const info = inspectArchive(await readFile(filename));
await writeFile('.tmp/budget.json', JSON.stringify({ ...info, bundle }, null, 2) + '\n');
console.log(info.filename, info.bytes, 'of', info.limit, 'bytes on disk •', info.count, 'entries');
console.log('SHA-256', info.sha256);
console.table(info.largestEntries);
console.log('Largest contributors to the inline JS (minified bytes before ZIP compression)');
console.table(bundle.contributors.slice(0, 5));
