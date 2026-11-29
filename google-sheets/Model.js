/* Google Sheets projection: canonical JSON is preserved in _Payloads, including
   images, nested entries/closes/charges, undo history and unknown future keys. */
const SheetsModel=(()=>{
 const collections=['accounts','trades','holdings','spotTransactions','plans','reviews','cashFlows','equitySnapshots','spotQuotes','portfolioDefaults','financeAccounts','financeAdjustments','financeSettings','history'];
 const headers=['id','parent_id','account_id','asset_or_symbol','currency','date_or_time','type_or_side','quantity','entry_or_price','exit','fee','amount_or_equity','strategy','layer','note','json_part','json'];
 const tabs=['LA_Info','_Meta','_Payloads','_Commits','_Upload',...collections.map(k=>'LA_'+k),'LA_entries','LA_closes','LA_charges'];
 function textChunks(text,size=25000){const chars=Array.from(text),parts=[];for(let i=0;i<chars.length;i+=size)parts.push(chars.slice(i,i+size).join(''));return parts.length?parts:['']}
 function project(payload){
  if(!payload||!Array.isArray(payload.trades)||!Array.isArray(payload.holdings))throw Error('INVALID_PAYLOAD');
  const out={};
  function add(name,r,parent='') {if(!r||typeof r!=='object')throw Error('INVALID_RECORD');const json=JSON.stringify(r);for(const [i,part] of textChunks(json).entries())(out[name]??=[]).push([r.id??r.key??'',parent,r.accountId??'',r.symbol??r.asset??'',r.currency??'',r.time??r.date??'',r.type??r.side??r.mode??'',r.quantity??'',r.entry??r.price??r.cost??'',r.exit??'',r.fee??'',r.amount??r.equity??r.balance??'',r.strategy??'',r.layer??'',String(r.note??'').slice(0,25000),i,part])}
  for(const k of collections){if(payload[k]!=null&&!Array.isArray(payload[k]))throw Error('INVALID_COLLECTION');out['LA_'+k]=[headers];for(const r of payload[k]||[])add('LA_'+k,r)}
  for(const k of ['entries','closes','charges']){out['LA_'+k]=[headers];for(const t of payload.trades)for(const r of t[k]||[])add('LA_'+k,{...r,accountId:t.accountId,asset:t.asset,currency:t.currency},t.id)}
  return out;
 }
 function cell(v){return {userEnteredValue:typeof v==='number'&&Number.isFinite(v)?{numberValue:v}:typeof v==='boolean'?{boolValue:v}:{stringValue:String(v??'')}}}
 return {collections,headers,tabs,textChunks,project,cell};
})();
if(typeof module!=='undefined')module.exports=SheetsModel;
