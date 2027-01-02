import {connect} from './db.mjs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {emptyDraft,draftPayload} from '../../src/features/advertising/services/campaignModel.js'
const db=await connect()
const q=async(sql,args=[])=> (await db.query(sql,args)).rows[0]?.x
async function bad(fn,pattern){
 await q('savepoint expect_error')
 try{await assert.rejects(fn,pattern)}finally{await q('rollback to expect_error')}
}
try{
 await q('begin')
 await q("select set_config('request.jwt.claim.sub',id::text,true) from auth.users where email='host@moviq.test'")
 await q('set local role authenticated')
 const area=await q("select v x from jsonb_array_elements(public.adv_places()) v where v->>'name'='Napoli' limit 1")
 for(const format of ['vehicle','fleet','brand','display']){
  const id=randomUUID()
  const run=(r,op,v=null)=>q("select public.adv_wizard('autoluca',$1,$2,$3,$4) x",[id,r,op,v])
  const partial=emptyDraft()
  partial.format=format
  const initial=await run(0,'save',draftPayload(partial))
  assert.equal(initial.revision,1)
  await bad(()=>run(0,'save',draftPayload(partial)),/CONFLICT/)
  const data={...partial,name:'Prova',carIds:format==='fleet'?['c3','polo']:format==='vehicle'?['polo']:[],
   dailyCents:500,area:{...area,placeId:area.id,radiusKm:10},schedule:{startMode:'asap',days:7}}
  if(format==='display')Object.assign(data.creative,{title:'Gennaio',cta:'see_offer',imageUrl:'data:image/png;base64,AAAA'})
  const v=draftPayload(data)
  await bad(()=>run(1,'save',{...v,name:'www.example.com'}),/INVALID_INPUT/)
  const saved=await run(1,'save',v)
  assert.deepEqual(saved.carIds,v.carIds)
  const submitted=await run(2,'submit')
  assert.equal(submitted.status,'review')
  await bad(()=>run(3,'save',v),/NOT_EDITABLE/)
  if(format==='vehicle'){
   await q('reset role')
   await q("insert into adv.policies(area_id,bps,effective_at,actor,reason) select $1,4000,now(),id,'test' from auth.users where email='admin@moviq.test'",[area.id])
   await q('select adv.review_campaign($1,1,true,null)',[id])
   await q("update adv.campaigns set starts=current_date-3 where id=$1",[id])
   await q("select adv.record_paid($1,1,$2,3500)",[id,randomUUID()])
   assert.equal(await q("select starts=(now() at time zone 'Europe/Rome')::date x from adv.campaigns where id=$1",[id]),true)
   await q('set local role authenticated')
  }
  console.log(format,'OK')
 }
} finally {await q('rollback');await db.end()}
