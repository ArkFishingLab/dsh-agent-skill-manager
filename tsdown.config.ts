import type { Config } from 'tsdown'

export default {
  entry: ['src/index.ts', 'src/client/index.ts'],
  format: 'esm',
  target: 'esnext',
  outDir: 'lib',
  clean: true,
  declaration: true,
  external: [
    // Keep Cordis and DSH client packages external (they are peerDependencies)
    /@deepseek-ai\/(cordis|dsh-.+)/,
    'react',
    'react-dom',
  ],
  dts: {
    respectExternal: true,
  },
} satisfies Config