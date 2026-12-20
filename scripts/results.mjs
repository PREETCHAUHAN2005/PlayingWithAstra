import { mkdir, writeFile } from 'node:fs/promises';
import { comparison, clearance, schedules, cameraSweep } from '../tests/replay.ts';

const report = {
  comparison: comparison(),
  schedules: schedules(),
  clearance: clearance(),
  cameraSweep: cameraSweep(),
};
const folder = process.argv.includes('--record') ? 'verification' : '.tmp';
await mkdir(folder, { recursive: true });
await writeFile(folder + '/simulation.json', JSON.stringify(report, null, 2) + '\n');
console.log(report);
