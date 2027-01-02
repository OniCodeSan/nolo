// Local starter catalogue, not an authoritative gazetteer.
import {connect} from './db.mjs'
const db=await connect()
try{
 await db.query(`insert into adv.areas(id,label,lat,lng) values
 ('MI','Milano',45.4642,9.1900),('NA','Napoli',40.8518,14.2681),
 ('RM','Roma',41.9028,12.4964),('FI','Firenze',43.7696,11.2558),
 ('MI-SESTO','Sesto San Giovanni',45.5346,9.2340)
 on conflict(id) do nothing`)
}finally{await db.end()}
