import {supabase} from '../../../lib/supabase.js'
import {StorefrontError} from './storefrontService.js'

async function call(name, params) {
  const {data,error}=await supabase.rpc(name,params)
  if(error) {
    const messages={CONFLICT:'Bozza modificata in un’altra scheda. Ricarica la pagina.',
      SLUG_TAKEN:'Indirizzo già occupato.',FORBIDDEN:'Accesso negato.',
      INVALID_INPUT:'Controlla i dati inseriti.',INVALID_IMAGE:'Immagine non valida.'}
    throw new StorefrontError(error.message,messages[error.message] || 'Vetrina non disponibile. Riprova.')
  }
  return data
}

export const databaseStore={
  getBySlug:s=>call('storefront_by_slug',{s}),
  getForHost:h=>call('my_storefront',{h}),
  isSlugTaken:async(s,h)=>!await call('storefront_slug_available',{h,s}),
  saveDraft:(h,v,r)=>call('save_storefront_draft',{h,v,r}),
  publish:(h,r)=>call('publish_storefront',{h,r}),
  async storeImage(file){
    if(file.size>1350000 || !['image/png','image/jpeg','image/webp'].includes(file.type))
      throw new Error('Usa un’immagine PNG, JPEG o WebP fino a 1,35 MB.')
    return new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.onerror=()=>reject(reader.error)
      reader.readAsDataURL(file)
    })
  }
}
