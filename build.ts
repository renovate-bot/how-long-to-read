import * as esbuild from 'esbuild';

const options: esbuild.BuildOptions = {
  bundle: true,
  sourcemap: true,
  outdir: 'dist/',
};

await Promise.all([
  // Content scripts are not loaded as modules, so this one cannot contain its export.
  esbuild.build({
    ...options,
    entryPoints: ['src/content.ts'],
    format: 'iife',
  }),
  esbuild.build({
    ...options,
    entryPoints: ['src/background.ts', 'src/options.ts', 'src/welcome.ts'],
    format: 'esm',
    outExtension: { '.js': '.mjs' },
  }),
]);
