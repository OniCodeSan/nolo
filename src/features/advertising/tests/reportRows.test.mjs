import test from 'node:test'
import assert from 'node:assert/strict'
import {summarize} from '../services/reportRows.js'
import {normalizeHostReport,metrics} from '../analytics/analyticsModel.js'
test('Report locale: filtri, fasce orarie, costi sconosciuti',()=>{
 const campaign={campaignId:'a',carIds:['v'],status:'active',format:'fleet'}
 const row={campaignId:'a',carId:'v',device:'mobile',kind:'click',count:3,day:'2027-01-04',hour:12}
 const data=normalizeHostReport(summarize([row,{...row,carId:'other'},{...row,campaignId:'other'}],[campaign],{carId:'v'}))
 assert.equal(data.totals.clicks,3)
 assert.equal(data.breakdowns.weekday[0].clicks,3)
 assert.equal(data.breakdowns.hour[12].clicks,3)
 assert.equal(metrics(data.totals).cpcCents,null)
})
