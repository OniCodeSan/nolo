import {connect,migration} from './db.mjs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const name='adv_test_'+randomUUID().replaceAll('-','')
const a=await connect(), b=await connect()
const q=async(s,args=[],db=a)=>(await db.query(s.replace(/\badv\b/g,name),args)).rows
const one=async(...args)=>(await q(...args))[0]
const cid=randomUUID(), other=randomUUID(), day='2090-02-01'
const as=async (email,sql,role='authenticated')=>{
  await a.query('begin')
  try{
    await a.query("select set_config('request.jwt.claim.sub',id::text,true) from auth.users where email=$1",[email+'@moviq.test'])
    await a.query('set local role '+role)
    const result=await q(sql)
    await a.query('commit')
    return result
  }finally{await a.query('rollback')}
}
let created=false
try{
  // Exercise an isolated copy with two tenants. Never update shared application fixtures.
  await a.query('begin')
  await q(migration.replaceAll('public.hosts','adv.fixture_hosts').replaceAll('public.cars','adv.fixture_cars')
    .replace('create schema adv;',`create schema adv;
      create table adv.fixture_hosts(id text primary key,owner_user_id uuid);
      create table adv.fixture_cars(id text primary key,host_id text,status text);
      insert into adv.fixture_hosts select split_part(email,'@',1),id from auth.users where email in ('host@moviq.test','cliente@moviq.test');
      insert into adv.fixture_cars values('a','host','active'),('b','cliente','active');`))
  await a.query('commit')
  created=true
  await q("insert into adv.areas values('NA'),('RM')")
  await q("insert into adv.campaigns(id,host_id,area_id,format,starts,days,daily_cents) values($1,'host','NA','vehicle',$3,15,500),($2,'cliente','RM','brand',$3,3,101)",[cid,other,day])
  await assert.rejects(q("insert into adv.campaign_cars values($1,'b')",[cid]),/INVALID_CAR/)
  await q("insert into adv.campaign_cars values($1,'a')",[cid])
  await q("update adv.campaigns set status='approved'")
  const policy="select adv.set_policy(null,3333,now(),'test')"
  await assert.rejects(as('admin',policy),/FORBIDDEN/)
  await q("insert into adv.operators(user_id) select id from auth.users where email='admin@moviq.test'")
  await as('admin',policy)
  await as('admin',"select adv.set_policy('NA',4000,now(),'test')")
  await assert.rejects(as('host',policy),/FORBIDDEN/)
  assert.deepEqual(await one(`select has_table_privilege('authenticated','adv.orders','select') as direct,
     has_schema_privilege('anon','adv','usage') as anonymous,
     has_function_privilege('authenticated','adv.record_paid(uuid,integer,text,bigint)','execute') as payment`),
     {direct:false,anonymous:false,payment:false})
  for(const user of ['host','cliente']){
    const rows=await as(user,'select * from adv.my_campaigns()')
    assert.deepEqual(rows.map(x=>x.host_id),[user])
    assert.ok(!('google' in rows[0])&&!('bps' in rows[0]))
  }
  console.log('OK: tenant boundaries, vehicle ownership, admin privileges, private amounts')
  const pay=(db,id=cid,key='p1',amount=7500)=>one('select adv.record_paid($1,1,$2,$3) id',[id,key,amount],db)
  await assert.rejects(pay(a,cid,'p1',7501),/CONFLICT/)
  const [x,y]=await Promise.all([pay(a),pay(b)])
  assert.equal(x.id,y.id)
  await assert.rejects(pay(b,cid,'p2'),/CONFLICT/)
  await assert.rejects(pay(a,other,'p1',303),/CONFLICT/)
  await as('admin',"select adv.set_policy('NA',2500,now(),'change')")
  await pay(a,other,'p3',303)
  for(const [id,g,total,n] of [[cid,3000,7500,15],[other,101,303,3]]){
    assert.deepEqual(await one(`select sum(a.google)::int g,sum(a.internal+a.google)::int total,count(*)::int n
      from adv.allocations a join adv.orders o on o.id=a.order_id where campaign_id=$1`,[id]),{g,total,n})
  }
  assert.equal((await one("select sum(cents)::int v from adv.ledger")).v,7803)
  await assert.rejects(q('update adv.ledger set cents=1'),/IMMUTABLE/)
  console.log('OK: concurrent payment, replay, policy snapshot, rounding, ledger')
  const reserve=(db,key,amount=150)=>q("select adv.reserve('NA',$1,$2,$3)",[day,key,amount],db)
  await q("update adv.campaigns set status='active'")
  await q("select adv.refresh_pool('NA',$1)",[day])
  await assert.rejects(reserve(a,randomUUID()),/UNAVAILABLE/)
  await q('update adv.area_days set spent=0')
  const keys=[randomUUID(),randomUUID()]
  const results=await Promise.allSettled([reserve(a,keys[0]),reserve(b,keys[1])])
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
  assert.match(results.find(x=>x.status==='rejected').reason.message,/UNAVAILABLE/)
  const key=keys[results.findIndex(x=>x.status==='fulfilled')]
  await reserve(b,key)
  await assert.rejects(reserve(a,key,1),/CONFLICT/)
  assert.deepEqual(await one('select reserved::int,committed::int from adv.area_days'),{reserved:200,committed:150})
  await q("update adv.campaigns set status='paused'")
  await assert.rejects(reserve(a,randomUUID(),1),/UNAVAILABLE/)
  console.log('OK: missing spend, concurrent cap, replay, pause')
} catch(e){console.error(e.message,e.position,e.where);throw e} finally {
  await a.query('rollback')
  await b.end()
  if(created)await a.query('drop schema '+name+' cascade')
  await a.end()
}
