import {createClient} from '@supabase/supabase-js'
import {db,service,api,anon} from './client.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const accounts=JSON.parse(readFileSync(new URL('./.state/supabase-accounts.json',import.meta.url)))
assert.ok((await db.auth.signInWithPassword({email:accounts[0].email,password:'wrong'})).error)
assert.deepEqual((await db.from('profiles').select('*')).data,[])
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
 assert.ifError(cars.error)
 assert.equal(cars.data.length,a.admin?8:a.role==='host'?2:0)
 if(a.role==='host'){
  const bucket=db.storage.from('host-documents')
  const path='autoluca/'+crypto.randomUUID()+'.txt'
  try {
   assert.ifError((await bucket.upload(path,'MoviQ')).error)
   assert.equal(await (await bucket.download(path)).data.text(),'MoviQ')
   assert.ok((await createClient(api,anon).storage.from('host-documents').download(path)).error)
  }finally{assert.ifError((await service.storage.from('host-documents').remove([path])).error)}
 }
 assert.ok(cars.data.every(c=>c.status==="active"))
 if(!a.admin) assert.ok((await db.from('profiles').update({is_admin:true}).eq('id',a.id)).error)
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
assert.equal((await db.from('cars_public').select('*')).data.length,8)
