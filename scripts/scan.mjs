import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
const recognize = readFileSync(new URL('scan.ps1', import.meta.url), 'utf8');

// Preview only. Pass pixels through stdin so no file or command line contains child data.
let active = false;
export async function scanQuestion(image) {
  if (active || typeof image !== 'string' || !/^\/9j\/[a-zA-Z0-9+/]+=*$/.test(image) || image.length > 2000000) throw Error('Try one smaller JPEG.');
  active = true;
  try {
    const text = await new Promise((resolve, reject) => {
      const job = execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', recognize], {
        windowsHide: true,
        timeout: 15000,
        maxBuffer: 32000
      }, (error, out) => error ? reject(Error('Scan unavailable')) : resolve(out.trim()));
      job.stdin.on('error', reject);
      job.stdin.end(image);
    });
    if (text.length < 3 || text.length > 1200) throw Error('Please crop to one printed question.');
    return text;
  } finally {
    active = false;
  }
}
