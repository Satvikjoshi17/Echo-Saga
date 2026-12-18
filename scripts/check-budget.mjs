import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const MAX_JS_GZIP_BYTES = 750 * 1024; // 750 KB
const MAX_DIST_GZIP_BYTES = 1.5 * 1024 * 1024; // 1.5 MB gzipped transfer

if (!fs.existsSync(DIST_DIR)) {
  console.error('FAIL: dist/ directory not found. Run npm run build first.');
  process.exit(1);
}

function walkFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

const files = walkFiles(DIST_DIR);
let totalRawBytes = 0;
let totalGzipBytes = 0;
let jsGzipBytes = 0;

for (const file of files) {
  const buf = fs.readFileSync(file);
  const gz = zlib.gzipSync(buf, { level: 9 });
  totalRawBytes += buf.length;
  totalGzipBytes += gz.length;
  if (file.endsWith('.js')) {
    jsGzipBytes += gz.length;
  }
}

const kb = (n) => `${(n / 1024).toFixed(2)} KB`;
console.log(
  `Bundle budget: js_gzip=${kb(jsGzipBytes)} (limit ${kb(MAX_JS_GZIP_BYTES)}), dist_gzip=${kb(totalGzipBytes)} (limit ${kb(MAX_DIST_GZIP_BYTES)}), dist_raw=${kb(totalRawBytes)}`
);

if (jsGzipBytes > MAX_JS_GZIP_BYTES) {
  console.error(`FAIL: Gzipped JS (${kb(jsGzipBytes)}) exceeds ${kb(MAX_JS_GZIP_BYTES)}.`);
  process.exit(1);
}
if (totalGzipBytes > MAX_DIST_GZIP_BYTES) {
  console.error(`FAIL: Gzipped dist (${kb(totalGzipBytes)}) exceeds ${kb(MAX_DIST_GZIP_BYTES)}.`);
  process.exit(1);
}

console.log('Bundle budget check passed.');
