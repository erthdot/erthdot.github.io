
'use strict';
(() => {
  const amount = s => {
    const m=/^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(s).trim());
    return m ? Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')) : NaN;
  };
  const money = cents => 'ZMW '+(cents/100).toLocaleString('en-ZM',{minimumFractionDigits:2,maximumFractionDigits:2});
  const validLine = l => typeof l.description==='string' && l.description.trim() && l.description.length<=150 &&
    Number.isSafeInteger(l.quantity) && l.quantity>=1 && l.quantity<=999 &&
    Number.isSafeInteger(l.unitCents) && l.unitCents>=0 && l.unitCents<=9999999999;
  const total = lines => lines.reduce((sum,l)=>sum+(l.quantity*l.unitCents),0);
  const quoteNo = id => 'Q-'+id.slice(0,8).toUpperCase();
  const share = (q,id) => [
    'Erthdot | Quotation '+quoteNo(id),'Client: '+q.client,'Service: '+q.service,
    ...(q.validUntil ? ['Valid until: '+q.validUntil] : []),'',
    ...q.items.map(l=>l.description+' × '+l.quantity+' @ '+money(l.unitCents)+' = '+money(l.quantity*l.unitCents)),
    '', 'Quoted total: '+money(total(q.items)), ...(q.notes?['','Notes: '+q.notes]:[]),'','Payment terms: 50% deposit required before work commences ('+money(Math.ceil(total(q.items)/2))+').','Airtel Money: +260 971 009 632'
  ].join('\n');
  function validate(q) {
    return (q.client.length>=1 && q.client.length<=120 && q.service.length>=1 && q.service.length<=120 &&
      (!q.validUntil || /^\d{4}-\d{2}-\d{2}$/.test(q.validUntil)) && ['draft','ready'].includes(q.status) &&
      q.notes.length<=1500 && q.items.length>=1 && q.items.length<=20 && q.items.every(validLine));
  }
  if (typeof module==='object' && module.exports) { module.exports={amount,validate,total,share}; return; }

  const $=id=>document.getElementById(id);
  const editor=$('qEditor'), lines=$('qLines'), message=$('qFeedback'), listing=$('qList');
  let db, api, current=null, saved=null, busy=false, dirty=false, listGeneration=0;
  function element(tag,content){const e=document.createElement(tag); if(content!==undefined)e.textContent=content; return e;}
  function note(s,focus=false){message.textContent=s; if(focus)message.focus();}
  function buttons(){
    $('qSave').disabled=busy; $('qClose').disabled=busy; $('qNew').disabled=busy;
    $('qAddLine').disabled=busy||lines.children.length>=20;
    $('qPreviewPdf').disabled=busy||dirty||!saved||!window.quotePDF;
    $('qCopy').disabled=busy||dirty||!saved||saved.status!=='ready';
    for(const control of editor.querySelectorAll('input,textarea,select,[data-q-remove]'))control.disabled=busy;
    if(!busy && lines.children.length===1) lines.querySelector('[data-q-remove]').disabled=true;
  }
  function read(){
    return {client:$('qClient').value.trim(),service:$('qService').value.trim(),validUntil:$('qValid').value,
      status:$('qStatus').value,notes:$('qNotes').value.trim(),items:[...lines.children].map(row=>{
        const [d,qty,unit]=row.querySelectorAll('input');
        return {description:d.value.trim(),quantity:Number(qty.value),unitCents:amount(unit.value)};
      })};
  }
  function refreshTotal(){const items=read().items; $('qTotal').textContent=items.every(l=>Number.isSafeInteger(l.quantity)&&l.quantity>=1&&l.quantity<=999&&Number.isFinite(l.unitCents))?money(total(items)):'Check quantities and prices';}
  function changed(){dirty=true;refreshTotal();buttons();note('Unsaved changes.');}
  function addLine(l={description:'',quantity:1,unitCents:0}){
    if(lines.children.length>=20) return;
    const row=element('div');row.className='quote-line';
    for(const [label,value,type] of [['Description',l.description,'text'],['Quantity',l.quantity,'number'],['Unit price (K)',(l.unitCents/100).toFixed(2),'text']]){
      const wrap=element('label',label), input=element('input');input.className='form-input';input.type=type;input.value=value;input.required=true;
      if(type==='number'){input.min='1';input.max='999';input.step='1';}
      else if(label==='Description')input.maxLength=150;
      else {input.inputMode='decimal';input.maxLength=11;}
      wrap.append(input);row.append(wrap);
    }
    const remove=element('button','Remove line');remove.type='button';remove.className='btn-sm btn-outline';remove.dataset.qRemove='true';
    remove.onclick=()=>{if(lines.children.length>1){row.remove();changed();}};
    row.append(remove);lines.append(row);
  }
  function canReplace(){return !busy && (!dirty || confirm('Discard unsaved changes to this quotation?'));}
  function load(quote,id){
    current=id?{id,revision:quote.revision}:null;saved=id?quote:null;dirty=false;editor.hidden=false;
    $('qEditorTitle').textContent=id?'Edit '+quoteNo(id):'New quotation';
    $('qClient').value=quote.client||'';$('qService').value=quote.service||'';
    $('qValid').value=quote.validUntil||'';$('qStatus').value=quote.status||'draft';$('qNotes').value=quote.notes||'';
    lines.replaceChildren();for(const l of quote.items||[undefined])addLine(l);
    refreshTotal();buttons();note(id?(quote.status==='ready'?'Saved quotation. Preview or download the PDF. Nothing has been sent.':'Saved draft. Preview or download a PDF marked Draft.'):'Nothing has been sent.');
    $('qClient').focus();
  }
  function newDraft(p={}){if(!db||busy)return; load(p,null);}
  async function list(){
    if(!db||!api)return;
    const generation=++listGeneration;window.studioActivity?.setQuotes([],'loading');
    $('qListStatus').textContent='Loading saved quotations…';listing.replaceChildren();
    try {
      const {collection,query,orderBy,limit,getDocsFromServer}=api;
      const snap=await getDocsFromServer(query(collection(db,'quotations'),orderBy('updatedAt','desc'),limit(100)));
      if(generation!==listGeneration)return;
      const activityQuotes=[];let count=0;
      for(const item of snap.docs){
        const q=item.data(); if(q.schema!==1 || !Number.isSafeInteger(q.revision) || !Array.isArray(q.items))continue;
        activityQuotes.push({status:q.status,updatedAt:q.updatedAt});count++;
        const row=element('li'), txt=element('span',quoteNo(item.id)+' · '+q.client+' · '+q.service+' · '+money(total(q.items))+' · '+(q.status==='ready'?'Ready to share':'Draft'));
        const open=element('button','Open');open.type='button';open.className='btn-sm btn-outline';open.setAttribute('aria-label','Open '+quoteNo(item.id));open.onclick=()=>{if(canReplace())load(q,item.id);};row.append(txt,open);listing.append(row);
      }
      $('qListStatus').textContent=count?(count===100?'Showing 100 most recently updated quotations.':'Saved quotations: '+count):'No quotations yet. Start with New quotation.';
      window.studioActivity?.setQuotes(activityQuotes,'ready');
    } catch {if(generation===listGeneration){$('qListStatus').textContent='Could not load quotations. Try Refresh.';window.studioActivity?.setQuotes([],'error');}}
  }
  editor.addEventListener('input',changed);
  $('qNew').onclick=()=>{if(canReplace())newDraft();};
  $('qRefresh').onclick=list;
  $('qAddLine').onclick=()=>{addLine();changed();lines.lastElementChild?.querySelector('input')?.focus();};
  $('qClose').onclick=()=>{if(!canReplace())return;editor.hidden=true;dirty=false;current=null;saved=null;lines.replaceChildren();$('qNew').focus();};
  $('qPreviewPdf').onclick=()=>{if(saved&&current&&!dirty&&!busy)void window.quotePDF.preview(saved,current.id);};
  $('qCopy').onclick=async()=>{if(!saved||!current||dirty||busy||saved.status!=='ready')return;
    try{await navigator.clipboard.writeText(share(saved,current.id));note('Copied. Review the text before sending it yourself.');}
    catch{note('Could not copy. Check browser clipboard permissions and try again.',true);}
  };
  editor.addEventListener('submit',async event=>{
    event.preventDefault(); if(!api||!db||busy)return;
    const q=read();if(!validate(q)){note('Enter a client, a service and 1–20 complete line items. Use whole quantities and prices to two decimal places.',true);return;}
    const {collection,doc,runTransaction}=api;
    busy=true;buttons();note('Saving…');
    try {
      const ref=current?doc(db,'quotations',current.id):doc(collection(db,'quotations'));
      const expected=current?.revision ?? 0;
      const record=await runTransaction(db,async txn=>{
        const before=await txn.get(ref);
        if((before.exists()?before.data().revision:0)!==expected || (before.exists()!==Boolean(current)))throw Error('quote-conflict');
        const now=new Date().toISOString();
        const value={...q,schema:1,currency:'ZMW',revision:expected+1,createdAt:before.exists()?before.data().createdAt:now,updatedAt:now};
        if(before.exists()&&before.data().billing)value.billing=before.data().billing;
        txn.set(ref,value); return value;
      });
      void window.studioActivityLog?.record(expected===0?'quote_created':'quote_updated');
      current={id:ref.id,revision:record.revision};saved=record;dirty=false;
      $('qEditorTitle').textContent='Edit '+quoteNo(ref.id);
      note(record.status==='ready'?'Quotation saved. Preview or download the PDF. Nothing has been sent.':'Draft saved. Preview or download a PDF marked Draft.');
      void list();
    } catch(error) {
      note(error.message==='quote-conflict'?'This quote changed in another session. Your edits are still here. Copy your edits before reopening the latest saved version.':'Quotation was not saved. Your edits are still here. Check your connection and try again.',true);
    } finally {busy=false;buttons();}
  });
  window.quoteDesk={open(database,helpers){if(!database||!helpers)return;db=database;api=helpers;void list();},newDraft,canReplace};
})();

