import { build } from 'esbuild';

const ESM_SHIM_TARGETS = new Map([
  ['@nestjs/common', '__nestjs_common'],
  ['@nestjs/core', '__nestjs_core'],
]);

const inlineThrottlerPlugin = {
  name: 'inline-nestjs-throttler-as-esm',
  setup(pluginBuild) {
    // Redirect @nestjs/common and @nestjs/core calls inside @nestjs/throttler
    // to top-level ESM imports so Node never executes require(esm).
    pluginBuild.onResolve(
      { filter: /^@nestjs\/(common|core)$/ },
      (args) => {
        if (args.importer.includes('@nestjs/throttler') || args.importer.includes('@nestjs\\throttler')) {
          return {
            path: args.path,
            namespace: 'esm-bridge',
          };
        }

        return {
          path: args.path,
          external: true,
        };
      },
    );

    pluginBuild.onLoad({ filter: /.*/, namespace: 'esm-bridge' }, (args) => {
      const ident = ESM_SHIM_TARGETS.get(args.path);
      return {
        contents: `module.exports = ${ident};`,
        loader: 'js',
      };
    });

    // Keep all external packages external except @nestjs/throttler and relative files
    pluginBuild.onResolve({ filter: /^[^./]/ }, (args) => {
      if (
        args.path === '@nestjs/throttler' ||
        args.path.startsWith('@nestjs/throttler/') ||
        args.path.startsWith('node:')
      ) {
        return null;
      }

      return {
        path: args.path,
        external: true,
      };
    });
  },
};

await build({
  entryPoints: ['dist/main.js'],
  outfile: 'dist/vercel.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  keepNames: true,
  plugins: [inlineThrottlerPlugin],
  banner: {
    js: [
      "import { createRequire as __createRequire } from 'node:module';",
      "import * as __nestjs_common from '@nestjs/common';",
      "import * as __nestjs_core from '@nestjs/core';",
      'const require = __createRequire(import.meta.url);',
    ].join('\n'),
  },
});

console.log('Built dist/vercel.mjs successfully.');
