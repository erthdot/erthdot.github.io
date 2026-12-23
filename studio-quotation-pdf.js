'use strict';
((root)=>{
  const green='#1a7a4a', ink='#15251f', muted='#4f6458', line='#d8e5dd', wash='#edf6ef';
  const fmtCents = new Intl.NumberFormat('en-ZM',{minimumFractionDigits:2,maximumFractionDigits:2});
  const money = n => fmtCents.format(n/100);
  const clean = s => String(s??'').normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\t/g,' ');
  const total = q => q.items.reduce((sum,l)=>sum+l.quantity*l.unitCents,0);
  const number = id => 'Q-'+id.slice(0,8).toUpperCase();
  const filename = (q,id) => 'Erthdot-Quotation-'+number(id)+(q.status==='draft'?'-DRAFT':'')+'.pdf';
  const date = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0,10) : '';
  const sample = q => /^QA SAMPLE\b/i.test(q.client);
  function stamp(q){return sample(q)?'SAMPLE - NOT FOR CLIENT USE':q.status==='draft'?'DRAFT - NOT FOR CLIENT USE':'';}
  function buildPDF(jsPDF, assets, q, id) {
    const d=new jsPDF({unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
    d.setProperties({title:'Erthdot Quotation '+number(id),author:'Erthdot Design'});
    for(const [style,data] of [['normal',assets.regular],['bold',assets.bold]]){
      d.addFileToVFS('Lato-'+style+'.ttf',data);
      d.addFont('Lato-'+style+'.ttf','Lato',style);
    }
    const face=(size,bold=false,color=ink)=>d.setFont('Lato',bold?'bold':'normal').setFontSize(size).setTextColor(color);
    const text=(s,x,y,options)=>d.text(clean(s),x,y,options);
    const rule=(y)=>d.setDrawColor(line).setLineWidth(.28).line(16,y,194,y);
    const wrap=(s,w,size=10,bold=false)=>{
      face(size,bold);
      return clean(s).split('\n').flatMap(p=>p?d.splitTextToSize(p,w):['']);
    };
    const draw=(a,x,y,step)=>a.forEach((s,i)=>text(s,x,y+i*step));
    let y;
    function page(first){
      if(!first)d.addPage();
      d.setFillColor(green).rect(0,0,210,3,'F');
      const image=d.getImageProperties(assets.logo);
      const scale=18/Math.max(image.width,image.height);
      d.addImage(assets.logo,'PNG',16,12,image.width*scale,image.height*scale,'erthdot-logo');
      face(14,true);text('ERTHDOT DESIGN',39,19);
      face(8,false,muted);text('LUSAKA, ZAMBIA  /  DESIGN STUDIO',39,25);
      face(9,true,green);text(number(id),194,19,{align:'right'});
      if(stamp(q)){face(8,true,'#8c331c');text(stamp(q),194,27,{align:'right'});}
      rule(34);y=43;
    }
    function table(){
      d.setFillColor(green).roundedRect(16,y,178,10,1.5,1.5,'F');
      face(8.5,true,'#ffffff');
      text('DESCRIPTION',20,y+6.6);text('QTY',119,y+6.6,{align:'right'});
      text('UNIT (ZMW)',150,y+6.6,{align:'right'});text('AMOUNT (ZMW)',190,y+6.6,{align:'right'});
      y+=10;
    }
    page(true);
    face(31,true);text('Quotation',16,52);
    face(8,false,muted);
    if(date(q.createdAt))text('ISSUED  '+date(q.createdAt),194,46,{align:'right'});
    if(date(q.validUntil))text('VALID UNTIL  '+date(q.validUntil),194,52,{align:'right'});
    const client=wrap(q.client,78,12,true), service=wrap(q.service,78,12,true);
    const cardH=14+Math.max(client.length,service.length)*5;
    d.setFillColor(wash).roundedRect(16,62,178,cardH,2,2,'F');
    face(8,true,green);text('PREPARED FOR',21,70);text('PROJECT / SERVICE',108,70);
    face(12,true);draw(client,21,77,5);draw(service,108,77,5);
    y=62+cardH+10;table();
    for(const [i,l] of q.items.entries()){
      const desc=wrap(l.description,88), h=Math.max(11,desc.length*4.8+5);
      if(y+h>263){page(false);table();}
      if(i%2===0)d.setFillColor('#f4f8f5').rect(16,y,178,h,'F');
      face(10);draw(desc,20,y+6.6,4.8);
      text(String(l.quantity),119,y+6.6,{align:'right'});text(money(l.unitCents),150,y+6.6,{align:'right'});
      face(10,true);text(money(l.unitCents*l.quantity),190,y+6.6,{align:'right'});y+=h;
    }
    y+=9;if(y+14>263)page(false);
    d.setFillColor(wash).roundedRect(86,y,108,13,2,2,'F');
    face(8.5,true,green);text('QUOTED TOTAL',91,y+8.5);
    face(13,true);text('ZMW '+money(total(q)),189,y+8.5,{align:'right'});
    y+=22;
    if(q.notes){
      const notes=wrap(q.notes,178,10);
      if(y+11>263 || (y+16>263&&notes.length>1))page(false);
      const heading=(continued)=>{face(9,true,green);text(continued?'NOTES / TERMS (CONTINUED)':'NOTES / TERMS',16,y);y+=7;};
      heading(false);
      for(const s of notes){if(y>263){page(false);heading(true);}face(10);text(s,16,y);y+=4.8;}
    }
    const count=d.getNumberOfPages();
    for(let i=1;i<=count;i++){
      d.setPage(i);rule(274);face(8,false,muted);
      text('erthdot@gmail.com  |  +260 971 009 632  |  www.erthdot.com',16,281);
      text(i+' / '+count,194,281,{align:'right'});
    }
    return d;
  }

  function shareReady(q) { return q.status === 'ready' && !stamp(q); }
  function supportsFileSharing(file) {
    try { return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({files:[file]}); }
    catch { return false; }
  }
  if(typeof module==='object' && module.exports){module.exports={buildPDF,filename,stamp,shareReady};return;}
  let cached;
  const readBytes=async path=>{
    const r=await fetch(path,{credentials:'same-origin'});
    if(!r.ok)throw new Error('PDF asset unavailable');
    const bytes=new Uint8Array(await r.arrayBuffer());
    let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(raw);
  };
  const assetPaths=['quote-lato-regular.ttf','quote-lato-bold.ttf','/brand-assets/erthdot-stamp-colour.png'];
  function assets(){
    return cached ||= Promise.all(assetPaths.map(readBytes)).then(([regular,bold,logo])=>({regular,bold,logo:'data:image/png;base64,'+logo})).catch(e=>{cached=null;throw e;});
  }
  const $=id=>document.getElementById(id);
  let objectURL=null, shareFile=null, sharing=false, generation=0;
  function el(tag,t){const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;}
  function append(parent,tag,t){const e=el(tag,t);parent.append(e);return e;}
  function render(q,id){
    const box=$('qPdfPaper');box.replaceChildren();
    const brand=append(box,'header');const image=append(brand,'img');image.src='/brand-assets/erthdot-stamp-colour.png';image.alt='';
    const info=append(brand,'div');append(info,'strong','ERTHDOT DESIGN');append(info,'small','Lusaka, Zambia  /  Design Studio');
    append(box,'h3','Quotation '+number(id));
    if(stamp(q))append(box,'p',stamp(q)).className='q-pdf-stamp';
    const details=append(box,'dl');
    for(const [k,v] of [['Prepared for',q.client],['Project / service',q.service],['Issued',date(q.createdAt)],['Valid until',date(q.validUntil)]]){
      if(v){append(details,'dt',k);append(details,'dd',v);}
    }
    const scroll=append(box,'div');scroll.className='q-pdf-table-wrap';scroll.tabIndex=0;
    scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Quotation line items');
    const table=append(scroll,'table'), head=append(append(table,'thead'),'tr');
    for(const label of ['Description','Qty','Unit (ZMW)','Amount (ZMW)']){const h=append(head,'th',label);h.scope='col';}
    const body=append(table,'tbody');for(const l of q.items){const row=append(body,'tr');for(const v of [l.description,l.quantity,money(l.unitCents),money(l.unitCents*l.quantity)])append(row,'td',v);}
    append(box,'p','Quoted total: ZMW '+money(total(q))).className='q-pdf-total';
    if(q.notes){append(box,'h4','Notes / terms');append(box,'p',q.notes).className='q-pdf-notes';}
    append(box,'footer','erthdot@gmail.com  ·  +260 971 009 632  ·  www.erthdot.com');
  }
  function reset(){
    generation++;
    if(objectURL)URL.revokeObjectURL(objectURL);
    objectURL=null;shareFile=null;
    const share=$('qPdfShare');share.hidden=true;share.disabled=false;
    const link=$('qPdfDownload');link.hidden=true;link.removeAttribute('href');
    $('qPdfPaper').replaceChildren();
  }
  $('qPdfShare').addEventListener('click', async () => {
    const file=shareFile, current=generation;
    if(!file || !supportsFileSharing(file) || sharing)return;
    sharing=true;
    const button=$('qPdfShare');button.disabled=true;
    try {
      await navigator.share({files:[file],title:'Erthdot quotation PDF'});
      if(current===generation)$('qPdfStatus').textContent='Check your chosen app to confirm the file was sent.';
    } catch(e) {
      if(current===generation)$('qPdfStatus').textContent=e?.name==='AbortError'?'Share cancelled. Nothing was sent.':'File sharing did not complete. Download the PDF and attach it in WhatsApp.';
    } finally {sharing=false;if(current===generation)button.disabled=false;}
  });
  $('qPdfDialog').addEventListener('close',()=>{reset();if(!$('qPreviewPdf').disabled)$('qPreviewPdf').focus();});
  root.quotePDF={async preview(q,id){
    const dialog=$('qPdfDialog');if(dialog.open)return;
    reset();const current=generation;
    render(q,id);$('qPdfStatus').textContent='Preparing your PDF…';dialog.showModal();
    try{
      const files=await assets();if(current!==generation||!dialog.open)return;
      const doc=buildPDF(root.jspdf.jsPDF,files,q,id), pdfBlob=doc.output('blob');objectURL=URL.createObjectURL(pdfBlob);
      const link=$('qPdfDownload');link.download=filename(q,id);link.href=objectURL;link.hidden=false;
      if(shareReady(q) && typeof File==='function'){
        const file=new File([pdfBlob],filename(q,id),{type:'application/pdf'});
        if(supportsFileSharing(file)){shareFile=file;$('qPdfShare').hidden=false;}
      }
      $('qPdfStatus').textContent=shareFile?'PDF ready. Choose WhatsApp in the share menu, or download. Nothing has been sent.':shareReady(q)?'PDF ready to download. To send it, attach the file in WhatsApp yourself.':'PDF ready to download for review. Drafts and samples are not for client use.';
    }catch{
      if(current===generation&&dialog.open)$('qPdfStatus').textContent='Could not prepare the PDF. Close this preview and try again. Your quotation is still saved.';
    }
  }};
})(typeof window==='object'?window:globalThis);
