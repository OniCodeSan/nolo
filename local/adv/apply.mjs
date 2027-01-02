import {readFileSync} from 'node:fs'
import {connect,migration} from './db.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const db=await connect()
try{
  await db.query('begin')
  await db.query("set local lock_timeout='3s'")
  await db.query("select pg_advisory_xact_lock(hashtext('moviq-adv-001'))")
  const digest=createHash('sha256').update(migration).digest('hex')
  if(!(await db.query("select to_regnamespace('adv') existing")).rows[0].existing){
    await db.query(migration)
    await db.query("create table adv.versions(version int primary key, digest text not null); alter table adv.versions enable row level security; revoke all on adv.versions from public, anon, authenticated")
    await db.query('insert into adv.versions values(1,$1)',[digest])
    console.log('ADV-03 schema initialized')
  }
  assert.equal((await db.query('select digest from adv.versions where version=1')).rows[0]?.digest,digest)
  const store=readFileSync(new URL('../../supabase/adv/002_storefront.sql',import.meta.url),'utf8')
  const hash=createHash('sha256').update(store).digest('hex')
  const current=(await db.query('select digest from adv.versions where version=2')).rows[0]
  if(current) assert.equal(current.digest,hash)
  else {
    await db.query(store)
    await db.query('insert into adv.versions values(2,$1)',[hash])
  }
  const delivery=readFileSync(new URL('../../supabase/adv/003_delivery.sql',import.meta.url),'utf8')
  const checksum=createHash('sha256').update(delivery).digest('hex')
  const applied=(await db.query('select digest from adv.versions where version=3')).rows[0]
  if(applied) assert.equal(applied.digest,checksum)
  else {
    await db.query(delivery)
    await db.query('insert into adv.versions values(3,$1)',[checksum])
  }
  const {rows}=await db.query(`select count(*)::int tables, bool_and(rowsecurity) protected,
    bool_and(not has_table_privilege('authenticated',format('adv.%I',tablename),'select,insert,update,delete')) private
    from pg_tables where schemaname='adv'`)
  assert.deepEqual(rows[0],{tables:13,protected:true,private:true})
  await db.query('commit')
  console.log('Migrations 1-3 verified',rows[0])
}finally{
  await db.query('rollback')
  await db.end()
}
