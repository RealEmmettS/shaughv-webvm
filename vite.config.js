import { defineConfig } from 'vite'
import { existsSync } from 'node:fs'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// The same worker and navigation headers run in development and on Pages.
// Only static, immutable guest assets are fetched from the published site.
function proxy(directory) {
  if (existsSync(directory + '/disks/images.json')) return {}
  return {
    '^/disks/(?:images\\.json|(?:alpine|debian)-[a-f0-9]{16}\\.(?:json|meta|boot\\.(?:json|[a-f0-9]{16}\\.bin))|blocks/[a-f0-9]{64}\\.bin)$':
      {
        target: 'https://shaughvm.com',
        changeOrigin: true,
        configure(server) {
          server.on('proxyReq', (req) => {
            for (const name of ['cookie', 'authorization', 'referer']) req.removeHeader(name)
          })
        },
      },
  }
}
export default defineConfig({
  plugins: [svelte()],
  server: {
    proxy: proxy('public'),
    // A custom deny list replaces Vite's defaults. Keep them and exclude the local task board.
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
        '**/.tasks/**',
      ],
    },
    watch: { ignored: ['**/.tasks/**'] },
  },
  preview: { proxy: proxy('dist') },
  build: {
    target: 'es2022',
    rollupOptions: { input: ['index.html', 'auth.html', 'alpine/index.html', 'runner.html'] },
  },
})
