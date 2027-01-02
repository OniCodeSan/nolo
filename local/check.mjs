import {createClient} from '@supabase/supabase-js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const accounts=JSON.parse(readFileSync(new URL('./.state/accounts.json',import.meta.url)))
const base='http://127.0.0.1:5174'
const db=createClient(base,'local-test-only',{auth:{persistSession:false,autoRefreshToken:false}})
assert.ok((await db.auth.signInWithPassword({email:accounts[0].email,password:'wrong'})).error)
assert.ok((await db.from('profiles').select('*')).error)
for(const a of accounts){
 const {data,error}=await db.auth.signInWithPassword({email:a.email,password:a.password})
 assert.ifError(error)
 assert.equal(data.user.app_metadata.role,a.role)
 assert.equal((await db.auth.getUser()).data.user.id,a.id)
 const profile=await db.from('profiles').select('*').eq('id',a.id).maybeSingle()
 assert.ifError(profile.error)
 assert.equal(profile.data.is_admin,a.admin)
 const admin=await db.rpc('admin_list_users')
 assert.equal(admin.status,a.admin?200:403)
 const hosts=await db.from('hosts').select('*').eq('owner_user_id',a.id)
 assert.equal(hosts.data.length,a.role==='host'?1:0)
 const cars=await db.from('cars').select('*')
 assert.equal(cars.data.length>0,a.role==='host')
 assert.ok(cars.data.every(c=>c.status==="active"))
 assert.ok((await db.from('profiles').update({is_admin:true}).eq('id',a.id)).error)
 if(!a.admin&&a.role==='customer'){
  const update=full_name=>db.from('profiles').update({full_name}).eq('id',a.id)
  try {
   assert.ifError((await update('Test locale')).error)
   assert.equal((await db.from('profiles').select('*').eq('id',a.id).single()).data.full_name,'Test locale')
  }finally{assert.ifError((await update(profile.data.full_name)).error)}
 }
 assert.ifError((await db.auth.signOut()).error)
 console.log(a.email,'OK')
}
console.log('Veicoli demo:',(await db.from('cars_public').select('*')).data.length)
