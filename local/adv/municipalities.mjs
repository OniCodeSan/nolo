import {connect} from './db.mjs'
import {readFileSync} from 'node:fs'
const {rows}=JSON.parse(readFileSync(new URL('./node_modules/italian-cap-comuni-province/dist/gi_comuni_cap.json',import.meta.url)))
const places=new Map()
for(const row of rows){
 const id='istat-'+row[0]
 places.set(id,{id,name:row[2],level:'municipality',province:row[5],provinceName:row[6],regionId:row[8],region:row[9],center:[+row[14],+row[15]]})
}
const db=await connect()
try{
 await db.query(`insert into adv.areas(id,label,lat,lng,place)
 select v->>'id',v->>'name',(v#>>'{center,0}')::float8,(v#>>'{center,1}')::float8,v from jsonb_array_elements($1::jsonb) v
 on conflict(id) do update set label=excluded.label,lat=excluded.lat,lng=excluded.lng,place=excluded.place`,[JSON.stringify([...places.values()])])
 console.log(places.size,'municipalities')
}finally{await db.end()}
