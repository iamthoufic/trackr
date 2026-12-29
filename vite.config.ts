import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Writes sw.js, which keeps a copy of the app's own files so it opens without a connection. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const extra = readdirSync('public').filter((f) => /\.(js|svg|png|webmanifest)$/.test(f))
      const files = ['/', ...[...Object.keys(bundle).filter((f) => !f.endsWith('.html') && !f.endsWith('.map')), ...extra].map((f) => '/' + f)]
      const source = readFileSync('src/sw.js', 'utf8')
      const hash = createHash('sha256').update(source).update(readFileSync('index.html'))
      for (const f of extra) hash.update(readFileSync('public/' + f))
      const version = hash.update(files.join()).digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', version) })
    },
  }
}

export default defineConfig({ plugins: [react(), offline()] })
