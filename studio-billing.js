'use strict';
(function(root){
 const str=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
 const money=n=>'K'+(n/100).toLocaleString('en-ZM',{minimumFractionDigits:2,maximumFractionDigits:2});
 const amount=s=>/^\d{1,8}(\.\d{1,2})?$/.test(String(s).trim())?Math.round(Number(s)*100):NaN;
 const total=lines=>lines.reduce((n,l)=>n+l.quantity*l.unitCents,0);
 const days=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s+'T12:00:00Z').getTime())&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
 const nowDate=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lusaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
 function validQuote(q){return q?.schema===1&&q.status==='ready'&&Number.isSafeInteger(q.revision)&&str(q.client,120)===q.client&&q.client.length>0&&str(q.service,160)===q.service&&q.service.length>0&&Array.isArray(q.items)&&q.items.length>0&&q.items.length<=20&&q.items.every(i=>str(i.description,150)===i.description&&i.description.length>0&&Number.isSafeInteger(i.quantity)&&i.quantity>0&&i.quantity<=999&&Number.isSafeInteger(i.unitCents)&&i.unitCents>=0)&&Number.isSafeInteger(total(q.items))&&total(q.items)>0;}
 function invoiceDraft(q,id,dueDate,smartRef='',createdAt=new Date().toISOString()){
  if(!validQuote(q)||!days(dueDate)||dueDate<createdAt.slice(0,10)||!/^[A-Za-z0-9_-]{1,100}$/.test(id))throw Error('Use a saved Ready quotation and valid due date.');
  const lines=q.items.map(({description,quantity,unitCents})=>({description,quantity,unitCents}));
  return {schema:1,invoice:{id:'DRAFT-Q-'+id.toUpperCase(),client:q.client,service:q.service,items:lines,totalMinor:total(lines),quoteRevision:q.revision,quoteId:id,createdAt,dueDate,smartRef:str(smartRef,100),notes:str(q.notes,1500)},payments:[]};
 }
 const paid=b=>(b?.payments||[]).reduce((n,p)=>n+p.amountMinor,0);
 function addPayment(b,p,today=nowDate()){
  if(!b?.invoice||!Array.isArray(b.payments)||b.payments.length>=100)throw Error('Open a valid invoice draft first.');
  if(!days(p.date)||p.date>today||!Number.isSafeInteger(p.amountMinor)||p.amountMinor<=0||p.amountMinor>b.invoice.totalMinor-paid(b))throw Error('Check the date and amount; payment cannot exceed the balance.');
  if(!['Mobile money','Bank transfer','Cash','Other'].includes(p.method)||!str(p.reference,120)||!/^[A-Za-z0-9-]{8,100}$/.test(p.id))throw Error('Enter the payment method and reference.');
  if(b.payments.some(x=>x.id===p.id))return b;
  if(b.payments.some(x=>x.reference.toLowerCase()===p.reference.trim().toLowerCase()&&x.amountMinor===p.amountMinor&&x.date===p.date))throw Error('A matching payment already exists. Check the records first.');
  return {...b,payments:[...b.payments,{id:p.id,date:p.date,amountMinor:p.amountMinor,method:p.method,reference:str(p.reference,120),officialRef:str(p.officialRef,100),recordedAt:p.recordedAt}]};
 }
 const core={money,amount,total,validQuote,invoiceDraft,paid,addPayment,days};
 if(typeof module==='object'&&module.exports){module.exports=core;return;}
 let db,api,currentId=null,current=null,busy=false,generation=0,initialized=false;
 const el=(t,txt)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;return e;},$=id=>document.getElementById(id);
 const say=t=>{$('billStatus').textContent=t;};
 function busyState(v){busy=v;for(const e of $('billWorkspace').querySelectorAll('button,input,select'))e.disabled=v;}
 function field(parent,label,value){const p=el('p');p.append(el('strong',label+': '),document.createTextNode(value));parent.append(p);}
 function render(){const b=current?.billing,box=$('billSummary'),history=$('billPayments');box.replaceChildren();history.replaceChildren();$('billDraftButton').hidden=!current||!validQuote(current)||!!b?.payments?.length;$('billInvoicePdf').hidden=!b?.invoice;$('billPaymentForm').hidden=!b?.invoice||paid(b)>=b.invoice.totalMinor;$('billDetails').hidden=!current;
  if(!current){say('Choose a saved Ready quotation to start.');return;}
  field(box,'Client',current.client);field(box,'Service',current.service);
  if(!b?.invoice){field(box,'Quoted total',money(total(current.items)));say('Create an invoice draft from this quotation.');return;}
  field(box,'Invoice draft',b.invoice.id);field(box,'Due date',b.invoice.dueDate);field(box,'Draft total',money(b.invoice.totalMinor));field(box,'Recorded payments',money(paid(b)));field(box,'Remaining balance',money(b.invoice.totalMinor-paid(b)));if(b.invoice.smartRef)field(box,'Official ZRA reference',b.invoice.smartRef);
  $('billDue').value=b.invoice.dueDate;$('billSmartRef').value=b.invoice.smartRef||'';
  if(!b.payments.length) history.append(el('p','No received payments recorded.'));
  for(const p of b.payments){const row=el('article');row.className='panel';row.style.padding='12px';field(row,'Payment',money(p.amountMinor));field(row,'Received',p.date);field(row,'Method',p.method);field(row,'Reference',p.reference);if(p.officialRef)field(row,'Official fiscal receipt reference',p.officialRef);const btn=el('button','Download branded payment acknowledgement');btn.type='button';btn.className='btn-sm btn-outline';btn.onclick=()=>{void download('payment',p.id)};row.append(btn);history.append(row);}
  say(b.invoice.quoteRevision===current.revision?'Invoice and payments saved to your shared records.':'The quotation was revised. This existing invoice draft retains its original amounts.');
 }
 async function reload(){if(busy)return;const n=++generation;try{const snap=await api.getDocsFromServer(api.query(api.collection(db,'quotations'),api.orderBy('updatedAt','desc'),api.limit(100)));if(n!==generation)return;const sel=$('billQuote');sel.replaceChildren(new Option('— Select a saved quotation —',''));snap.docs.forEach(d=>{const q=d.data();if(validQuote(q)||q.billing?.invoice)sel.add(new Option(q.client+' · '+q.service+' · '+money(total(q.items)),d.id));});if([...sel.options].some(o=>o.value===currentId)){sel.value=currentId;await open(currentId);}else{currentId=null;current=null;render();}}catch{current=null;render();say('Could not load billing records. Try Refresh.');}}
 async function open(id){const n=++generation,changed=id!==currentId;currentId=id;current=null;if(changed){$('billPaymentForm').reset();$('billPaidDate').value=nowDate();$('billDue').value=nowDate();$('billSmartRef').value='';}render();if(!id){return;}say('Loading billing record…');try{const snap=await api.getDocFromServer(api.doc(db,'quotations',id));if(n===generation&&snap.exists()){current=snap.data();render();}}catch{say('Could not load this quotation.');}}
 async function draft(){if(busy||!currentId||!current)return;const due=$('billDue').value,ref=$('billSmartRef').value,id=currentId;try{invoiceDraft(current,id,due,ref);}catch(e){say(e.message);return;}if(current.billing?.invoice&&!confirm('Replace the unpaid invoice draft with the current saved quotation?'))return;
 busyState(true);try{const wasInvoice=await api.runTransaction(db,async tx=>{const doc=api.doc(db,'quotations',id),snap=await tx.get(doc);if(!snap.exists())throw Error('Quotation not found.');const q=snap.data();if(q.billing?.payments?.length)throw Error('This invoice already has payments; keep its amount unchanged.');if(q.revision!==current.revision)throw Error('Quotation changed. Refresh and review it first.');tx.update(doc,{billing:invoiceDraft(q,id,due,ref)});return !!q.billing?.invoice;});void root.studioActivityLog?.record(wasInvoice?'invoice_updated':'invoice_created');await open(id);say('Invoice draft saved. It has not been issued or submitted to ZRA.');}catch(e){say(e.message||'Draft not saved.');}finally{busyState(false);}}
 async function record(event){event.preventDefault();if(busy||!current?.billing||!currentId)return;const id=currentId,p={id:'PAY-'+root.crypto.randomUUID(),date:$('billPaidDate').value,amountMinor:amount($('billAmount').value),method:$('billMethod').value,reference:$('billPaymentRef').value,officialRef:$('billOfficialReceipt').value,recordedAt:new Date().toISOString()};try{addPayment(current.billing,p);}catch(e){say(e.message);return;}
 if(!$('billConfirmed').checked){say('Confirm that this payment was actually received before recording it.');return;}
 busyState(true);try{const recorded=await api.runTransaction(db,async tx=>{const doc=api.doc(db,'quotations',id),snap=await tx.get(doc);const q=snap.data();if(!q?.billing)throw Error('Invoice draft missing.');if(q.billing.invoice.createdAt!==current.billing.invoice.createdAt||q.billing.invoice.totalMinor!==current.billing.invoice.totalMinor)throw Error('Invoice draft changed. Refresh before recording payment.');const updated=addPayment(q.billing,p);if(updated===q.billing)return false;tx.update(doc,{billing:updated});return true;});if(recorded)void root.studioActivityLog?.record('receipt_recorded');$('billPaymentForm').reset();$('billPaidDate').value=nowDate();await open(id);say('Payment recorded. Download its non-fiscal acknowledgement below.');}catch(e){say(e.message||'Payment not recorded.');}finally{busyState(false);}}
 async function download(kind,id){if(!current?.billing)return;try{const snap=await api.getDocFromServer(api.doc(db,'quotations',currentId));const b=snap.data()?.billing;if(!b?.invoice)throw Error('Missing invoice.');await root.studioBillingPDF.download(kind,b,id);}catch(e){say('Could not create the document. '+(e.message||'Try again.'));}}
 function start(database,methods){db=database;api=methods;if(!initialized){initialized=true;$('billQuote').onchange=()=>open($('billQuote').value);$('billRefresh').onclick=reload;$('billDraftButton').onclick=draft;$('billInvoicePdf').onclick=()=>download('invoice');$('billPaymentForm').addEventListener('submit',record);$('billPaidDate').value=nowDate();$('billDue').value=nowDate();}void reload();}
 root.studioBilling={open:start};
})(globalThis);
