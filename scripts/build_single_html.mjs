import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TMP_DIR = path.join(ROOT, '.build_tmp');
fs.mkdirSync(TMP_DIR, {recursive: true});

console.log('[1/3] Compiling Tailwind CSS...');
const tailwindBin = path.join(ROOT, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
const cssOut = path.join(TMP_DIR, 'tailwind.css');
execFileSync(
  process.execPath,
  [tailwindBin, '-i', path.join(ROOT, 'styles.css'), '-o', cssOut, '--minify'],
  {cwd: ROOT, stdio: 'inherit'},
);
const css = fs.readFileSync(cssOut, 'utf8');
console.log(`      Tailwind CSS: ${(css.length / 1024).toFixed(1)} KB`);

console.log('[2/3] Bundling TypeScript/React + Multiplayer + Assets with esbuild...');
const result = await esbuild.build({
  entryPoints: [path.join(ROOT, 'index.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  write: false,
  define: {
    'process.env.NODE_ENV': '"production"',
    global: 'globalThis',
  },
  loader: {
    '.json': 'json',
  },
  logLevel: 'info',
});

if (!result.outputFiles || result.outputFiles.length === 0) {
  throw new Error('esbuild produced no output');
}
const rawJs = result.outputFiles[0].text;
const safeJs = rawJs.replace(/<\/script>/gi, '<\\/script>');
console.log(`      JS Bundle: ${(safeJs.length / 1024 / 1024).toFixed(2)} MB`);

console.log('[3/3] Writing standalone single-file index.html...');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<title>Sovereign Vale — Medieval RTS</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='12' fill='%230E131B'/><path d='M12 46L18 22L32 32L46 22L52 46Z' fill='%23EAB308' stroke='%23FEF08A' stroke-width='3' stroke-linejoin='round'/><circle cx='18' cy='18' r='4' fill='%23FDE047'/><circle cx='32' cy='14' r='4.5' fill='%23FDE047'/><circle cx='46' cy='18' r='4' fill='%23FDE047'/></svg>" />
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script>${safeJs}</script>
</body>
</html>
`;

const outHtmlPath = path.join(ROOT, 'index.html');
fs.writeFileSync(outHtmlPath, html, 'utf8');
const totalMb = fs.statSync(outHtmlPath).size / (1024 * 1024);
console.log(`SUCCESS: Wrote ${outHtmlPath} (${totalMb.toFixed(2)} MB)`);
