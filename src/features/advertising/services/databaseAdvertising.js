import {supabase} from '../../../lib/supabase.js'
import {distanceKm} from '../../../utils/geo.js'
import {AdvError,getAdvertiserProfile} from './campaignService.js'
import {duplicateDraft,draftPayload,normalizeCampaign} from './campaignModel.js'

export async function rpc(name,args={}){
  const {data,error}=await supabase.rpc(name,args)
  if(error) throw new AdvError(error.message)
  return data
}
const config={minDailyCents:300,maxDailyCents:50000,minDays:7,maxDays:90,leadDays:1,
  dailyOptionsCents:[300,500,1000,2000],durationOptions:[7,15,30],radiusOptionsKm:[5,10,20,30,50],
  defaultRadiusKm:20,maxRadiusKm:50,maxFleetCars:6,paymentsEnabled:false,mapTiles:null}
const list=h=>rpc('adv_wizard_list',{h})
const get=async(h,id)=>(await list(h)).find(row=>row.id===id)
const change=(h,cid,r,op,v=null)=>rpc('adv_wizard',{h,cid,r,op,v})
const api={
  getConfig:()=>config,listMyCampaigns:list,getCampaign:get,
  saveDraft:(h,{id,expectedRevision,requestId,draft})=>change(h,id||requestId,expectedRevision,'save',draft),
  submitForReview:(h,id,r)=>change(h,id,r,'submit'),
  changeStatus:change,deleteDraft:(h,id,r)=>change(h,id,r,'delete'),
  async duplicate(h,id){
    const original=await get(h,id)
    if(!original)throw new AdvError('NOT_FOUND')
    const copy=duplicateDraft(normalizeCampaign(original))
    const {cars}=await getAdvertiserProfile(h)
    const valid=new Set(cars.map(c=>c.id))
    copy.carIds=copy.carIds.filter(k=>valid.has(k))
    if(!valid.has(copy.creative.destination.carId))copy.creative.destination={type:'store',carId:null}
    return change(h,crypto.randomUUID(),0,'save',draftPayload(copy))
  },
  async uploadCreative(h,file){
    if(file.size>2e6||!['image/png','image/jpeg','image/webp'].includes(file.type))throw new AdvError('INVALID_INPUT')
    return new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve({url:reader.result})
      reader.onerror=()=>reject(reader.error)
      reader.readAsDataURL(file)
    })
  }
}
let catalog
const all=()=>catalog??=rpc('adv_places').catch(err=>{catalog=null;throw err})
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
const unique=(rows,id,label)=>[...new Map(rows.map(p=>[p[id],{id:p[id],name:p[label]}])).values()].sort((a,b)=>a.name.localeCompare(b.name,'it'))
const places={
  regions:async()=>unique(await all(),'regionId','region'),
  provinces:async id=>unique((await all()).filter(p=>p.regionId===id),'province','provinceName'),
  municipalities:async id=>(await all()).filter(p=>p.province===id),
  search:async text=>(await all()).filter(p=>clean(p.name).startsWith(clean(text))).sort((a,b)=>a.name.length-b.name.length).slice(0,8),
  nearby:async(center,radius,limit)=>(await all()).map(p=>({...p,distanceKm:distanceKm(center,p.center)})).filter(p=>p.distanceKm<=radius).sort((a,b)=>a.distanceKm-b.distanceKm).slice(0,limit),
  resolve:async text=>{
    const city=clean(text.split(',')[0]).replace('sesto s.g.','sesto san giovanni')
    const matches=(await all()).filter(p=>clean(p.name)===city)
    return matches.length===1?matches[0]:null
  }
}
export const databaseAdvertising={api,places}

export const advReports={
  report:(h,date_from,date_to,cid=null)=>rpc('adv_report',{h,date_from,date_to,cid}),
  anomalies:(days=7)=>rpc('adv_anomalies',{days}),
  dashboard:(date_from,date_to)=>rpc('adv_operator_dashboard',{date_from,date_to}),
  moderate:(cid,r,action,reason)=>rpc('adv_moderate',{cid,r,action,reason}),
  policy:(zone,rate,valid_from,note)=>rpc('adv_policy',{zone,rate,valid_from,note})
}
