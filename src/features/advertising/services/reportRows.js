const keys={impression:'impressions',click:'clicks',storefront_view:'storeVisits',vehicle_view:'vehicleViews',whatsapp_click:'whatsapp',phone_click:'phone'}
const empty=()=>({impressions:0,clicks:0,storeVisits:0,vehicleViews:0,whatsapp:0,phone:0,spendCents:null})
export function summarize(rows,catalog,filters={}){
 const selected=catalog.filter(c=>['campaignId','areaId','format','status'].every(k=>!filters[k]||filters[k]===c[k])&&(!filters.carId||c.carIds.includes(filters.carId)))
 const allowed=new Set(selected.map(c=>c.campaignId))
 const totals=empty(),series=new Map(),vehicles=new Map(),campaigns=new Map(),devices=new Map()
 const weekday=Array.from({length:7},empty),hour=Array.from({length:24},empty)
 function group(map,key,value){
   if(!map.has(value))map.set(value,{[key]:value,...empty()})
   return map.get(value)
 }
 for(const r of rows){
   const key=keys[r.kind]
   if(!key||!allowed.has(r.campaignId)||(filters.carId&&filters.carId!==r.carId))continue
   const buckets=[totals,group(series,'day',r.day),group(campaigns,'campaignId',r.campaignId)]
   if(r.device)buckets.push(group(devices,'key',r.device))
   if(r.carId)buckets.push(group(vehicles,'carId',r.carId))
   if(Number.isInteger(r.hour))buckets.push(hour[r.hour],weekday[(new Date(r.day).getUTCDay()+6)%7])
   for(const bucket of buckets)bucket[key]+=r.count
 }
 return {totals,series:[...series.values()].sort((a,b)=>a.day.localeCompare(b.day)),vehicles:[...vehicles.values()],
   campaigns:[...campaigns.values()],activeCampaigns:selected.filter(c=>c.status==='active').length,
   breakdowns:{device:[...devices.values()],weekday,hour,places:[]}}
}
