/**
 * Build config for dsh-agent-skill-manager.
 *
 * Two artifacts, matching the DSH client bundle protocol:
 *   - lib/index.js        — Node host half (ESM, externals stay imports).
 *   - lib/client.js       — browser client half wrapped in the
 *                           `window.__ModuleLoader__.load({ id, factory })`
 *                           handoff so the DSH client module table can inject
 *                           `@deepseek-ai/*` and `react` at runtime.
 *
 * The browser bundle is CJS (module/exports shimmed by intro/banner/footer),
 * matching packages/client/tsdown.client.ts. `@deepseek-ai/*` and `react` stay
 * external — they are peerDependencies provided by the DSH runtime.
 */
import type { Config } from 'tsdown'

const ID = 'dsh-agent-skill-manager'

/** Specifiers the DSH client module table answers — stay external. */
const EXTERNAL = [
  /^@deepseek-ai\//,
  /^react(-dom)?$/,
]

/** Node host-half config: plain ESM, deps stay imports. */
const hostConfig: Config = {
  name: `${ID}/host`,
  entry: ['src/index.ts'],
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  target: 'es2024',
  entryNames: '[name]',
  fixedExtension: false,
  dts: false,
  clean: true,
  deps: {
    neverBundle: (spec: string) => EXTERNAL.some((re) => re.test(spec)),
    alwaysBundle: (spec: string) => !EXTERNAL.some((re) => re.test(spec)),
  },
}

/** Browser client-half config: factory-closure bundle. */
const clientConfig: Config = {
  name: `${ID}/client`,
  entry: { client: 'src/client/index.ts' },
  outDir: 'lib',
  format: ['cjs'],
  platform: 'browser',
  target: 'es2024',
  entryNames: '[name]',
  fixedExtension: false,
  dts: false,
  clean: false, // host half already cleaned; do not wipe it
  sourcemap: true,
  deps: {
    neverBundle: (spec: string) => EXTERNAL.some((re) => re.test(spec)),
    alwaysBundle: (spec: string) => !EXTERNAL.some((re) => re.test(spec)),
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env.MODE': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env': JSON.stringify({ MODE: process.env.NODE_ENV ?? 'production' }),
  },
  outputOptions: {
    entryFileNames: 'client.js',
    banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(ID)}, factory: (require) => {`,
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
  },
}

export default [hostConfig, clientConfig] satisfies Config[]