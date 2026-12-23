'use strict';
((root)=>{
const money=n=>(n/100).toLocaleString('en-ZM',{minimumFractionDigits:2,maximumFractionDigits:2});
const safe=v=>String(v??'').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ');
function build(jsPDF,a,kind,b,paymentId){
 const i=b.invoice,p=kind==='payment'?b.payments.find(x=>x.id===paymentId):null;if(kind==='payment'&&!p)throw Error('Payment missing.');
 const d=new jsPDF({unit:'mm',format:'a4',compress:true});const brand='#1a7a4a',ink='#15251f',muted='#58665e',line='#d8e5dd';
 d.setProperties({title:p?'Erthdot Payment Acknowledgement':'Erthdot Invoice Draft',author:'Erthdot Design'});
 for(const [style,data] of [['normal',a.regular],['bold',a.bold]]){d.addFileToVFS('Lato-'+style+'.ttf',data);d.addFont('Lato-'+style+'.ttf','Lato',style);}
 function font(size,bold=false,col=ink){d.setFont('Lato',bold?'bold':'normal').setFontSize(size).setTextColor(col);}
 function text(v,x,y,o){d.text(safe(v),x,y,o);}
 let y=0;const notice=p?'PAYMENT ACKNOWLEDGEMENT — NON-FISCAL':'DRAFT — NOT A TAX INVOICE';const sample=/^(?:QA )?SAMPLE\b/i.test(i.client);
 function header(first){if(!first)d.addPage();d.setFillColor(brand).rect(0,0,210,3,'F');const prop=d.getImageProperties(a.logo),k=18/Math.max(prop.width,prop.height);d.addImage(a.logo,'PNG',16,11,prop.width*k,prop.height*k,'erthdot');font(15,true);text('ERTHDOT DESIGN',39,18);font(8,false,muted);text('LUSAKA, ZAMBIA / DESIGN STUDIO',39,24);font(9,true,'#96512a');text(notice,194,33,{align:'right'});if(sample){font(8,true,'#96512a');text('SAMPLE — NOT FOR CLIENT USE',194,26,{align:'right'});}d.setDrawColor(line).line(16,38,194,38);y=48;}
 function ensure(height){if(y+height>264)header(false);}
 function para(label,value){font(9,true,brand);const ls=d.splitTextToSize(safe(value),170);ensure(9+ls.length*5);text(label,16,y);y+=6;font(11);for(const l of ls){ensure(6);text(l,16,y);y+=5;}y+=3;}
 function totals(label,num){ensure(11);d.setFillColor('#edf6ef').roundedRect(16,y-4,178,10,2,2,'F');font(10,true);text(label,20,y+2);text('ZMW '+money(num),190,y+2,{align:'right'});y+=15;}
 header(true);font(24,true);text(p?'Payment acknowledgement':'Invoice draft',16,y);y+=12;
 para('REFERENCE',p?p.id:i.id);para('CLIENT',i.client);para('PROJECT / SERVICE',i.service);
 if(p){para('INVOICE DRAFT REFERENCE',i.id);para('DATE RECEIVED',p.date);para('PAYMENT METHOD',p.method);para('PAYMENT REFERENCE',p.reference);if(p.officialRef)para('OFFICIAL FISCAL RECEIPT REFERENCE',p.officialRef);totals('Amount recorded as received',p.amountMinor);para('IMPORTANT','This acknowledges a manually recorded payment; it is not a fiscal receipt and was not transmitted to ZRA.');}
 else{para('CREATED / DUE',i.createdAt.slice(0,10)+' / '+i.dueDate);if(i.smartRef)para('OFFICIAL SMART INVOICE REFERENCE',i.smartRef);
 function tableHead(){ensure(12);d.setFillColor(brand).rect(16,y,178,10,'F');font(8,true,'#ffffff');text('DESCRIPTION',20,y+6);text('QTY',120,y+6,{align:'right'});text('UNIT (ZMW)',151,y+6,{align:'right'});text('TOTAL (ZMW)',190,y+6,{align:'right'});y+=10;}
 tableHead();for(const l of i.items){font(10);const lines=d.splitTextToSize(safe(l.description),85),h=Math.max(11,lines.length*5+5);if(y+h>264){header(false);tableHead();}font(10);lines.forEach((x,j)=>text(x,20,y+6+j*5));text(String(l.quantity),120,y+6,{align:'right'});text(money(l.unitCents),151,y+6,{align:'right'});text(money(l.quantity*l.unitCents),190,y+6,{align:'right'});y+=h;}
 y+=10;totals('Draft total',i.totalMinor);const paid=b.payments.reduce((n,x)=>n+x.amountMinor,0);totals('Recorded payments',paid);totals('Remaining balance',i.totalMinor-paid);if(i.notes)para('NOTES',i.notes);para('IMPORTANT','This is a draft billing record, not a fiscal tax invoice. Issue the official sales invoice through ZRA Smart Invoice when required. No tax or fiscal signature is generated here.');}
 const n=d.getNumberOfPages();for(let k=1;k<=n;k++){d.setPage(k);font(7,false,muted);d.setDrawColor(line).line(16,274,194,274);text('caleb@erthdot.com  |  +260 971 009 632  |  www.erthdot.com',16,281);text(k+' / '+n,194,281,{align:'right'});}return d;
}
if(typeof module==='object'&&module.exports){module.exports={build};return;}
let assets;async function bytes(path){const r=await fetch(path,{credentials:'same-origin'});if(!r.ok)throw Error('Brand asset unavailable');const b=new Uint8Array(await r.arrayBuffer());let a='';for(let j=0;j<b.length;j+=8192)a+=String.fromCharCode(...b.subarray(j,j+8192));return btoa(a);}
function brand(){return assets||=(Promise.all([bytes('/quote-lato-regular.ttf'),bytes('/quote-lato-bold.ttf'),bytes('/brand-assets/erthdot-stamp-colour.png')]).then(([regular,bold,logo])=>({regular,bold,logo:'data:image/png;base64,'+logo})).catch(e=>{assets=null;throw e;}));}
root.studioBillingPDF={async download(kind,b,id){if(!root.jspdf?.jsPDF)throw Error('PDF engine unavailable');const a=await brand();const d=build(root.jspdf.jsPDF,a,kind,b,id);d.save(kind==='payment'?'Erthdot-Payment-Acknowledgement-'+id+'.pdf':'Erthdot-Invoice-'+b.invoice.id+'.pdf');}};
})(globalThis);
