/**
 * Build host (tsc) + browser ModuleLoader bundle (esbuild).
 */
import * as esbuild from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkgId = 'dsh-pin-recall'

const tsc = spawnSync('npx', ['tsc', '-p', 'tsconfig.json'], {
  cwd: root,
  stdio: 'inherit',
  shell: true,
})
if (tsc.status !== 0) process.exit(tsc.status ?? 1)

await mkdir(join(root, 'lib'), { recursive: true })

const result = await esbuild.build({
  absWorkingDir: root,
  entryPoints: [join(root, 'src/client/index.ts')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: ['es2022'],
  jsx: 'automatic',
  external: [
    'react',
    'react/jsx-runtime',
    'react/jsx-dev-runtime',
    '@deepseek-ai/dsh-client-ui-primitives',
    '@deepseek-ai/dsh-client-ui-slots',
    '@deepseek-ai/dsh-client-runtime',
    '@deepseek-ai/dsh-client-connection',
    '@deepseek-ai/dsh-api-remotes',
  ],
})

const raw = result.outputFiles?.[0]?.text
if (raw === undefined) {
  console.error('esbuild produced no output')
  process.exit(1)
}

const wrapped = `window.__ModuleLoader__.load({
  id: ${JSON.stringify(pkgId)},
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
${raw}
    return module.exports;
  }
});
`

await writeFile(join(root, 'lib/client.js'), wrapped, 'utf8')

// Host tsc already wrote lib/index.js; ensure package.json export path exists.
const host = await readFile(join(root, 'lib/index.js'), 'utf8').catch(() => '')
if (host.length === 0) {
  console.error('host lib/index.js missing after tsc')
  process.exit(1)
}

console.log('built lib/index.js + lib/client.js')
