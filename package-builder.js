(() => {
  'use strict';
  // Prices are in ngwee. null means scope/rate must be confirmed, never a zero price.
  const catalog = [
    ['Brand & Logos',[
      ['instant-logo','Instant Logo',50000,'1 logo, transparent PNG and vector PDF. No extra variations.'],
      ['full-logo-kit','Full Logo Kit',null,'Primary logo, versions and export formats'],
      ['brand-identity','Brand Identity',null,'Colours, typography and visual style'],
      ['brand-guide','Brand Guidelines',null,'One-page or full brand guide'],
      ['brand-mockups','Brand Mockups',null,'Product, signage or stationery previews']
    ]],
    ['Documents & Stationery',[
      ['company-profile','Company Profile',150000,'Up to 4 pages, ready for print and digital use.'], ['presentation','Presentation or Pitch Deck',null],
      ['catalogue','Catalogue or Price List',null],['business-cards','Business Card Design',15000,'Front and back, print-ready files. Printing not included.'],
      ['letterhead','Letterhead or Envelope Design',null],['business-docs','Quotation, Invoice or Receipt Templates',null],
      ['email-signature','Email Signature',null],['brochure','Brochure or Company Report',null]
    ]],
    ['Social & Advertising',[
      ['social','Social Media Posts or Carousel',null],['campaign','Social Media Campaign',null],
      ['poster','Poster or Flyer Design',null],['banner','Digital Banner or Ad Design',null]
    ]],
    ['Packaging & Labels',[
      ['label','Product Label Design',null],['packaging','Box, Pouch or Bottle Packaging Design',null],
      ['packshots','Packaging Mockups',null]
    ]],
    ['Websites',[
      ['landing','Landing Page',null],['website','Website Basic',750000,'Home, About, Services and Contact; first year of domain and hosting.'],['website-refresh','Website Refresh',null]
    ]],
    ['Printing & Production',[
      ['print-cards','Business Cards & Stationery Printing',null,'Specify stock or finish if known.',true],
      ['print-posters','Flyers & Posters Printing',null,'Include the size if known.',true],
      ['print-labels','Labels & Stickers Printing',null,'Add dimensions or material if known.',true],
      ['print-signs','Banners & Signage',null,'Share size and installation needs if known.',true],
      ['print-merch','T-Shirts & Branded Merchandise',null,'Add sizes or print positions if known.',true]
    ]]
  ];
  const itemById = new Map(catalog.flatMap(([,items]) => items).map(row=>[row[0],row]));
  const money = minor => 'K'+(minor/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
  const validQty = qty => Number.isInteger(qty) && qty>0 && qty<=100000 ? qty : null;
  function summarize(selected, prices=null) {
    const lines=[]; let subtotal=0, priced=0, pending=0;
    for (const [id,raw] of selected) {
      const record=itemById.get(id); if(!record) continue;
      const [,title,base,,print]=record; const price=print?null:prices?(prices.has(id)?prices.get(id):prices.unavailable?null:base):base;
      const qty=print ? validQty(raw) : 1;
      const amount=Number.isSafeInteger(price) && price>=0 && qty ? price*qty : null;
      if (amount===null) pending++; else {priced++;subtotal+=amount;}
      lines.push({id,title,qty,print:Boolean(print),amount});
    }
    return {lines,subtotal,priced,pending};
  }
  function makeRequest(result, notes) {
    const rows=result.lines.map(x=>'- '+x.title+(x.print ? (x.qty ? ' (qty '+x.qty+')' : ' (quantity to confirm)') : '')+' — '+(x.amount===null?'please quote':money(x.amount)));
    const total=result.priced ? 'Priced subtotal: '+money(result.subtotal)+'.' : 'No prices confirmed online for the selected items.';
    const suffix=result.pending ? '\nPlease quote the remaining '+result.pending+' item'+(result.pending===1?'':'s')+' and confirm the full total.' : '\nPlease confirm scope and availability.';
    const brief=(typeof notes==='string'?notes.trim().slice(0,350):'');
    return ['Hi Erthdot, I’d like a quote for this package:',...rows,'',total+suffix,...(brief?['','Project details: '+brief]:[])].join('\n');
  }
  const whatsAppUrl=text=>'https://wa.me/260971009632?text='+encodeURIComponent(text);
  const pricingCollection='servicePricing';
  function parsePrice(input){
    const s=String(input).trim().replace(',','.');
    if(!/^\d{1,7}(\.\d{1,2})?$/.test(s))return null;
    const [whole,fraction='']=s.split('.'), n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
    return n>0&&n<=100000000?n:null;
  }
  function pricingMap(docs){
    const result=new Map();
    for(const doc of docs){
      const item=itemById.get(doc.id), value=doc.data().priceMinor;
      if(item&&!item[4]&&(value===null||Number.isSafeInteger(value)&&value>0&&value<=100000000))result.set(doc.id,value);
    }
    return result;
  }
  function itemShareDetails(id,prices) {
    const record=itemById.get(id);if(!record)return null;
    const [,title,,description,print]=record;
    const line=summarize(new Map([[id,print?null:1]]),prices).lines[0];
    const amount=line.amount;
    const price=amount===null?'Quote needed':money(amount);
    const url='https://erthdot.com/package-items/'+id+'.html';
    const details=description||'Request a tailored quote from Erthdot.';
    const text=[title,details,amount===null?'Price: Quote needed':'Current listed price: '+price+' (confirm scope and price when requesting a quote).','Select this item and request your quote:'].join('\n');
    return {id,title,details,price,url,text};
  }
  const shared={catalog,summarize,makeRequest,whatsAppUrl,pricingMap,pricingCollection,parsePrice,money,itemShareDetails};
  if(typeof module==='object'&&module.exports){module.exports=shared;return;}
  window.erthdotPricing=shared;
  if(!document.getElementById('catalog'))return;
  const byId=id=>document.getElementById(id), selected=new Map();
  const list=byId('chosen'), empty=byId('empty'), subtotal=byId('subtotal'), note=byId('quote-note');
  const prep=byId('prepare'), share=byId('share'), request=byId('request'), feedback=byId('feedback');
  const notes=byId('notes'), mobile=byId('mobile-package');
  const marks=new Map(), wa=byId('send-whatsapp');
  const groupNodes=new Map(), filters=new Map(), itemControls=new Map();
  const itemDialog=byId('item-share-dialog'), itemShareText=byId('item-share-text'), itemShareStatus=byId('item-share-status');
  let sharedItem=null, activeFilter='all';
  function applyFilter(key,{scroll=false}={}){
    if(key!=='all'&&!groupNodes.has(key))return;
    activeFilter=key;
    for(const [id,group] of groupNodes){group.hidden=key!=='all'&&id!==key;if(!group.hidden)group.open=true;}
    for(const [id,filter] of filters)filter.setAttribute('aria-pressed',String(id===key));
    if(scroll&&key!=='all'){const group=groupNodes.get(key);group?.scrollIntoView({block:'start',behavior:'smooth'});}
  }
  function refreshItemShare(){
    const info=itemShareDetails(sharedItem,prices);if(!info)return null;
    byId('item-share-title').textContent=info.title;byId('item-share-description').textContent=info.details;
    byId('item-share-price').textContent=info.price;itemShareText.value=info.text+'\n'+info.url;
    byId('item-share-whatsapp').href='https://wa.me/?text='+encodeURIComponent(itemShareText.value);
    return info;
  }
  function openItemShare(id){
    sharedItem=id;itemShareStatus.textContent='';refreshItemShare();itemDialog.showModal();
  }
  byId('item-share-close').addEventListener('click',()=>itemDialog.close());
  itemDialog.addEventListener('close',()=>{sharedItem=null;});
  byId('item-share-copy').addEventListener('click',async()=>{
    refreshItemShare();
    try{await navigator.clipboard.writeText(itemShareText.value);itemShareStatus.textContent='Copied. Nothing was sent.';}
    catch{itemShareText.focus();itemShareText.select();itemShareStatus.textContent='Text selected. Copy it to share.';}
  });
  const nativeShare=byId('item-share-native');
  nativeShare.hidden=typeof navigator.share!=='function';
  nativeShare.addEventListener('click',async()=>{
    const info=refreshItemShare();if(!info)return;
    try{await navigator.share({title:info.title+' | Erthdot',text:info.text,url:info.url});}
    catch(e){if(e.name!=='AbortError')itemShareStatus.textContent='Use Copy or WhatsApp to share instead.';}
  });
  let prices=new Map();prices.unavailable=true;
  function showRequest(result) {
    request.value=makeRequest(result,notes.value);wa.href=whatsAppUrl(request.value);feedback.textContent='';
  }
  async function loadPrices(){
    try{
      const [{db},api]=await Promise.all([import('./studio-firebase.js'),import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')]);
      const snap=await api.getDocsFromServer(api.query(api.collection(db,pricingCollection),api.limit(32)));
      prices=pricingMap(snap.docs);byId('pricing-status').textContent='';
    }catch(_){byId('pricing-status').textContent='Current prices could not be checked. You can still request a quote.';}
    for(const [id,mark] of marks){
      const item=itemById.get(id), amount=prices.unavailable||item[4]?null:prices.has(id)?prices.get(id):item[2];
      mark.textContent=amount===null?'Quote needed':money(amount);
    }
    render();if(itemDialog.open&&sharedItem)refreshItemShare();
  }
  function render() {
    const result=summarize(selected,prices);
    list.replaceChildren(...result.lines.map(x=>{
      const li=document.createElement('li');
      li.textContent=x.title+(x.print&&x.qty?' × '+x.qty:'')+' · '+(x.amount===null?'Quote needed':money(x.amount));
      return li;
    }));
    empty.hidden=result.lines.length>0;
    subtotal.textContent=result.priced ? money(result.subtotal) : (result.lines.length ? 'To be quoted' : 'No items yet');
    note.textContent=result.pending ? result.pending+' item'+(result.pending===1?' needs':'s need')+' a quote. This is not a final total.' : '';
    mobile.hidden=!result.lines.length;
    byId('mobile-count').textContent=result.lines.length+' selected'+(result.pending?' · '+result.pending+' to quote':'');
    byId('mobile-total').textContent=result.priced ? money(result.subtotal) : 'Quote needed';
    prep.disabled=!result.lines.length;
    if(!result.lines.length) {share.hidden=true;request.value='';}
    else if(!share.hidden) showRequest(result);
  }
  function make(tag,cls,text) {
    const x=document.createElement(tag); if(cls)x.className=cls; if(text)x.textContent=text; return x;
  }
  const allFilter=make('button','category-link','All');allFilter.type='button';allFilter.setAttribute('aria-controls','catalog');allFilter.addEventListener('click',()=>applyFilter('all'));filters.set('all',allFilter);byId('category-links').append(allFilter);
  catalog.forEach(([title,records],groupIndex)=>{
    const group=make('details','group'), header=make('summary',null,title);
    const count=make('span',null,records.length+' items'), rows=make('div','rows');
    group.id='category-'+(groupIndex+1);group.open=true;header.append(count);groupNodes.set(group.id,group);
    const shortcut=make('button','category-link',title);
    shortcut.type='button';
    shortcut.setAttribute('aria-controls',group.id);
    shortcut.addEventListener('click',()=>applyFilter(group.id));
    filters.set(group.id,shortcut);byId('category-links').append(shortcut);
    function setCount() {
      const n=records.filter(([id])=>selected.has(id)).length;
      count.textContent=n ? n+' selected' : records.length+' items';
    }
    for(const [id,title,price,desc,print] of records){
      const row=make('div','row'), label=make('label','pick'), check=make('input'), description=make('span');
      check.type='checkbox'; check.id='item-'+id;
      description.append(make('strong',null,title)); if(desc)description.append(make('small',null,desc));
      const mark=make('span','row-price',print?'Quote needed':'Checking...');
      marks.set(id,mark);label.append(check,description,mark);
      const mainRow=make('div','item-row-main'), itemShareButton=make('button','item-share-button');
      itemShareButton.type='button';itemShareButton.setAttribute('aria-label','Share '+title);itemShareButton.title='Share '+title;
      itemShareButton.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
      itemShareButton.addEventListener('click',()=>openItemShare(id));mainRow.append(label,itemShareButton);row.append(mainRow);
      const qty=make('input');qty.type='number'; qty.min='1';qty.max='100000';qty.step='1';qty.inputMode='numeric';qty.placeholder='If known';
      let qtyRow;
      if (print) {
        qtyRow=make('label','qty','Print quantity');qtyRow.hidden=true;
        qty.setAttribute('aria-label','Print quantity for '+title);qtyRow.append(qty);row.append(qtyRow);
        qty.addEventListener('input',()=>{if(check.checked){selected.set(id,validQty(qty.valueAsNumber));render();}});
      }
      check.addEventListener('change',()=>{
        if(check.checked)selected.set(id,print?validQty(qty.valueAsNumber):1);else selected.delete(id);
        row.classList.toggle('selected',check.checked); if(qtyRow)qtyRow.hidden=!check.checked;setCount();render();
      });
      itemControls.set(id,{check,groupId:group.id,row});
      rows.append(row);
    }
    group.append(header,rows);byId('catalog').append(group);
  });
  notes.addEventListener('input',()=>{if(!share.hidden)showRequest(summarize(selected,prices));});
  prep.addEventListener('click',()=>{const result=summarize(selected,prices);if(!result.lines.length)return;share.hidden=false;showRequest(result);request.focus();});
  byId('copy').addEventListener('click',async ()=>{
    try {await navigator.clipboard.writeText(request.value);feedback.textContent='Copied. Nothing was sent.';}
    catch {request.focus();request.select();feedback.textContent='Text selected. Copy it to use later.';}
  });
  function chooseHashCategory(){
    const id=location.hash.slice(1);
    if(groupNodes.has(id))applyFilter(id,{scroll:true});
  }
  applyFilter('all');
  const incoming=new URLSearchParams(location.search).get('item');
  if(incoming&&itemControls.has(incoming)){
    const item=itemControls.get(incoming);applyFilter(item.groupId);item.check.checked=true;item.check.dispatchEvent(new Event('change'));
  }else chooseHashCategory();
  window.addEventListener('hashchange',chooseHashCategory);
  render();loadPrices();
})();
