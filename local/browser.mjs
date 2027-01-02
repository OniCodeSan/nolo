import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const accounts=JSON.parse(readFileSync(new URL('./.state/supabase-accounts.json',import.meta.url)))
const base='http://127.0.0.1:5175'
const browser=await chromium.launch()
try {
 for(const a of accounts){
  const page=await browser.newPage()
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
  page.on('pageerror',e=>errors.push(e.message))
  const host=a.role==='host'
  await page.goto(base+'/?accedi='+(host?'noleggiatore':'cliente'))
  await page.locator('input[type=email]:visible').first().fill(a.email)
  const password=page.locator('input[type=password]')
  await password.fill(a.password)
  const login=page.waitForResponse(r=>r.url().startsWith('http://127.0.0.1:56321/auth/v1/token'))
  await password.press('Enter')
  assert.equal((await login).status(),200)
  await password.waitFor({state:'hidden'})
  await page.goto(base+(host?'/noleggia':a.admin?'/admin':'/profilo'))
  await page.getByText(host?'AutoLuca':a.admin?'Panoramica MoviQ':a.email,{exact:true}).first().waitFor()
  await page.waitForLoadState('networkidle')
  assert.deepEqual(errors,[])
  console.log(a.role,'OK')
  await page.close()
 }
} finally {await browser.close()}
