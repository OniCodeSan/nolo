import {connect} from './db.mjs'
import assert from 'node:assert/strict'
import {emptySettings} from '../../src/features/storefront/services/storefrontModel.js'
const db=await connect()
const q=async(sql,args=[]) => (await db.query(sql,args)).rows[0]?.x
const reject=async(fn,pattern)=>{
 await q('savepoint check_error')
 try{await assert.rejects(fn,pattern)}finally{await q('rollback to check_error')}
}
try{
 await q('begin')
 const host='autoluca'
 const viewer=async email=>{
  await q('reset role')
  await q("select set_config('request.jwt.claim.sub',coalesce((select id::text from auth.users where email=$1),''),true)",[email])
  await q(email?'set local role authenticated':'set local role anon')
 }
 await viewer('host@moviq.test')
 const read=slug=>q('select public.storefront_by_slug($1) x',[slug])
 const draft={...emptySettings(),slug:'integration-test-sesto'}
 draft.contacts.email='hidden@example.test'
 const initial=await q('select public.my_storefront($1) x',[host])
 const rev=initial?.revision||0
 const save=(r,v=draft)=>q('select public.save_storefront_draft($1,$2,$3) x',[host,v,r])
 const publish=r=>q('select public.publish_storefront($1,$2) x',[host,r])
 await reject(()=>save(rev,{...draft,featuredCarIds:['not-mine']}),/INVALID_INPUT/)
 const d=await save(rev)
 await reject(()=>save(rev),/CONFLICT/)
 assert.equal(await read(draft.slug),null)
 const pub=await publish(d.revision)
 await viewer(null)
 assert.equal((await read(draft.slug)).published.contacts.email,undefined)
 await viewer('cliente@moviq.test')
 await reject(()=>save(pub.revision),/FORBIDDEN/)
 await viewer('host@moviq.test')
 const d2=await save(pub.revision,{...draft,slug:'integration-test-new'})
 assert.equal((await read(host)).canonicalSlug,draft.slug)
 await publish(d2.revision)
 assert.equal((await read(draft.slug)).canonicalSlug,'integration-test-new')
 console.log('OK: owner, foreign user, private draft, conflict, private email, aliases, rollback')
}finally{await q('rollback');await db.end()}
