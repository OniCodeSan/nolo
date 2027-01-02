import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createClient} from '@supabase/supabase-js'
import assert from 'node:assert/strict'

const cwd=fileURLToPath(new URL('.',import.meta.url))
const status=JSON.parse(execFileSync('supabase',['status','-o','json'],{cwd,encoding:'utf8'}))
export const api='http://127.0.0.1:56321'
assert.equal(status.API_URL,api)
const bindings=JSON.parse(execFileSync('docker',['inspect','supabase_kong_moviq-dev',
  '--format','{{json .NetworkSettings.Ports}}']))
assert.deepEqual(bindings['8000/tcp'],[{HostIp:'127.0.0.1',HostPort:'56321'}])
export const anon=status.ANON_KEY
const client=key=>createClient(api,key,{auth:{persistSession:false,autoRefreshToken:false}})
export const db=client(anon)
export const service=client(status.SERVICE_ROLE_KEY)
