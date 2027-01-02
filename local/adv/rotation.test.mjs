import {connect} from './db.mjs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const db=await connect()
const q=async(s,args=[])=> (await db.query(s,args)).rows[0]?.x
const bad=async (fn,re)=>{
 await q('savepoint expect_error')
 try{await assert.rejects(fn,re)}finally{await q('rollback to expect_error')}
}
try {
 await q('begin')
 const zone=randomUUID(),cid=randomUUID(),second=randomUUID()
 const day=await q("select (now() at time zone 'Europe/Rome')::date::text x")
 await q("insert into adv.areas(id,label,lat,lng) values($1,'Sesto',45.53,9.23)",[zone])
 await q("insert into adv.policies(area_id,bps,effective_at,actor,reason) select $1,4000,now(),id,'test' from auth.users where email='admin@moviq.test'",[zone])
 await q("select set_config('request.jwt.claim.sub',id::text,true) from auth.users where email='host@moviq.test'")
 assert.equal(await q("select has_function_privilege('authenticated','public.adv_save(text,uuid,int,jsonb)','execute') x"),false)
 const draft={areaId:zone,format:'fleet',name:'test',startDate:day,days:7,dailyCents:600,radiusKm:10,carIds:['polo','c3']}
 const save=v=>q("select public.adv_save('autoluca',$1,0,$2) x",[cid,v])
 await bad(()=>save({...draft,carIds:['polo','500e']}),/INVALID_CAR/)
 assert.equal((await save(draft)).totalCents,4200)
 await bad(()=>save(draft),/CONFLICT/)
 await bad(()=>q("select public.adv_list('greencar')"),/FORBIDDEN/)
 const action=act=>q("select public.adv_action('autoluca',$1,1,$2) x",[cid,act])
 await bad(()=>action('approve'),/INVALID_TRANSITION/)
 assert.equal(await action('submit'),'review')
 await q('reset role')
 await q('select adv.review_campaign($1,1,true,null)',[cid])
 const id=randomUUID()
 const serve=(place='Sesto',lat=null,lng=null,ids=['polo','c3','500e'])=>q('select public.adv_serve($1,$2,$3,$4,$5) x',[id,place,lat,lng,ids])
 assert.equal(await serve(),null)
 await q("select adv.record_paid($1,1,$2,4200)",[cid,randomUUID()])
 await q("insert into adv.campaigns(id,host_id,area_id,format,starts,days,daily_cents,status) values($1,'greencar',$2,'brand',$3,7,400,'approved')",[second,zone,day])
 await q("select adv.record_paid($1,1,$2,2800)",[second,randomUUID()])
 await q(`insert into public.bookings(user_id,car_id,host_id,date_from,date_to,days,price_per_day,subtotal,deposit,total,status)
 select id,'polo','autoluca',current_date+10,current_date+12,2,30,60,0,60,'confirmed' from auth.users where email='cliente@moviq.test'`)
 await q('set local role anon')
 assert.equal(await q("select public.adv_serve($1,'Sesto',null,null,array['polo'],current_date+10,current_date+12) x",[id]),null)
 assert.ok(await q("select public.adv_serve($1,'Sesto',null,null,array['polo'],current_date+13,current_date+14) x",[id]))
 assert.equal(await serve('Napoli'),null)
 assert.equal(await serve('Sesto',40.85,14.25),null)
 assert.equal(await serve(''),null)
 assert.equal(await serve('Sesto',null,null,[]),null)
 const ad=await serve('Sesto',45.53,9.23,['polo'])
 assert.deepEqual(ad.carIds,['polo'])
 assert.ok(!('dailyCents' in ad || 'bps' in ad))
 assert.deepEqual(await serve(),await serve())
 const n=await q(`select count(*)::int x from generate_series(1,1000) i
 where public.adv_serve(md5(i::text)::uuid,'Sesto',null,null,array['polo','c3','500e'])->>'campaignId'=$1`,[cid])
 assert.ok(n>540&&n<660,String(n))
 console.log('1000 opportunities, 600:400 cents',n,1000-n)
 await q('reset role')
 await action('pause')
 assert.equal((await serve()).campaignId,second)
 await action('resume')
 await q("update adv.campaigns set status='ended' where id in ($1,$2)",[cid,second])
 assert.equal(await serve(),null)
 console.log('OK: ownership, price, checks, geo, filters, replay, pause, expiration')
}finally{await q('rollback');await db.end()}
