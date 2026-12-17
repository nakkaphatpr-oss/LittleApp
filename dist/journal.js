// One workspace and form for the whole trade lifecycle.
let journalContext={tradeId:null,planId:null};
const beforeJournalRender=render,beforeJournalSwitch=switchView,beforeJournalOpen=openEditor,beforeJournalValid=valid;
valid=function(d){return beforeJournalValid(d)&&JournalCore.validLinks(d)};
function journalRows(){return JournalCore.items(data).filter(i=>shown(i.record)&&tradeMatches(i.record)&&($('#filter').value==='all'||i.record.asset===$('#filter').value))}
function levelCell(i,size,key){
  const r=i.record,price=i.plan?.[key]??r[key==='target'?'quickTP':'quickSL'];
  if(!Number.isFinite(price)||price<=0)return '—';
  const plan=i.kind==='plan';
  const amount=plan&&!size.quantity?null:FuturesCore.scenario(plan?{...r,quantity:size.quantity,exit:null}:r,price);
  const unit=r.asset==='BTCUSDT'?'USDT':'USD';
  const label=plan?'ตามแผน':r.exit!==null?'สมมติทั้งไม้':r.closes?.length?'ส่วนที่เหลือ':'ประมาณ';
  return price.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:8})+' '+unit+
   (amount===null?'':'<br><small>'+label+'</small> '+signed(amount)+' '+JournalCore.unit(r.asset));
}
function refreshHolding(){
 if(document.hidden||view!=='journal')return;
 const trades=new Map(data.trades.map(t=>[t.id,t]));
 for(const el of $('[data-holding]')){
  const trade=trades.get(el.dataset.holding);
  if(trade)el.textContent=FuturesCore.holding(trade);
 }
}
setInterval(refreshHolding,30000);
document.addEventListener('visibilitychange',refreshHolding);
function renderJournal(){
  const rows=journalRows(),closed=rows.filter(i=>i.status==='ปิดแล้ว'),profit=rows.filter(i=>i.kind==='trade').reduce((s,i)=>s+(pnl(i.record)||0),0);
  $('#stats').innerHTML=stat('รอเข้า',rows.filter(i=>i.status==='รอเข้า').length,'รายการ','ยังไม่นับเป็นการเทรดจริง','◎')+stat('เปิดอยู่',rows.filter(i=>i.status==='เปิดอยู่').length,'รายการ','ยืนยันการเปิดสถานะแล้ว','⇄')+stat('ปิดแล้ว',closed.length,'รายการ','บันทึกราคาออกแล้ว','✓')+stat('กำไรสุทธิ',money(profit),currency,'รวมไม้ปิดและ Funding/Swap รายวัน','↗');
  if(typeof QuoteUI!=='undefined')$('#stats').innerHTML+=QuoteUI.summary(rows);
  const wanted=$('#journal-status').value;
  const visible=rows.filter(i=>wanted==='ทั้งหมด'||i.status===wanted);
  $('#records').innerHTML=visible.length?gridTable(['สถานะ / สินทรัพย์','พอร์ต / กลยุทธ์','แผนเข้า / SL / TP','เข้า → ออกจริง','จำนวนจริง / ตามแผน','ราคาปัจจุบันอ้างอิง','กำไร/ขาดทุนค้างอยู่','ผลรับรู้แล้ว','ผลเป็น R','TP · ราคา / ผลโดยประมาณ','SL · ราคา / ผลโดยประมาณ','ระยะเวลาถือ',''],visible.map(i=>{
    const r=i.record,p=i.plan,size=p?LittleCore.sizing(p):null,priceUnit=r.asset==='BTCUSDT'?'USDT':'USD';
    return `<tr><td><span class="tag">${i.status}${r.exit===null&&r.closes?.length?' · ปิดบางส่วน':''}</span><br><b>${esc(r.asset)} · ${esc(r.side)}</b><br><small>${esc(r.date)}</small>${i.kind==='plan'&&r.status==='เข้าแล้ว'?'<br><small>แผนเดิมระบุเข้าแล้ว · ยังไม่เชื่อมผลจริง</small>':''}</td><td>${meta(r)}</td><td>${p?`${money(p.entry,priceUnit)} / ${money(p.stop,priceUnit)} / ${money(p.target,priceUnit)}<br><small>R:R ตามราคา 1 : ${money(LittleCore.rewardRisk(p),'USD')}</small>`:'ยังไม่มีแผน'}</td><td>${i.kind==='trade'?`${money(r.baseOpen&&r.exit===null?FuturesCore.replay(r).entry:r.entry,priceUnit)}${r.baseOpen&&r.exit===null?'<br><small>เฉลี่ยส่วนที่เหลือ</small>':''} → ${r.exit===null?'—':money(r.exit,priceUnit)}`:'ยังไม่เปิดจริง'}</td><td>${i.kind==='trade'?(r.closes?.length?qty(FuturesCore.remaining(r))+' เหลือ / '+qty(r.quantity)+' เปิด':qty(r.quantity)):'—'} / ${size?qty(size.quantity):'—'}<br><small>${i.kind==='trade'?'ตัวคูณจริง '+qty(r.multiplier):''}</small></td><td>${typeof QuoteUI!=='undefined'&&['รอเข้า','เปิดอยู่'].includes(i.status)?QuoteUI.cell(r):'—'}</td><td>${typeof QuoteUI!=='undefined'&&i.status==='เปิดอยู่'?QuoteUI.pnlCell(r):'—'}</td><td>${i.kind==='trade'&&pnl(r)!==null?signed(pnl(r)):'—'}</td><td>${i.kind==='trade'&&pnl(r)!==null&&Number.isFinite(r.initialRisk)&&r.initialRisk>0?money(pnl(r)/r.initialRisk,'USD')+' R':'—'}</td><td>${levelCell(i,size,'target')}</td><td>${levelCell(i,size,'stop')}</td><td>${i.kind==='trade'?'<span data-holding="'+esc(r.id)+'">'+FuturesCore.holding(r)+'</span>':'—'}</td><td><button class="row-action" data-journal-kind="${i.kind}" data-journal-id="${esc(i.id)}">${i.status==='รอเข้า'?'ดูแผน / เปิดจริง':i.status==='เปิดอยู่'?'แก้ไข / ปิดรายการ':'ดู / แก้ไข'}</button><button class="row-action" data-journal-delete="${i.kind}" data-id="${esc(i.id)}">ลบ</button></td></tr>`;
  })):'<div class="empty">ยังไม่มีรายการในสถานะและตัวกรองนี้</div>';
  $$('[data-journal-kind]').forEach(b=>b.onclick=()=>openJournal(b.dataset.journalKind,b.dataset.journalId));
  $$('[data-journal-delete]').forEach(b=>b.onclick=async()=>{
    if(!featureAllowed())return;
    const actual=b.dataset.journalDelete==='trade',r=(actual?data.trades:listOf('plans')).find(r=>r.id===b.dataset.id);
    if(!r||!confirm(actual&&r.planId?'ลบรายการจริงพร้อมแผนที่เชื่อมด้วยหรือไม่?':'ลบรายการนี้หรือไม่?'))return;
    const next=actual?{...data,trades:data.trades.filter(t=>t.id!==r.id),plans:listOf('plans').filter(p=>p.id!==r.planId)}:{...data,plans:listOf('plans').filter(p=>p.id!==r.id)};
    if(await save(next))toast('ลบรายการแล้ว');
  });
}
render=function(){
  beforeJournalRender();
  $('#journal-status-label').hidden=view!=='journal';
  if(view==='journal'){
    $('#table-title').textContent='วางแผน เปิดสถานะ และบันทึกผล';
    $('#table-subtitle').textContent='TP / SL คำนวณก่อนค่าธรรมเนียมและ Funding · ไม้เปิดใช้จำนวนคงเหลือ ไม้ปิดจำลองจากราคาเข้าเฉลี่ยทั้งไม้';renderJournal();
  }
};
switchView=function(v){beforeJournalSwitch(v==='plans'?'journal':v);if(view==='journal'){$('#page-title').textContent='แผนและผลเทรด อยู่ในรายการเดียว';$('#page-subtitle').textContent='วางแผน → เปิดจริง → ปิดรายการ';$('#add').textContent='＋ เพิ่มรายการ'}};
openEditor=function(id){if(['overview','journal','plans'].includes(view))openJournal('trade',id);else beforeJournalOpen(id)};
function planInputs(p={}){
  return field('วันที่วางแผน','planDate','date',p.date||date(),'required')+numeric('ราคาเข้าตามแผน','planEntry',p.entry||'',1e-10)+numeric('Stop Loss','stop',p.stop||'',1e-10)+numeric('Take Profit','target',p.target||'',1e-10)+'<div id="journal-rr" class="plan-result" style="grid-column:1/-1" role="status" aria-live="polite"></div>'+numeric('ตัวคูณตามแผน (Inverse: USD/สัญญา)','planMultiplier',p.multiplier||1,1e-10)+numeric('วงเงินขาดทุนสูงสุด รวมค่าเผื่อ','risk',p.risk||'',1e-10)+numeric('ค่าเผื่อค่าธรรมเนียม / Slippage','feeReserve',p.feeReserve||0)+numeric('ขั้นจำนวน เช่น 0.01 หรือ 1','step',p.step||.01,1e-10);
}
function fillLinkedPlan(p){
  const f=$('#journal-form');
  for(const [k,v] of Object.entries({planDate:p.date,planEntry:p.entry,stop:p.stop,target:p.target,planMultiplier:p.multiplier,risk:p.risk,feeReserve:p.feeReserve,step:p.step,planNote:p.note}))f.elements[k].value=v;
  $('#journal-planning').checked=true;updateJournalForm();
}
function openJournal(kind,id){
  if(!featureAllowed())return;
  const t=kind==='trade'&&id?data.trades.find(t=>t.id===id):null;
  const p=kind==='plan'&&id?listOf('plans').find(p=>p.id===id):listOf('plans').find(p=>p.id===t?.planId);
  if(id&&!t&&!p)return;
  journalContext={tradeId:t?.id||null,planId:p?.id||null};
  const r=t||p||{},state=t?(t.exit===null?'เปิดอยู่':'ปิดแล้ว'):p?.status==='ยกเลิก'?'ยกเลิก':'รอเข้า';
  const available=listOf('plans').filter(p=>!data.trades.some(t=>t.planId===p.id));
  $('#journal-fields').innerHTML=commonFields(r)+options('สถานะ','state',t?['เปิดอยู่','ปิดแล้ว']:['รอเข้า','เปิดอยู่','ปิดแล้ว','ยกเลิก'],state)+options('สัญญา','asset',['XAUUSD','BTCUSDT','BTCUSD'],r.asset||(currency==='BTC'?'BTCUSD':currency==='USDT'?'BTCUSDT':'XAUUSD'))+options('ทิศทาง','side',['Long','Short'],r.side||'Long');
  if(typeof QuoteCore!=='undefined')$('#journal-fields').innerHTML+=options('แหล่งราคาประเมิน (ต้องตรงประเภทสัญญา)','quoteFeed',[['none','ไม่ใช้ราคาออนไลน์'],...Object.entries(QuoteCore.feeds).filter(([id,f])=>f.asset).map(([id,f])=>[id,f.label])],r.quoteFeed??QuoteCore.defaultFeed(r.asset||(currency==='BTC'?'BTCUSD':currency==='USDT'?'BTCUSDT':'XAUUSD')));
  $('#journal-link').innerHTML=t&&!p?options('เชื่อมแผนเดิมที่เคยกรอกแยกไว้ (ถ้ามี)','linkId',[['','ไม่เชื่อมแผนเดิม'],...available.map(p=>[p.id,p.date+' · '+p.asset+' '+p.side+' · '+accountName(p.accountId)])],''):'';
  $('#journal-planning').checked=!!p||!t;
  $('#journal-plan-fields').innerHTML=planInputs(p||{asset:r.asset,entry:t?.entry,target:t?.quickTP,stop:t?.quickSL,multiplier:t?.multiplier});
  $('#journal-plan-note').innerHTML=textarea('เหตุผลและแผนรับมือ','planNote',p?.note||'');
  $('#journal-actual-fields').innerHTML=field('วันที่เปิดจริง','date','date',t?.date||date(),'required')+field('เวลาเปิด (ไทย ถ้าทราบ)','openTime','time',t?.openTime||'')+numeric('ราคาเข้าจริง','entry',t?.entry||p?.entry||'',1e-10)+numeric('จำนวนที่เปิดจริง','quantity',t?.quantity||'',1e-10)+numeric('ตัวคูณจริง (ไม่ใช่ Leverage)','multiplier',t?.multiplier||p?.multiplier||1,1e-10)+numeric('ค่าธรรมเนียมจริงรวม','fee',t?.fee||0)+field('ราคา TP (ถ้ามี)','quickTP','number',t?.quickTP??'','step="any" min="0"')+field('ราคา SL (ถ้ามี)','quickSL','number',t?.quickSL??'','step="any" min="0"');
  $('#journal-close-fields').innerHTML=numeric('ราคาออกจริง','exit',t?.exit||'',1e-10)+field('วันที่ปิดจริง','closeDate','date',(t&&t.exit!==null?t.closeDate:date()),'required')+(t?.closes?.length?'':field('เวลาปิด (ไทย ถ้าทราบ)','closeTime','time',t?.closeTime||''));
  $('#journal-note').innerHTML=`<details ${t?.funding?'open':''}><summary>Funding (ถ้ามี)</summary>${field('Funding สะสม: จ่ายเป็นบวก / ได้รับเป็นลบ','funding','number',t?.funding||0,'step="any"')}<p>ใช้สกุลเงินผลกำไรของสัญญา · กรอกยอดสุทธิสะสม ไม่รวมซ้ำในค่าธรรมเนียม · รับรู้ในรายงานเมื่อปิดรายการ</p></details>`+textarea('บันทึกผลจริง','note',t?.note||'');
  $('#journal-error').textContent='';
  bindJournalImage(t,p);
  if($('#journal-form').elements.linkId)$('#journal-form').elements.linkId.onchange=e=>{const p=listOf('plans').find(p=>p.id===e.target.value);JournalImage.base(t?.chartBefore||p?.chartBefore);if(p)fillLinkedPlan(p);else updateJournalForm()};
  updateJournalForm();$('#journal-dialog').showModal();
}
function journalValues(){const f=Object.fromEntries(new FormData($('#journal-form')));f.planning=$('#journal-planning').checked;return f}
function journalSizing(f){return LittleCore.sizing({asset:f.asset,side:f.side,entry:Number(f.planEntry),stop:Number(f.stop),target:Number(f.target),multiplier:Number(f.planMultiplier),risk:Number(f.risk),feeReserve:Number(f.feeReserve),step:Number(f.step)})}
function updateJournalForm(){
  const form=$('#journal-form'),state=form.elements.state.value,actual=['เปิดอยู่','ปิดแล้ว'].includes(state),linked=journalContext.planId||form.elements.linkId?.value;
  const fixed=JournalCore.fixedMultiplier(data,form.elements.accountId.value,form.elements.asset.value);
  for(const name of ['planMultiplier','multiplier']){
    const input=form.elements[name];
    if(fixed!==null){
      if(!input.readOnly)input.dataset.manualMultiplier=input.dataset.visited?input.value:'1';
      input.value=String(fixed);input.readOnly=true;input.title='Exness XAUUSD: 100 หน่วยต่อ Lot อัตโนมัติ';
    }else{
      if(input.readOnly)input.value=input.dataset.manualMultiplier||'1';
      input.readOnly=false;input.title='';
    }
    input.dataset.visited='true';
  }
  if(typeof QuoteCore!=='undefined'){
    const asset=form.elements.asset.value,select=form.elements.quoteFeed;
    if(select&&select.dataset.asset!==asset){
      const current=select.dataset.asset?QuoteCore.defaultFeed(asset):select.value;
      const id=asset==='XAUUSD'?'gold':asset==='BTCUSDT'?'futures':'inverse';
      select.innerHTML=`<option value="none">ไม่ใช้ราคาออนไลน์</option><option value="${id}">${esc(QuoteCore.feeds[id].label)}${asset==='BTCUSD'?' · ยืนยันว่าถือสัญญานี้':''}</option>`;
      select.value=['none',id].includes(current)?current:QuoteCore.defaultFeed(asset);select.dataset.asset=asset;
    }
  }
  if(!actual||linked)$('#journal-planning').checked=true;
  $('#journal-planning').disabled=!actual||!!linked;
  $('#journal-plan').disabled=!$('#journal-planning').checked;$('#journal-plan').hidden=!$('#journal-planning').checked;
  for(const k of ['quickTP','quickSL']){
    const input=form.elements[k];
    input.disabled=input.closest('label').hidden=$('#journal-planning').checked;
  }
  $('#journal-actual').disabled=!actual;$('#journal-actual').hidden=!actual;
  $('#journal-closed').disabled=state!=='ปิดแล้ว';$('#journal-closed').hidden=state!=='ปิดแล้ว';
  $('#apply-size').hidden=!actual;
  const unit=JournalCore.unit(form.elements.asset.value);
  $('#journal-units').textContent='วงเงินขาดทุน ค่าเผื่อ และค่าธรรมเนียมจริงใช้ '+unit+' · ราคาใช้ '+(form.elements.asset.value==='BTCUSDT'?'USDT':'USD')+' · ตัวคูณต้องตรงกับสัญญาของโบรกเกอร์';
  if(fixed!==null)$('#journal-units').textContent+=' · Exness XAUUSD ใช้ตัวคูณ 100 อัตโนมัติทั้งแผนและรายการจริง';
  const values=journalValues();
  try{const rr=LittleCore.rewardRisk({asset:values.asset,side:values.side,entry:Number(values.planEntry),stop:Number(values.stop),target:Number(values.target)});$('#journal-rr').textContent=`R:R ตามราคา 1 : ${money(rr,'USD')} · เสี่ยง 1 เพื่อเป้ากำไร ${money(rr,'USD')} · ก่อนค่าธรรมเนียม${values.asset==='BTCUSD'?' · คำนวณผลเป็น BTC (Inverse)':''}`}catch(e){$('#journal-rr').textContent=e.message}
  try{const s=journalSizing(values);$('#journal-estimate').textContent=`ตามแผน: จำนวน ${qty(s.quantity)} · ขาดทุนประมาณ ${money(s.riskUsed,s.currency)} ${s.currency} · เป้ากำไร ${money(s.expected,s.currency)} ${s.currency} · R:R หลังค่าเผื่อ 1 : ${money(s.rr,'USD')}`;$('#apply-size').disabled=s.quantity<=0}catch(e){$('#journal-estimate').textContent=e.message;$('#apply-size').disabled=true}
}
$('#journal-form').oninput=updateJournalForm;
$('#journal-form').onchange=updateJournalForm;
$('#apply-size').onclick=()=>{try{const s=journalSizing(journalValues());$('#journal-form').elements.quantity.value=String(Number(s.quantity.toFixed(12)));toast('ใส่จำนวนตามแผนแล้ว ตรวจให้ตรงกับจำนวนที่เปิดจริง')}catch{}};
$('#journal-dialog').addEventListener('cancel',e=>{if($('#journal-form').inert)e.preventDefault()});
$('#journal-close').onclick=()=>$('#journal-dialog').close();
$('#journal-status').onchange=render;
$('#journal-form').onsubmit=async e=>{
  e.preventDefault();if(!featureAllowed())return;
  try{
    if(JournalImage.busy())throw Error('รอเตรียมภาพให้เสร็จก่อน');
    const revision=cloudRevision,values=journalValues();
    const next=JournalCore.build(data,values,journalContext,()=>crypto.randomUUID());
    if(!valid(next))throw Error('ตรวจพอร์ต วันที่ และข้อมูลตัวเลขให้ครบ');
    $('#journal-form').inert=true;
    await attachJournalImage(next,values,journalContext);
    if(revision!==cloudRevision)throw Error('ข้อมูลเปลี่ยนระหว่างอัปโหลด กรุณาโหลดข้อมูลล่าสุด');
    if(await save(next)){$('#journal-dialog').close();toast('บันทึกรายการแล้ว')}else $('#journal-error').textContent='ยังยืนยันการบันทึกไม่ได้ ตรวจสถานะการเชื่อมต่อด้านบน';
  }catch(error){$('#journal-error').textContent=error.message}finally{$('#journal-form').inert=false}
};
render();
