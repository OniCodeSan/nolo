import { PGlite } from '@electric-sql/pglite'
import { createServer } from 'node:http'
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
process.umask(0o077)
const origin = 'http://127.0.0.1:5174'
const state = 'local/.state'
mkdirSync(state, {recursive:true})
// Ignore all project env files, including production credentials.
for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key]
await build({configFile:false, envFile:false, plugins:[react()], logLevel:'error',
  define:{'import.meta.env.VITE_SUPABASE_URL':JSON.stringify(origin),
    'import.meta.env.VITE_SUPABASE_ANON_KEY':JSON.stringify('local-test-only')},
  build:{outDir:'local/build',emptyOutDir:true}})
const db = new PGlite(state+'/pg')
const sql = async (q,args=[]) => (await db.query(q,args)).rows
const credentials = state+'/accounts.json'
if (!existsSync(credentials)) {
  const accounts = ['admin','host','cliente'].map(name=>({
    id:randomUUID(),email:name+'@moviq.test',password:randomBytes(12).toString('base64url'),
    role:name==='host'?'host':'customer',admin:name==='admin'
  }))
  writeFileSync(credentials,JSON.stringify(accounts,null,2),{flag:'wx',mode:0o600})
}
const accounts = JSON.parse(readFileSync(credentials))
if (!(await sql("select to_regclass('public.profiles') as found"))[0].found) {
  await db.transaction(async tx=>{
    for (const file of ['schema','seed']) await tx.exec(readFileSync('supabase/'+file+'.sql','utf8'))
    await tx.exec(`create table profiles(id uuid primary key,email text unique,is_admin boolean,full_name text);
      alter table hosts add owner_user_id uuid, add kyc_status text default 'approved';
      alter table cars add status text default 'active';`)
    for(const a of accounts) await tx.query('insert into profiles values($1,$2,$3,$4)',[a.id,a.email,a.admin,a.email.split('@')[0]+' Demo'])
    await tx.query("update hosts set owner_user_id=$1 where id='autoluca'",[accounts.find(a=>a.role==='host').id])
  })
}
await sql("update cars set status='active' where status='published'")
const sessions = new Map()
const user = a=>({id:a.id,email:a.email,app_metadata:{role:a.role,provider:'email'},user_metadata:{},aud:'authenticated',role:'authenticated'})
const token = ()=>randomBytes(32).toString('hex')
const views = new Map(Object.entries({
  cars_public:'select * from cars',hosts_public:'select id,name,city,rating,reviews_count,since,response_time,verified from hosts',
  categories:'select * from categories',locations:'select * from locations',reviews:'select * from reviews',
  nearest_hosts:'select * from nearest_hosts',profiles:'select * from profiles where id=$1',
  hosts:'select * from hosts where owner_user_id=$1',
  cars:'select * from cars where host_id in (select id from hosts where owner_user_id=$1)'
}))
const boot=token()
const server=createServer(async(req,res)=>{
  const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
  try {
    if(req.headers.host!==new URL(origin).host || (req.headers.origin && req.headers.origin!==origin)) return reply(403,{})
    const {pathname:path,searchParams:params}=new URL(req.url,origin)
    const key=req.headers.authorization?.slice(7)
    const session=sessions.get(key)
    const a=session?.expiry>Date.now()?session.account:null
    let body=''
    for await(const chunk of req){body+=chunk;if(body.length>16384)return reply(413,{})}
    if(path==='/auth/v1/token' && req.method==='POST'){
      const input=JSON.parse(body)
      const account=accounts.find(x=>x.email===input.email?.trim().toLowerCase())
      if(!account || !timingSafeEqual(scryptSync(input.password||'',account.id,32),scryptSync(account.password,account.id,32)))
        return reply(400,{error:'invalid_grant',error_description:'Credenziali di prova errate o sessione scaduta'})
      const access_token=token()
      sessions.set(access_token,{account,expiry:Date.now()+86400000})
      return reply(200,{access_token,refresh_token:token(),token_type:'bearer',expires_in:86400,user:user(account)})
    }
    if(path==='/auth/v1/logout'){sessions.delete(key);return reply(204)}
    if(path==='/auth/v1/user' && a && req.method==='GET')return reply(200,user(a))
    if(path.startsWith('/rest/v1/')){
      const table=path.slice(9)
      if(table.startsWith('rpc/admin_')&&!a?.admin)return reply(403,{message:'Accesso riservato'})
      if(table==='rpc/admin_kpi'||table==='rpc/admin_kpi_extended')
        return reply(200,(await sql('select (select count(*)::int from cars) as cars,(select count(*)::int from hosts) as hosts,(select count(*)::int from profiles) as users'))[0])
      if(table==='rpc/admin_list_users')return reply(200,await sql('select * from profiles'))
      if(['rpc/admin_email_log','rpc/admin_magazine_webhook_log'].includes(table))return reply(200,[])
      if(table==='profiles'&&req.method==='PATCH'&&a&&params.get('id')==='eq.'+a.id){
        const patch=JSON.parse(body)
        if(Object.keys(patch).length===1 && typeof patch.full_name==='string')
          return reply(200,await sql('update profiles set full_name=$1 where id=$2 returning *',[patch.full_name,a.id]))
      }
      if(!['GET','HEAD'].includes(req.method))return reply(501,{message:'Operazione non disponibile in locale'})
      if(a && ['bookings','notifications','saved_cars'].includes(table))return reply(200,[])
      const query=views.get(table)
      if(!query)return reply(404,{message:'Risorsa non simulata'})
      if(query.includes('$1')&&!a)return reply(401,{})
      let rows=await sql(query,query.includes('$1')?[a.id]:[])
      for(const [field,value] of params){
        if(value.startsWith('eq.'))rows=rows.filter(r=>String(r[field])===value.slice(3))
        if(value.startsWith('in.('))rows=rows.filter(r=>value.slice(4,-1).split(',').includes(r[field]))
      }
      res.setHeader('Content-Range','*/'+rows.length)
      return reply(200,req.headers.accept?.includes('vnd.pgrst.object')?rows[0]??null:rows)
    }
    if(/^\/(auth|functions|storage|api|realtime)\//.test(path)||req.method!=='GET')return reply(404,{})
    const asset=/^\/assets\/[\w.-]+\.(js|css|svg|png|woff2)$/.test(path)
    const mime={js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2'}
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'")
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
server.listen(5174,'127.0.0.1',()=>console.log(origin))
