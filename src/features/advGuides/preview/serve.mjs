// Anteprima locale ADV-08 (centro guide) su http://127.0.0.1:5182.
// Non tocca le porte 5175–5181. Ignora ogni file .env: nessuna credenziale di
// produzione può finire nel bundle.
//   node src/features/advGuides/preview/serve.mjs          (server di sviluppo)
//   node src/features/advGuides/preview/serve.mjs --build  (solo verifica build)
//
// Tutte le richieste del browser restano su 127.0.0.1:5182 (vedi gateway.mjs):
// Supabase locale in sola lettura tramite /__sb, servizi esterni sostituiti da
// risposte locali tramite /__demo. Le sostituzioni degli indirizzi avvengono
// solo qui, durante la trasformazione dei moduli dell'anteprima.
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { createServer, build } from 'vite'
import react from '@vitejs/plugin-react'
import { createGateway } from './gateway.mjs'

for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key]

const PORT = 5182
const root = fileURLToPath(new URL('.', import.meta.url))
const repo = fileURLToPath(new URL('../../../../', import.meta.url))
const ORIGIN = `http://127.0.0.1:${PORT}`

const EXTERNAL = [
  ['https://res.cloudinary.com/', '/__demo/cld/res/'],
  ['https://api.cloudinary.com/v1_1/', '/__demo/cld/api/'],
  ['https://api.geoapify.com/v1/geocode', '/__demo/geo'],
  ['https://nominatim.openstreetmap.org', '/__demo/osm'],
  ['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', '/__demo/tiles/{z}/{x}/{y}.svg'],
]

const localOnly = () => ({
  name: 'adv08-local-only',
  enforce: 'pre',
  transform(code, id) {
    if (!id.startsWith(repo + 'src/') || !/\.(m?js|jsx)$/.test(id)) return null
    let out = code
    for (const [from, to] of EXTERNAL) out = out.split(from).join(to)
    // Voce "Pubblicità" del menu: oggi visibile solo con il Supabase locale
    // diretto (scelta di Codex). Nell'anteprima si passa dal proxy, quindi la
    // condizione viene resa vera qui, senza modificare HostSidebar.jsx.
    if (id.endsWith('src/components/HostSidebar.jsx')) out = out.split("import.meta.env.VITE_SUPABASE_URL==='http://127.0.0.1:56321'").join('true')
    return out === code ? null : { code: out, map: null }
  },
})

const config = (anon) => ({
  configFile: false, envFile: false, root, publicDir: repo + 'public', plugins: [localOnly(), react()],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(`${ORIGIN}/__sb`),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(anon),
    'import.meta.env.VITE_CLOUDINARY_CLOUD_NAME': JSON.stringify('anteprima'),
    'import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET': JSON.stringify('anteprima'),
    'import.meta.env.VITE_GEOAPIFY_API_KEY': JSON.stringify('anteprima'),
  },
  logLevel: 'info',
})

if (process.argv.includes('--build')) {
  await build({ ...config('anteprima'), logLevel: 'warn', build: { outDir: repo + 'local-preview-build-adv08', emptyOutDir: true, write: false } })
  console.log('Build anteprima ADV-08 riuscita')
} else {
  const status = JSON.parse(execFileSync('supabase', ['status', '-o', 'json'], { cwd: repo + 'local', encoding: 'utf8' }))
  if (status.API_URL !== 'http://127.0.0.1:56321') throw new Error('Supabase locale moviq-dev non trovato')
  const { service } = await import('../../../../local/client.mjs')
  const { data, error } = await service.auth.admin.listUsers({ perPage: 200 })
  if (error) throw error
  const host = data.users.find(u => u.email === 'host@moviq.test')
  if (!host) throw new Error('Utente dimostrativo host@moviq.test assente nel Supabase locale')
  const pick = (u) => ({ id: u.id, aud: u.aud, role: u.role, email: u.email, app_metadata: u.app_metadata, user_metadata: {}, identities: [], created_at: u.created_at, updated_at: u.updated_at, email_confirmed_at: u.email_confirmed_at, is_anonymous: false })
  const gateway = createGateway({ anon: status.ANON_KEY, jwtSecret: status.JWT_SECRET, users: { host: pick(host) } })
  const server = await createServer({
    ...config(status.ANON_KEY),
    appType: 'spa',
    plugins: [...config(status.ANON_KEY).plugins, { name: 'adv08-gateway', configureServer(s) { s.middlewares.use((req, res, next) => gateway.handle(req, res, next)) } }],
    server: { host: '127.0.0.1', port: PORT, strictPort: true, fs: { allow: [repo, realpathSync(repo + 'node_modules')] } },
  })
  await server.listen()
  console.log(`Anteprima ADV-08: ${ORIGIN}/noleggia/guide`)
}
