'use strict';
(function(root){
const MAX=100000000, methods=['Mobile money','Bank transfer','Cash','Mukuru','Other'];
const str=(v,n,req=false)=>{if(typeof v!=='string'||v.trim().length>n||(req&&!v.trim()))throw Error('Check required details and character limits.');return v.trim();};
const amount=v=>/^\d{1,7}(\.\d{1,2})?$/.test(String(v).trim())?Math.round(Number(v)*100):NaN;
const money=v=>'K'+(v/100).toFixed(2);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
function today(){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lusaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(i=>[i.type,i.value]));return p.year+'-'+p.month+'-'+p.day;}
function normalize(v,now=today()){
 if(!['invoice','receipt'].includes(v.kind)||!day(v.documentDate)||v.documentDate>now)throw Error('Check the document/received date.');
 const common={schema:1,kind:v.kind,client:str(v.client,120,true),service:str(v.service,160,true),documentDate:v.documentDate,notes:str(v.notes||'',1500),officialRef:str(v.officialRef||'',100)};
 if(v.kind==='invoice'){
  if(!day(v.dueDate)||v.dueDate<v.documentDate||!Array.isArray(v.items)||v.items.length<1||v.items.length>10)throw Error('Enter a valid due date and 1–10 line items.');
  const items=v.items.map(i=>{const q=Number(i.quantity),u=amount(i.unit);if(!/^\d{1,3}$/.test(String(i.quantity))||!Number.isSafeInteger(q)||q<1||q>999||!Number.isSafeInteger(u)||u<0||u>MAX)throw Error('Invalid item price or quantity.');return {description:str(i.description,150,true),quantity:q,unitCents:u};});
  const totalMinor=items.reduce((n,i)=>n+i.quantity*i.unitCents,0);
  if(!Number.isSafeInteger(totalMinor)||totalMinor<1||totalMinor>MAX)throw Error('Invoice total must be positive and at most K1,000,000.');
  return {...common,dueDate:v.dueDate,items,totalMinor};
 }
 const amountMinor=amount(v.amount);
 if(v.confirmed!==true||!Number.isSafeInteger(amountMinor)||amountMinor<1||amountMinor>MAX||!methods.includes(v.method))throw Error('Confirm actual receipt, a valid payment method and amount.');
 return {...common,amountMinor,method:v.method,reference:str(v.reference,120,true),actualReceived:true};
}
function nextRecord(v,prior,revision,stamp){
 if(prior&&(prior.kind!=='invoice'||v.kind!=='invoice'||prior.revision!==revision))throw Error('Record changed or payment acknowledgement is immutable.');
 if(!prior&&revision!==null)throw Error('Record unavailable.');
 return {...v,revision:prior?prior.revision+1:1,createdAt:prior?prior.createdAt:stamp,updatedAt:stamp};
}
const displayRef=id=>id.startsWith('RCPT-')?'RCPT-'+id.slice(5,21).toUpperCase():id;
const canDiscard=(dirty,confirmFn)=>!dirty||confirmFn('Discard your unsaved standalone billing edits?');
function receiptKey(v){return JSON.stringify([v.client.toLowerCase(),v.documentDate,v.amountMinor,v.reference.toLowerCase()]);}
async function newId(v){if(v.kind==='invoice')return 'INV-'+root.crypto.randomUUID();const digest=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(receiptKey(v)));return 'RCPT-'+[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');}
if(typeof module==='object'&&module.exports){module.exports={normalize,nextRecord,receiptKey,displayRef,canDiscard,amount,day};return;}
let db,api,id=null,saved=null,reviewed=null,pendingId=null,busy=false,dirty=false,seq=0,session=0;
const $=x=>document.getElementById(x),e=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;},say=t=>{$('sbStatus').textContent=t;};
const formVal=x=>$(x).value;
function mode(){
 const rec=formVal('sbKind')==='receipt';
 for(const [name,off] of [['sbInvoice',rec],['sbReceipt',!rec]]){$(name).hidden=off;for(const n of $(name).querySelectorAll('input,select,button'))n.disabled=busy||off||saved?.kind==='receipt';}
 $('sbKind').disabled=busy||!!saved;$('sbReview').disabled=busy||saved?.kind==='receipt';$('sbSave').disabled=busy||!reviewed||saved?.kind==='receipt';$('sbDownload').disabled=busy||!saved||dirty;
}
function setBusy(v){busy=v;for(const n of $('standaloneBilling').querySelectorAll('input,textarea,button,select'))n.disabled=v;for(const n of $('sbForm').querySelectorAll('input,textarea,select,button'))n.disabled=v||saved?.kind==='receipt';mode();}
function invalidate(){reviewed=null;$('sbSave').disabled=true;}
function changed(){dirty=true;invalidate();$('sbDownload').disabled=true;}
function begin(kind){if(!busy&&canDiscard(dirty,root.confirm.bind(root)))newForm(kind);}
function add(item={}){
 const box=$('sbItems');if(box.children.length>=10)return;const row=e('div');row.className='quote-grid';
 for(const [key,label,value,max] of [['description','Description',item.description||'',150],['quantity','Quantity',item.quantity||1,3],['unit','Unit price (ZMW)',item.unitCents===undefined?'':(item.unitCents/100).toFixed(2),11]]){
  const l=e('label',label),input=e('input');input.className='form-input';input.dataset.field=key;input.value=value;input.maxLength=max;input.required=true;if(key!=='description')input.inputMode=key==='quantity'?'numeric':'decimal';l.append(input);row.append(l);
 }
 const remove=e('button','Remove item');remove.type='button';remove.className='btn-sm btn-outline';remove.onclick=()=>{if(!busy&&box.children.length>1){row.remove();changed();}};row.append(remove);box.append(row);invalidate();
}
function newForm(kind='invoice'){seq++;id=null;saved=null;reviewed=null;pendingId=null;$('sbList').value='';$('sbForm').reset();$('sbKind').value=kind;$('sbItems').replaceChildren();$('sbDate').value=today();$('sbDue').value=today();add();dirty=false;$('sbPreview').replaceChildren();setBusy(false);say('New '+(kind==='receipt'?'payment acknowledgement':'invoice draft')+'; review before saving.');}
function summary(v,key){
 const box=$('sbPreview');box.replaceChildren();const field=(label,val)=>{const p=e('p');p.append(e('strong',label+': '),document.createTextNode(val));box.append(p);};
 field(v.kind==='invoice'?'Invoice draft':'Payment acknowledgement',key?displayRef(key):'Unsaved review');field('Client',v.client);field('Service',v.service);field('Date',v.documentDate);
 if(v.kind==='invoice'){field('Due',v.dueDate);for(const i of v.items)field(i.description,i.quantity+' × '+money(i.unitCents));field('Draft total',money(v.totalMinor));}
 else{field('Amount actually received',money(v.amountMinor));field('Method',v.method);field('Reference',v.reference);}
 if(v.officialRef)field('Official reference',v.officialRef);if(v.notes)field('Notes',v.notes);
}
function fill(v,key){
 id=key;saved=v;reviewed=null;pendingId=null;$('sbForm').reset();$('sbItems').replaceChildren();for(const [k,x] of Object.entries({sbKind:'kind',sbClient:'client',sbService:'service',sbDate:'documentDate',sbNotes:'notes',sbOfficial:'officialRef'}))$(k).value=v[x];
 if(v.kind==='invoice'){$('sbDue').value=v.dueDate;v.items.forEach(add);}else{$('sbAmount').value=(v.amountMinor/100).toFixed(2);$('sbMethod').value=v.method;$('sbRef').value=v.reference;$('sbConfirm').checked=true;add();}
 summary(v,key);dirty=false;setBusy(false);say(v.kind==='invoice'?'Saved draft; review edits before saving again.':'Saved actual payment acknowledgement; immutable.');
}
async function list(){if(busy)return;const n=++seq;try{const snap=await api.getDocsFromServer(api.query(api.collection(db,'billingDocuments'),api.orderBy('updatedAt','desc'),api.limit(100)));if(n!==seq)return;
 $('sbList').replaceChildren(new Option('— Select saved standalone record —',''));for(const doc of snap.docs){const v=doc.data();$('sbList').add(new Option((v.kind==='invoice'?'Invoice draft':'Payment acknowledgement')+' · '+displayRef(doc.id)+' · '+v.client+' · '+money(v.totalMinor||v.amountMinor),doc.id));}if(id)$('sbList').value=id;
 }catch{if(n===seq)say('Could not load standalone records. Refresh before adding or changing records.');}}
async function openRecord(key){if(busy)return;if(!canDiscard(dirty,root.confirm.bind(root))){$('sbList').value=id||'';return;}if(!key){newForm();return;}const n=++seq;setBusy(true);say('Loading saved document…');try{const snap=await api.getDocFromServer(api.doc(db,'billingDocuments',key));if(n!==seq)return;if(!snap.exists())throw Error();fill(snap.data(),key);}catch{if(n===seq){newForm();say('Could not open document. Refresh.');}}}
const read=()=>normalize({kind:formVal('sbKind'),client:formVal('sbClient'),service:formVal('sbService'),documentDate:formVal('sbDate'),dueDate:formVal('sbDue'),notes:formVal('sbNotes'),officialRef:formVal('sbOfficial'),amount:formVal('sbAmount'),method:formVal('sbMethod'),reference:formVal('sbRef'),confirmed:$('sbConfirm').checked,items:[...$('sbItems').children].map(r=>Object.fromEntries([...r.querySelectorAll('input')].map(i=>[i.dataset.field,i.value])))});
function review(ev){ev.preventDefault();if(busy||saved?.kind==='receipt')return;try{reviewed=read();summary(reviewed,id);mode();say('Review complete. Save the private record when correct. Nothing is issued or sent.');}catch(err){invalidate();say(err.message);}}
async function save(){
 if(busy||!reviewed)return;const v=reviewed,prior=saved,priorId=id,guard=session;
 try{if(JSON.stringify(v)!==JSON.stringify(read()))throw Error('Review changes again.');}catch(err){invalidate();say(err.message);return;}
 setBusy(true);try{
 const key=priorId||(v.kind==='invoice'&&pendingId?pendingId:await newId(v));if(guard!==session)return;if(v.kind==='invoice'&&!priorId)pendingId=key;const database=db,methodsAPI=api,ref=methodsAPI.doc(database,'billingDocuments',key);
 await methodsAPI.runTransaction(database,async tx=>{const snap=await tx.get(ref);if(guard!==session)throw Error('Session ended.');if(!prior&&snap.exists())throw Error('Matching record already exists. Refresh and open it.');tx.set(ref,nextRecord(v,snap.exists()?snap.data():null,prior?.revision??null,methodsAPI.serverTimestamp()));});
 if(guard!==session)return;const snap=await methodsAPI.getDocFromServer(ref);if(guard!==session)return;if(!snap.exists())throw Error('Save could not be verified.');
 void root.studioActivityLog?.record(v.kind==='receipt'?'receipt_recorded':prior?'invoice_updated':'invoice_created');
 fill(snap.data(),key);await list();say('Saved and verified. Not a tax invoice or fiscal receipt.');
 }catch(err){if(guard!==session)return;invalidate();say('Save not verified. Refresh and check the list before retrying. '+(err.message||''));}finally{if(guard===session)setBusy(false);}
}
async function download(){if(busy||dirty||!id||!saved)return;const key=id,guard=session;setBusy(true);try{const snap=await api.getDocFromServer(api.doc(db,'billingDocuments',key));if(guard!==session)return;if(!snap.exists()||snap.data().revision!==saved.revision)throw Error('Record changed. Reopen it.');await root.studioBillingPDF.downloadStandalone(snap.data(),key);}catch(err){if(guard===session)say('PDF not exported. '+err.message);}finally{if(guard===session)setBusy(false);}}
function start(database,methodsAPI){db=database;api=methodsAPI;const host=$('standaloneBilling');if(!host)return;if(!host.dataset.ready){host.dataset.ready='1';
 host.innerHTML='<h3>Create without a quotation</h3><p>Private shared records. Invoice drafts and actual payment acknowledgements only. Use ZRA Smart Invoice for official fiscal documents. Latest 100 records shown. Saved received payments cannot be overwritten.</p><div class="quote-grid"><label>Saved standalone documents<select id="sbList" class="form-select"></select></label><button id="sbNewInvoice" type="button" class="btn-sm btn-green">New invoice</button><button id="sbNewReceipt" type="button" class="btn-sm btn-outline">New receipt</button><button id="sbRefresh" type="button" class="btn-sm btn-outline">Refresh</button></div><form id="sbForm" style="display:grid;gap:12px"><div class="quote-grid"><label>Type<select id="sbKind" class="form-select"><option value="invoice">Invoice draft</option><option value="receipt">Payment acknowledgement</option></select></label><label>Client<input id="sbClient" required maxlength="120" class="form-input"></label><label>Project or service<input id="sbService" required maxlength="160" class="form-input"></label><label>Document / received date<input id="sbDate" type="date" required class="form-input"></label></div><div id="sbInvoice"><label>Due date<input id="sbDue" type="date" required class="form-input"></label><div id="sbItems" style="display:grid;gap:10px"></div><button id="sbAdd" type="button" class="btn-sm btn-outline">Add item</button></div><div id="sbReceipt" hidden><div class="quote-grid"><label>Amount actually received (ZMW)<input id="sbAmount" inputmode="decimal" required class="form-input"></label><label>Method<select id="sbMethod" class="form-select"><option>Mobile money</option><option>Bank transfer</option><option>Cash</option><option>Mukuru</option><option>Other</option></select></label><label>Payment reference<input id="sbRef" maxlength="120" required class="form-input"></label></div><label><input id="sbConfirm" type="checkbox" required> I confirm the payment was actually received.</label></div><label>Official fiscal reference (optional)<input id="sbOfficial" maxlength="100" class="form-input"></label><label>Notes (optional)<textarea id="sbNotes" maxlength="1500" class="form-input"></textarea></label><button id="sbReview" type="submit" class="btn-sm btn-outline">Review document</button></form><div id="sbPreview" aria-live="polite"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="sbSave" type="button" class="btn-sm btn-green" disabled>Save reviewed document</button><button id="sbDownload" type="button" class="btn-sm btn-outline" disabled>Download saved branded PDF</button></div><p id="sbStatus" role="status" aria-live="polite"></p>';
 $('sbKind').onchange=()=>{changed();mode();};$('sbForm').addEventListener('input',changed);$('sbForm').addEventListener('submit',review);$('sbList').onchange=()=>openRecord(formVal('sbList'));$('sbRefresh').onclick=list;$('sbNewInvoice').onclick=()=>begin('invoice');$('sbNewReceipt').onclick=()=>begin('receipt');$('sbAdd').onclick=()=>{add();changed();mode();};$('sbSave').onclick=save;$('sbDownload').onclick=download;newForm();}void list();
}
function clear(){session++;seq++;id=null;saved=null;reviewed=null;pendingId=null;busy=false;dirty=false;db=null;api=null;const host=$('standaloneBilling');if(host){host.replaceChildren();delete host.dataset.ready;}}
root.studioStandaloneBilling={open:start,clear};
})(globalThis);
