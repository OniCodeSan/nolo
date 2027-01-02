import {rpc,advReports} from './databaseAdvertising.js'
import {romeToday,addDays,buildAd} from './campaignModel.js'
import {allowedAdminActions,balances,reasonText} from '../admin/adminModel.js'
import {summarize} from './reportRows.js'

const hostData=(h,cid=null)=>rpc('adv_host_data',{h,cid})
async function hostReport(h,{from,to,previousFrom,previousTo,filters={} },catalog){
 const read=(f,t)=>advReports.report(h,f,t,filters.campaignId||null)
 const [current,previous,items]=await Promise.all([read(from,to),previousFrom&&previousTo?read(previousFrom,previousTo):null,
   catalog||hostData(h).then(r=>r.campaigns)])
 return {...summarize(current.rows,items,filters),range:{from,to},
   previous:previous?{from:previousFrom,to:previousTo}:null,
   previousTotals:previous?summarize(previous.rows,items,filters).totals:null}
}
export const analyticsApi={
 hostReport,
 async campaignReport(h,campaignId){
   const {campaigns}=await hostData(h)
   const c=campaigns.find(x=>x.campaignId===campaignId)
   if(!c)throw Object.assign(new Error('NOT_FOUND'),{code:'NOT_FOUND'})
   return hostReport(h,{from:c.startDate,to:addDays(c.startDate,c.days-1),filters:{campaignId}},campaigns)
 },
 payments:async h=>(await hostData(h)).payments,
 campaignHistory:async(h,id)=>(await hostData(h,id)).history
}

const operations=(f=addDays(romeToday(),-365),t=romeToday())=>rpc('adv_operations',{f,t})
function report(d){
 return summarize(d.traffic,d.campaigns.map(c=>({...c,campaignId:c.id})))
}
async function campaigns(){
 const d=await operations()
 const counts=new Map(report(d).campaigns.map(c=>[c.campaignId,c]))
 const alerts=await anomalies()
 return d.campaigns.map(c=>{
   const n=counts.get(c.id)
   const carIds=c.cars.map(v=>v.id)
   const brand={...c.advertiser,hostId:c.advertiser.id,verified:c.advertiser.verification==='verified'}
   const ad=c.creative?buildAd({...c,carIds},{brand,cars:c.cars}):null
   return {...c,carIds,ad,actions:allowedAdminActions(c),checks:[
     {id:'verified',label:'Profilo verificato',ok:brand.verified},
     {id:'cars',label:'Veicoli attivi',ok:c.cars.every(v=>v.status==='active')}],
     impressions:n?.impressions??0,clicks:n?.clicks??0,contacts:n?n.whatsapp+n.phone:0,
     anomalies:alerts.filter(a=>a.entity.id===c.id&&a.status!=='resolved').length}
 })
}
function advertisers(rows){
 const byId=new Map()
 for(const c of rows){
   const a=c.advertiser
   if(!byId.has(a.id))byId.set(a.id,{...a,orders:0,lastPurchase:null,activeCampaigns:0,suspensions:0,impressions:0,clicks:0,contacts:0})
   const r=byId.get(a.id)
   if(c.payment.paidAt){
     r.orders++
     if(!r.lastPurchase||c.payment.paidAt>r.lastPurchase)r.lastPurchase=c.payment.paidAt
   }
   if(c.status==='active')r.activeCampaigns++
   if(c.status==='suspended')r.suspensions++
   for(const k of ['impressions','clicks','contacts'])r[k]+=c[k]||0
 }
 return [...byId.values()]
}
async function anomalies(){
 return (await rpc('adv_cases')).map(a=>({
   id:a.id,type:a.count?'repeated_clicks':'no_impressions',level:'warning',status:a.history.at(-1)?.status||'open',
   detectedAt:a.at||a.since,entity:{id:a.campaignId,type:'campaign',label:a.campaignId},
   summary:a.count?'Clic ripetuti':'Campagna senza visualizzazioni',details:a.count?[['Ripetizioni',String(a.count)]]:[],
   assignee:a.history.findLast(x=>x.action==='take')?.operator,history:a.history
 }))
}
const access=()=>rpc('adv_access')
async function dashboard({from,to,previousFrom,previousTo}){
 const [d,prev,alerts,user]=await Promise.all([operations(from,to),previousFrom&&previousTo?operations(previousFrom,previousTo):null,anomalies(),access()])
 const {totals,series,activeCampaigns}=report(d)
 const rows=d.campaigns,hosts=advertisers(rows),paid=rows.filter(c=>c.payment.paidAt)
 const purchases=paid.filter(c=>{const day=romeToday(new Date(c.payment.paidAt));return day>=from&&day<=to})
 const today=romeToday()
 const result={range:{from,to},traffic:totals,previousTraffic:prev?report(prev).totals:null,
   sessions:{organic:null,ads:null,other:null},openAnomalies:alerts.filter(a=>a.status!=='resolved').length,
   series:series.map(r=>({...r,contacts:r.whatsapp+r.phone})),
   commercial:{registeredHosts:d.registeredHosts,activeCampaigns,activeAdvertisers:hosts.filter(h=>h.activeCampaigns).length,
     payingHosts:hosts.filter(h=>h.orders).length,repeatBuyers:hosts.filter(h=>h.orders>1).length,
     newAdvertisers:hosts.filter(h=>{const first=paid.filter(c=>c.advertiser.id===h.id).sort((a,b)=>a.payment.paidAt.localeCompare(b.payment.paidAt))[0];return purchases.includes(first)}).length,
     orders:purchases.length,reviewCampaigns:rows.filter(c=>c.status==='review').length,
     expiringCampaigns:rows.filter(c=>c.status==='active'&&c.end<=addDays(today,3)).length,
     formats:[...new Set(purchases.map(c=>c.format))].map(key=>({key,count:purchases.filter(c=>c.format===key).length}))}}
 if(user.role==='superadmin'){
   const {orders,funds}=await advReports.dashboard(from,to)
   const sum=(list,k)=>list.reduce((v,r)=>v+r[k],0)
   const purchasedCents=sum(orders,'paidCents')
   result.commercial.avgInvestmentCents=orders.length?purchasedCents/orders.length:null
   result.economic={purchasedCents,cashInCents:purchasedCents,internalCents:sum(orders,'internalCents'),
     googleReservedCents:sum(funds,'reserved'),googleCommittedCents:sum(funds,'committed'),
     googleSpentCents:funds.some(r=>r.spent==null)?null:sum(funds,'spent'),feesCents:null,deliveredCents:null,
     refundsCents:null,contributionCents:null,googleAvailableCents:null}
 }
 return result
}
const unavailable=async()=>{throw Object.assign(new Error('UNAVAILABLE'),{code:'UNAVAILABLE'})}
export const adminApi={
 access,dashboard,campaigns,anomalies,
 campaign:async id=>(await campaigns()).find(c=>c.id===id),
 moderationQueue:async()=>(await campaigns()).filter(c=>c.status==='review'),
 advertisers:async()=>advertisers(await campaigns()),
 campaignAction:p=>rpc('adv_action',{op:'campaign',p:{...p,note:reasonText(p.action,p.reasonCode,p.note),reasonCode:null}}),
 anomalyAction:p=>rpc('adv_action',{op:'anomaly',p}),
 async ledger(){
   const entries=await rpc('adv_accounting')
   const summary=Object.fromEntries(['difference','negative','unreconciled','duplicate','unused'].map(k=>[k,entries.filter(e=>e.flags.includes(k)).length]))
   return {entries,summary,balances:balances(entries)}
 },
 async audit(){
   const {audit}=await advReports.dashboard(addDays(romeToday(),-365),romeToday())
   return audit.map(a=>({id:a.id,at:a.at_time,operator:{email:a.actor},action:a.entity+'.'+a.action,
     entity:{type:a.entity,id:a.entity_id,label:a.entity_id},before:a.previous_value,after:a.next_value,reason:a.reason,outcome:'ok'}))
 },
 config:unavailable,scenarios:unavailable,territories:unavailable,googleAds:unavailable
}
