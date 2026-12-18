import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [mode, toolDir = process.cwd()] = process.argv.slice(2);
if (!['--write', '--check'].includes(mode))
  throw Error('Usage: node build-controls.mjs --write|--check [directory with esbuild installed]');
const assets = fileURLToPath(new URL('../assets/', import.meta.url));
const { build } = createRequire(join(resolve(toolDir), 'package.json'))('esbuild');
const common = {
  absWorkingDir: assets,
  bundle: true,
  write: false,
  platform: 'browser',
  target: 'chrome123',
  format: 'iife',
  charset: 'utf8',
  logLevel: 'silent',
};
const worker = await build({ ...common, entryPoints: ['optics.worker.ts'], minify: true });
const workerSource = worker.outputFiles[0].text;
const bundle = await build({
  ...common,
  entryPoints: ['controls/controls.ts'],
  globalName: 'LiquidGlassControls',
  banner: {
    js: '/* best-liquid-glass · editable sources: controls.ts, gesture.ts, motion.ts, floating.ts, material.ts and ../optics-*.ts */',
  },
  plugins: [
    {
      name: 'inline-local-optics-worker',
      setup(api) {
        api.onLoad({ filter: /[\\/]optics-cache\.ts$/ }, async (args) => {
          const source = await readFile(args.path, 'utf8');
          // The bundle is a classic IIFE. Chrome blocks a file:// page's opaque-origin
          // module Blob worker, while a classic Blob worker can run the bundled kernel.
          const original =
            "new Worker(new URL('./optics.worker.ts', import.meta.url), { type: 'module', name: 'glass-optics' })";
          assert.equal(
            source.split(original).length,
            2,
            'Inspect Worker URL before adapting a changed optics cache'
          );
          const loader = [
            'let opticsWorkerURL;',
            'function workerURL(){return opticsWorkerURL ??= URL.createObjectURL(new Blob([' +
              JSON.stringify(workerSource) +
              "],{type:'text/javascript'}));}",
            "addEventListener('pagehide',e=>{if(!e.persisted && opticsWorkerURL)URL.revokeObjectURL(opticsWorkerURL)});",
          ].join('\n');
          return {
            contents:
              loader + '\n' + source.replace(original, "new Worker(workerURL(), {name:'glass-optics'})"),
            loader: 'ts',
            resolveDir: dirname(args.path),
          };
        });
      },
    },
  ],
});
const output = join(assets, 'controls', 'controls.js'),
  code = bundle.outputFiles[0].text;
if (mode === '--write') await writeFile(output, code);
else
  assert.ok(
    (await readFile(output, 'utf8')).replaceAll('\r\n', '\n') === code,
    'controls.js differs from its editable sources'
  );
console.log(
  (mode === '--write' ? 'Built' : 'Verified') +
    ' portable controls and offline Worker (' +
    Buffer.byteLength(code) +
    ' bytes).'
);
