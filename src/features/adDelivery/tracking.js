import {supabase} from '../../lib/supabase.js'
import {getConsentSync,subscribeConsent} from '../../state/ConsentContext.jsx'
import {registerStorefrontSink} from '../storefront/services/tracking.js'

let visit=null
let pending=Promise.resolve()
subscribeConsent(state=>{if(!state?.analytics)visit=null})

function send(ad,kind,car=null){
  if(!ad?.deliveryId || !getConsentSync().analytics)return
  const args={dlv:ad.deliveryId,eid:crypto.randomUUID(),kind,host:ad.hostId,car}
  // Preserve order across SPA navigation. Analytics failures never block a contact.
  pending=pending.then(async()=>{
    if(getConsentSync().analytics)await supabase.rpc('adv_track',args)
  }).catch(()=>{})
}

export function startVisit(ad,car){
  visit=null
  if(!ad.deliveryId || !getConsentSync().analytics)return
  visit={ad,car,expires:Date.now()+1800000}
  send(ad,'click',car)
}

function current(host){
  return visit && visit.ad.hostId===host && visit.expires>Date.now() && getConsentSync().analytics
}
registerStorefrontSink(event=>{
  if(!current(event.hostId) || (event.deliveryId && event.deliveryId!==visit.ad.deliveryId))return
  if(event.kind==='vehicle_click')visit.car=event.carId
  send(visit.ad,event.kind,event.carId)
})

export function trackVehicle(car,kind){
  if(current(car.host) && visit.car===car.id)send(visit.ad,kind,car.id)
}

export function observeAd(node,ad){
  if(!node || !ad?.deliveryId || !window.IntersectionObserver)return
  let timer,visible=false,done=false
  function update(){
    clearTimeout(timer)
    if(!done && visible && !document.hidden)timer=setTimeout(()=>{
      done=true
      send(ad,'impression')
    },1000)
  }
  const observer=new IntersectionObserver(entries=>{
    visible=entries.at(-1).intersectionRatio>=0.5
    update()
  },{threshold:0.5})
  observer.observe(node)
  document.addEventListener('visibilitychange',update)
  return ()=>{
    clearTimeout(timer)
    observer.disconnect()
    document.removeEventListener('visibilitychange',update)
  }
}
