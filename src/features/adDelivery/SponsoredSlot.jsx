import {useEffect,useState} from 'react'
import {SponsoredAd,buildAd,CTAS} from '../advertising/index.js'
import {useNavigate} from 'react-router-dom'
import {supabase} from '../../lib/supabase.js'
import {isValidItalyCoord} from '../../utils/geo.js'

const enabled=import.meta.env.VITE_SUPABASE_URL==='http://127.0.0.1:56321'||import.meta.env.VITE_ADV_ENABLED==='1'
function iso(value){
  if(!value) return null
  return [value.y,value.m+1,value.d].map(n=>String(n).padStart(2,'0')).join('-')
}

export function SponsoredSlot({cars,hosts,search,coords,T}){
  const navigate=useNavigate()
  const [result,setResult]=useState(null)
  const point=isValidItalyCoord(coords)?coords:null
  const key=JSON.stringify({
    location_name:search.location?.trim(),latitude:point?.[0]??null,longitude:point?.[1]??null,
    eligible:cars.map(c=>c.id).sort(),pickup:iso(search.from),dropoff:iso(search.to)
  })
  useEffect(()=>{
    if(!enabled || !supabase || !search.location?.trim() || !cars.length || !globalThis.crypto?.randomUUID) return
    const controller=new AbortController()
    const timer=setTimeout(async()=>{
      try{
        const {data,error}=await supabase.rpc('adv_serve',{...JSON.parse(key),opportunity:crypto.randomUUID()})
          .abortSignal(controller.signal)
        if(!controller.signal.aborted) setResult({key,ad:error?null:data})
      }catch{if(!controller.signal.aborted)setResult(null)}
    },180)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[key])
  const ad=result?.key===key?result.ad:null
  if(!ad?.carIds?.length) return null
  const car=cars.find(c=>c.id===ad.carIds[0] && c.host===ad.hostId)
  if(!car)return null
  const host=hosts[car.host]
  const brand={...host,hostId:car.host,slug:car.host,name:host?.n||'Autonoleggio',reviewsCount:host?.reviews}
  const creative={...ad,cta:Object.keys(CTAS).find(k=>CTAS[k]===ad.cta),
    destination:{type:ad.destination,carId:ad.destination==='vehicle'?car.id:null}}
  const card=buildAd({...ad,creative},{brand,cars})
  const open=(item,id)=>{
    const target=new URL(id?'/auto/'+encodeURIComponent(id):item.href,location.origin)
    target.search=new URLSearchParams({cmp:ad.campaignId,dlv:ad.deliveryId,utm_source:'moviq',utm_medium:'sponsored'})
    navigate(target.pathname+target.search+target.hash)
  }
  return <div style={{gridColumn:'1 / -1'}}><SponsoredAd ad={card} T={T} layout="list" onOpen={open}/></div>
}
