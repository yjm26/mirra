// Switzer is free from Fontshare but may not be redistributed, so it is not in the repo.
// Run once before starting or building the app: `pnpm fonts`.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WANT = ['Switzer-Light.ttf', 'Switzer-Regular.ttf', 'Switzer-Medium.ttf', 'Switzer-Semibold.ttf'];
const out = join(import.meta.dirname, '..', 'assets', 'fonts');
if (WANT.every((f) => existsSync(join(out, f)))) {
  console.log('Switzer already in assets/fonts');
  process.exit(0);
}

const dir = mkdtempSync(join(tmpdir(), 'switzer-'));
const zip = join(dir, 'switzer.zip');
const res = await fetch('https://api.fontshare.com/v2/fonts/download/switzer');
if (!res.ok) throw new Error(`Fontshare download failed: ${res.status}`);
writeFileSync(zip, Buffer.from(await res.arrayBuffer()));

// unzip on macOS/Linux, the built-in bsdtar on Windows.
try {
  execFileSync('unzip', ['-q', '-o', zip, '-d', dir]);
} catch {
  execFileSync('tar', ['-xf', zip, '-C', dir]);
}

mkdirSync(out, { recursive: true });
for (const f of WANT) copyFileSync(join(dir, 'Switzer_Complete', 'Fonts', 'WEB', 'fonts', f), join(out, f));
console.log(`Switzer saved to ${out}`);
