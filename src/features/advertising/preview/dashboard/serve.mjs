// Anteprima locale ADV-07 (dashboard e Super Admin) su http://127.0.0.1:5180. Non tocca le porte 5175–5179.
// Usa solo il Supabase Docker moviq-dev (chiave anonima letta da
// `supabase status` tramite local/client.mjs) e ignora ogni file .env:
// nessuna credenziale di produzione può finire nel bundle.
//   node src/features/advertising/preview/dashboard/serve.mjs          (server di sviluppo)
//   node src/features/advertising/preview/dashboard/serve.mjs --build  (solo verifica build)
import { fileURLToPath } from 'node:url'
import { createServer, build } from 'vite'
import react from '@vitejs/plugin-react'
import { api, anon } from '../../../../../local/client.mjs'

for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key]

const root = fileURLToPath(new URL('.', import.meta.url))
const repo = fileURLToPath(new URL('../../../../../', import.meta.url))
const config = {
  configFile: false, envFile: false, root, publicDir: repo + 'public', plugins: [react()],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(api),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(anon),
  },
  logLevel: 'info',
}

if (process.argv.includes('--build')) {
  await build({ ...config, logLevel: 'warn', build: { outDir: repo + 'local-preview-build-adv07', emptyOutDir: true, write: false } })
  console.log('Build anteprima ADV-07 riuscita')
} else {
  const server = await createServer({ ...config, appType: 'spa', server: { host: '127.0.0.1', port: 5180, strictPort: true, fs: { allow: [repo] } } })
  await server.listen()
  console.log('Anteprima ADV-07: http://127.0.0.1:5180')
}
