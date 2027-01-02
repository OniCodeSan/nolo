import {useEffect,useState,useRef} from 'react'
import {SponsoredAd,buildAd,CTAS} from '../advertising/index.js'
import {useNavigate} from 'react-router-dom'
import {supabase} from '../../lib/supabase.js'
import {isValidItalyCoord} from '../../utils/geo.js'

import {observeAd,startVisit} from './tracking.js'
import {useConsent} from '../../state/ConsentContext.jsx'

const enabled=import.meta.env.VITE_SUPABASE_URL==='http://127.0.0.1:56321'||import.meta.env.VITE_ADV_ENABLED==='1'
function iso(value){
  if(!value) return null
  return [value.y,value.m+1,value.d].map(n=>String(n).padStart(2,'0')).join('-')
}

export function SponsoredSlot({cars,hosts,search,coords,T}){
  const {analytics}=useConsent()
  const slot=useRef(null)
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
        const {data,error}=await supabase.rpc(analytics?'adv_deliver':'adv_serve',{...(analytics?{device:innerWidth<768?'mobile':innerWidth<1024?'tablet':'desktop'}:{}),...JSON.parse(key),opportunity:crypto.randomUUID()})
          .abortSignal(controller.signal)
        if(!controller.signal.aborted) setResult({key,analytics,ad:error||!data?null:analytics?data:{...data,deliveryId:null}})
      }catch{if(!controller.signal.aborted)setResult(null)}
    },180)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[key,analytics])
  const ad=result?.key===key && result.analytics===analytics?result.ad:null
  useEffect(()=>observeAd(slot.current,ad),[ad])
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
    startVisit(ad,id || creative.destination.carId)
    navigate(target.pathname+target.search+target.hash)
  }
  return <div ref={slot} style={{gridColumn:'1 / -1'}}><SponsoredAd ad={card} T={T} layout="list" onOpen={open}/></div>
}
