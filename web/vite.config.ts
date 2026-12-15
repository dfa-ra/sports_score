import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { MATCH_ROW_SCOREBOARD_MAX_PX } from './src/lib/matchRowBreakpoint.ts'

/** The container query cannot read a custom property, so the one threshold is substituted here. */
function matchRowScoreboardQuery(): Plugin {
  const token = 'var(--match-row-scoreboard-max)'
  const value = `${MATCH_ROW_SCOREBOARD_MAX_PX}px`
  return {
    name: 'match-row-scoreboard-query',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('MatchBoardRow.vue') || !code.includes(token)) return null
      return code.replaceAll(token, value)
    },
  }
}

const root = dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }
process.env.VITE_APP_VERSION ??= pkg.version
process.env.VITE_APP_REVISION ??= 'local'
process.env.VITE_APP_CHANNEL ??= 'local'
const rev = process.env.VITE_APP_REVISION
if (rev && /^[0-9a-f]{8,}$/i.test(rev)) {
  process.env.VITE_APP_REVISION = rev.slice(0, 7)
}

export default defineConfig({
  plugins: [matchRowScoreboardQuery(), vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
      '/media': 'http://localhost:8080',
      '/ws': {
        target: 'http://localhost:8080',
        ws: true,
      },
      '/websocket': {
        target: 'http://localhost:8080',
        ws: true,
      },
    },
  },
  define: {
    global: 'globalThis',
  },
})
