import fs from 'node:fs';
import path from 'node:path';
import { ZipArchive } from 'archiver';

const rootDir = process.cwd();
const outZip = path.join(rootDir, 'bird-rider-pay-0.2-deploy.zip');

const output = fs.createWriteStream(outZip);
const archive = new ZipArchive({ zlib: { level: 9 } });

output.on('close', () => {
  const kb = (archive.pointer() / 1024).toFixed(1);
  console.log(`Created ${outZip} (${kb} KB)`);
});

archive.on('error', (err) => {
  console.error('Failed to package deploy zip:', err);
  process.exit(1);
});

archive.pipe(output);

const files = [
  '.env.example',
  '.gitignore',
  'README-TH.md',
  'index.html',
  'metadata.json',
  'package.json',
  'server.ts',
  'tsconfig.json',
  'vite.config.ts',
];

for (const f of files) {
  const full = path.join(rootDir, f);
  if (fs.existsSync(full)) {
    archive.file(full, { name: f });
  }
}

for (const dir of ['public', 'scripts', 'src']) {
  const fullDir = path.join(rootDir, dir);
  if (fs.existsSync(fullDir)) {
    archive.directory(fullDir, dir);
  }
}

await archive.finalize();
