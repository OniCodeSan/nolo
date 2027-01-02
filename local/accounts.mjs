import {service} from './client.mjs'
import {randomBytes} from 'node:crypto'
import {existsSync,writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
process.umask(0o077)
mkdirSync('.state',{recursive:true})
const file='.state/supabase-accounts.json'
const unwrap=({data,error})=>{assert.ifError(error);return data}
if(!existsSync(file)){
  const accounts=['admin','host','cliente'].map(name=>({
    email:name+'@moviq.test',password:randomBytes(15).toString('base64url'),
    role:name==='cliente'?'customer':name,admin:name==='admin'
  }))
  writeFileSync(file,JSON.stringify(accounts,null,2),{flag:'wx'})
}
const accounts=JSON.parse(readFileSync(file))
const {users}=unwrap(await service.auth.admin.listUsers())
for(const a of accounts){
  const existing=users.find(u=>u.email===a.email)
  if(existing && existing.id===a.id) continue
  const {email,password}=a
  const user=existing || unwrap(await service.auth.admin.createUser({
    email,password,email_confirm:true,app_metadata:{role:a.role},
    user_metadata:{full_name:a.role+' Demo'}
  })).user
  assert.equal(user.app_metadata.role,a.role)
  unwrap(await service.from('profiles').update({is_admin:a.admin}).eq('id',user.id).select().single())
  if(a.role==='host') unwrap(await service.from('hosts').update({
    owner_user_id:user.id,kyc_status:'approved'
  }).eq('id','autoluca').select().single())
  a.id=user.id
  writeFileSync(file,JSON.stringify(accounts,null,2))
}

// Private handoff. Never served by the frontend or tracked in Git.
const base='http://127.0.0.1:5175'
const access=accounts.map(a=>{
  const host=a.role==='host'
  const role=a.admin?'Amministratore':host?'Noleggiatore':'Cliente'
  const login=base+'/cambia-account?accedi='+(host?'noleggiatore':'cliente')
  const dashboard=base+(a.admin?'/admin':host?'/noleggia':'/profilo')
  return '## '+role+'\n\n[Accedi]('+login+') · [Apri il pannello dopo il login]('+dashboard+')\n\n'+
    a.email+'  \nPassword `'+a.password+'`'
})
writeFileSync('.state/MoviQ.md',[
  '# MoviQ · Solo prove locali',
  '[Frontend]('+base+') · [Studio](http://127.0.0.1:56323) · [Mailpit](http://127.0.0.1:56324)',
  'API http://127.0.0.1:56321 · PostgreSQL 127.0.0.1 porta 56322',
  ...access,
  'Il link Accedi azzera la sessione del browser. Le integrazioni esterne e le Edge Functions sono disattivate. Non condividere questo file.'
].join('\n\n')+'\n',{mode:0o600})
