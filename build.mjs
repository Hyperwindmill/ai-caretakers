// Builds the pages caretaker loads, plugin/caretaker/*.js. caretaker does not
// build plugins: commit what this writes.
import { build } from 'esbuild'
import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const at = path => fileURLToPath(new URL(path, import.meta.url))
const companions = at('plugin/companions')
// A page cannot list the plugin's folders, so their names go in here.
const shipped = readdirSync(companions).filter(id => existsSync(`${companions}/${id}/companion.json`)).sort()

await build({
  entryPoints: ['avatar', 'card', 'editor'].map(page => at(`plugin/caretaker/src/${page}.tsx`)),
  outdir: at('plugin/caretaker'),
  bundle: true,
  format: 'esm',
  tsconfig: at('plugin/caretaker/src/tsconfig.json'),
  charset: 'utf8',
  external: ['react', 'react/jsx-runtime', 'react-dom', '@caretaker/ui'],
  define: { SHIPPED: JSON.stringify(shipped) },
})
