import {api,anon} from './client.mjs'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
process.umask(0o077)
const origin = 'http://127.0.0.1:5175'
const state = 'local/.state'
mkdirSync(state, {recursive:true})
// Ignore all project env files, including production credentials.
for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key]
await build({configFile:false, envFile:false, plugins:[react()], logLevel:'error',
  define:{'import.meta.env.VITE_SUPABASE_URL':JSON.stringify(api),
    'import.meta.env.VITE_SUPABASE_ANON_KEY':JSON.stringify(anon)},
  build:{outDir:'local/build',emptyOutDir:true}})
const boot=randomBytes(16).toString('hex')
const server=createServer(async(req,res)=>{
  const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
  try {
    if(req.headers.host!==new URL(origin).host || (req.headers.origin && req.headers.origin!==origin)) return reply(403,{})
    const {pathname:path}=new URL(req.url,origin)
    if(/^\/(auth|functions|storage|api|realtime)\//.test(path)||req.method!=='GET')return reply(404,{})
    const asset=/^\/assets\/[\w.-]+\.(js|css|svg|png|woff2)$/.test(path)
    const mime={js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2'}
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' http://127.0.0.1:56321; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'")
    res.setHeader('Content-Type',asset?mime[path.split('.').pop()]:'text/html; charset=utf-8')
    if(path==='/assets/local-session.js'){
      res.setHeader('Content-Type','text/javascript')
      res.setHeader('Cache-Control','no-store')
      return res.end(`if(localStorage.getItem('demo-boot')!=='${boot}' || location.pathname==='/cambia-account'){
        for(const k of Object.keys(localStorage))if(k.startsWith('sb-'))localStorage.removeItem(k)
        localStorage.setItem('demo-boot','${boot}')
        if(location.pathname==='/cambia-account')location.replace('/'+location.search)
      }`)
    }
    if(asset)return res.end(readFileSync('local/build'+path))
    const html=readFileSync('local/build/index.html','utf8').replace(/<link[^>]+https:[^>]*>/g,'').replace(/<script[^>]+src="https:[^>]*><\/script>/g,'')
    res.end(html.replace('<head>','<head><script src="/assets/local-session.js"></script>').replace('<body>','<body><div style="background:#ffe287;text-align:center;font:13px/26px Arial">MoviQ · Ambiente locale · Dati di prova · <a href="/cambia-account?accedi=noleggiatore">Noleggiatore</a> · <a href="/cambia-account?accedi=cliente">Cliente o admin</a> · <a href="/admin">Admin</a></div>'))
  } catch(e){console.error(e.name,e.code);reply(400,{message:'Richiesta locale non valida'})}
})
server.listen(5175,'127.0.0.1',()=>console.log(origin))
