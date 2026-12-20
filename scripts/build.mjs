import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { deflateRawSync } from 'node:zlib';

const bundle = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
  metafile: true,
});
const js = bundle.outputFiles[0].text;
const css = await readFile('src/style.css', 'utf8');
const license = await readFile('node_modules/three/LICENSE', 'utf8');
const template = await readFile('src/index.html', 'utf8');
// Function replacements keep dollar signs in shader and JS source literal.
const html = template
  .replace('<!--styles-->', () => '<style>' + css + '</style>')
  .replace(
    '<!--app-->',
    () =>
      '<!-- three.js\n' +
      license +
      '-->\n<script>' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  );
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html);
const output = Object.values(bundle.metafile.outputs)[0];
const contributors = Object.entries(output.inputs)
  .map(([name, info]) => ({ name, bytes: info.bytesInOutput }))
  .sort((a, b) => b.bytes - a.bytes);
const report = {
  fileBytes: Buffer.byteLength(html),
  rawDeflateBytes: deflateRawSync(html, { level: 9 }).length,
  scriptBytes: Buffer.byteLength(js),
  cssBytes: Buffer.byteLength(css),
  contributors,
};
await mkdir('.tmp', { recursive: true });
await writeFile('.tmp/build.json', JSON.stringify(report, null, 2));
console.log('Offline dist/index.html •', report.fileBytes, 'bytes');
console.table(contributors.slice(0, 5));
