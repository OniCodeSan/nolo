import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allocate,pool,reconcile} from './budget.mjs'

test('75 EUR, quota fissata al pagamento, modifica solo prospettica',()=>{
  const input={dailyCents:500,days:15,googleBps:4000}
  const paid=allocate(input)
  input.googleBps=2500
  assert.equal(allocate(input).google,1875)
  assert.deepEqual([paid.total,paid.google,paid.internal],[7500,3000,4500])
})
test('conservazione dei centesimi e dei totali giornalieri',()=>{
  for(const days of [1,3,7,30,366]) for(const dailyCents of [1,301,599]) {
    for(const googleBps of [0,1,3333,5000,9999,10000]){
      const {schedule,total,google,internal}=allocate({days,dailyCents,googleBps})
      assert.equal(google+internal,total)
      assert.equal(schedule.reduce((s,d)=>s+d.google,0),google)
      assert.ok(schedule.every(d=>d.google>=0 && d.internal>=0 && d.google+d.internal===dailyCents))
    }
  }
  assert.equal(allocate({days:1,dailyCents:1,googleBps:5000}).google,1)
})
test('importi non validi',()=>{
  for(const patch of [{days:0},{dailyCents:1.2},{googleBps:10001},{googleBps:-1},{dailyCents:Number.MAX_SAFE_INTEGER}]){
    assert.throws(()=>allocate({days:7,dailyCents:300,googleBps:4000,...patch}),RangeError)
  }
})
test('aggregazione, duplicati, pausa e zone sovrapposte',()=>{
  const a={campaignId:'a',areaId:'NA',date:'2027-02-01',google:200,active:true}
  const b={...a,campaignId:'b',google:120}
  assert.deepEqual(pool([a,a,b,{...a,campaignId:'c',active:false},{...b,date:'2027-02-02'}]).map(x=>x.reserved),[320,120])
  assert.throws(()=>pool([a,{...a,areaId:'NA2'}]),/CONFLICT/)
})
test('riconciliazione, ritardi, stop e sforamento',()=>{
  const check=(spent,open=0,paused=false)=>reconcile({reserved:3000,spent,open,paused})
  assert.equal(check(2400).available,600)
  assert.equal(check(2400,200).available,400)
  assert.deepEqual(check(null),{state:'pending',available:0})
  assert.equal(check(3000).state,'exhausted')
  assert.equal(check(2400,0,true).available,0)
  assert.deepEqual(check(3100),{state:'overrun',available:0,deficit:100})
})
