import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../../lib/supabase.js'
import {isValidItalyCoord} from '../../utils/geo.js'

const enabled=import.meta.env.VITE_SUPABASE_URL==='http://127.0.0.1:56321'||import.meta.env.VITE_ADV_ENABLED==='1'
function iso(value){
  if(!value) return null
  return [value.y,value.m+1,value.d].map(n=>String(n).padStart(2,'0')).join('-')
}

export function SponsoredSlot({cars,hosts,search,coords,T}){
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
  const host=hosts[car.host]?.n
  const path=ad.destination==='vehicle'?'/auto/'+encodeURIComponent(car.id):'/autonoleggio/'+encodeURIComponent(car.host)
  const query=new URLSearchParams({cmp:ad.campaignId,dlv:ad.deliveryId,utm_source:'moviq',utm_medium:'sponsored'})
  const title=ad.title||(ad.format==='vehicle'?car.name||[car.brand,car.model].join(' '):host||'Scopri la flotta')
  const description=ad.description||(ad.format==='vehicle'?host:ad.carIds.length===1?'1 veicolo disponibile':ad.carIds.length+' veicoli disponibili')
  return <Link to={path+'?'+query} style={{gridColumn:'1 / -1',display:'flex',alignItems:'center',gap:12,
    padding:16,background:T.surface,border:'1px solid '+T.line,borderLeft:'5px solid '+T.accent,
    borderRadius:14,textDecoration:'none',color:T.ink1,fontFamily:T.fontBody,flexWrap:'wrap'}}>
    {ad.imageUrl && <img alt="" src={ad.imageUrl} style={{width:110,height:76,borderRadius:8,objectFit:'cover'}}/>}
    <span style={{flex:'1 1 155px',overflowWrap:'anywhere'}}>
      <small style={{display:'block',color:T.ink2}}>Sponsorizzato</small>
      <strong style={{display:'block',margin:'4px 0'}}>{title}</strong>
      <span style={{fontSize:13}}>{description}</span>
    </span>
    <strong style={{fontSize:14}}>{ad.cta} →</strong>
  </Link>
}
