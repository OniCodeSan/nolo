import pg from 'pg'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
export const migration=readFileSync(new URL('../../supabase/adv/001_core.sql',import.meta.url),'utf8')
export async function connect(){
  const db=new pg.Client({host:'127.0.0.1',port:56322,user:'postgres',database:'postgres',
    password:process.env.MOVIQ_LOCAL_DB_PASSWORD || 'postgres',ssl:false,connectionTimeoutMillis:3000})
  await db.connect()
  db.on('error', e => console.error('db:',e.message))
  const check=await db.query("select exists(select 1 from public.hosts where id='autoluca') and exists(select 1 from auth.users where email='host@moviq.test') ok")
  assert.equal(check.rows[0].ok,true,'Missing MoviQ demo fixtures')
  return db
}
