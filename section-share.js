/* Erthdot public sharing. Deliberately excludes private trackers, forms, and user input. */
(function(){
'use strict';
const publicSections=new Set(['logos','brandkits','social','websites','gallery','services','process','promo','resources']);
const clean=(s,max=240)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,max);
function slug(s){return clean(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
function caption(data){
 return [data.title,data.price&&('Price: '+data.price),data.description,...data.bullets.map(b=>'• '+b),'View details and current terms: '+data.url].filter(Boolean).join('\n');
}
function safeImage(src,origin){
 try{const url=new URL(src,origin);return url.origin===origin&&/^\/(?:projects|project|src|brand-assets)\/[A-Za-z0-9_.%-]+\.(?:png|jpe?g|webp|avif)$/i.test(url.pathname)&&!url.search&&!url.hash?url.href:null;}catch{return null;}
}
function lines(ctx,text,width){
 const out=[];let row='';
 for(const word of clean(text,800).split(' ')){
  const test=row?row+' '+word:word;
  if(ctx.measureText(test).width>width&&row){out.push(row);row=word;}else row=test;
  while(ctx.measureText(row).width>width&&row.length>1){
   let n=1;while(n<row.length&&ctx.measureText(row.slice(0,n+1)).width<=width)n++;
   out.push(row.slice(0,n));row=row.slice(n);
  }
 }
 if(row)out.push(row);
 return out;
}
function fitLines(ctx,value,width,limit){
 const out=lines(ctx,value,width);
 if(out.length<=limit)return out;
 const kept=out.slice(0,limit);let last=kept.at(-1);
 while(last&&ctx.measureText(last+'…').width>width)last=last.slice(0,-1);
 kept[kept.length-1]=ctx.measureText('…').width<=width?last+'…':'';
 return kept;
}
if(typeof module==='object'&&module.exports){module.exports={slug,caption,safeImage,lines,fitLines};return;}
if(!['/','/index.html','/services.html'].includes(location.pathname))return;
const text=(node,selector)=>clean(node.querySelector(selector)?.textContent);
function read(node,type){
 const section=node.closest('section');
 if(!section||!publicSections.has(section.id))return null;
 const title=text(node,type==='package'?'.svc-name':type==='ala'?'.ala-name':type==='home'?'.svc-hub-name':'h2');
 if(!title)return null;
 const img=node.querySelector('img')||section.querySelector('.shop-banner-visual img');
 const price=type==='package'?text(node,'.svc-price'):type==='ala'?text(node,'.ala-price'):type==='home'?text(node,'.svc-hub-from'):'';
 const bullets=type==='package'?[...node.querySelectorAll('.svc-list li')].map(el=>clean(el.textContent,300)).filter(Boolean):[];
 const description=type==='package'?(bullets.length?text(node,'.svc-tagline, .svc-desc p'):text(node,'.svc-desc')):type==='ala'?text(node,'.ala-desc'):text(node,type==='home'?'.svc-hub-desc':'.section-sub, .shop-banner-copy p');
 let url;
 if(type==='home'){const href=node.getAttribute('href');try{const target=new URL(href,location.origin);if(target.origin===location.origin&&target.pathname==='/services.html'&&publicSections.has(target.hash.slice(1)))url='https://erthdot.com'+target.pathname+target.hash;}catch{}}
 else if(type==='package'||type==='ala'){
  const id='package-'+section.id+'-'+slug(title);
  if(!node.id&&!document.getElementById(id))node.id=id;
  const known=new Set(['package-logos-identity-lite','package-logos-startup-foundation','package-logos-corporate-growth-suite','package-logos-elite-executive','package-brandkits-foundation-kit','package-brandkits-company-profile','package-brandkits-professional-kit','package-brandkits-identity-kit','package-brandkits-full-suite-kit','package-brandkits-stationery-quick-pack','package-brandkits-business-card-design','package-brandkits-letterhead-invoice-quote','package-social-starter-sprint','package-social-growth-momentum','package-social-market-authority','package-websites-website-basic']);
  url=node.id===id&&known.has(id)?'https://erthdot.com/service-share/'+id+'.html':'https://erthdot.com/services.html#'+(node.id===id?id:section.id);
 }else url='https://erthdot.com'+(location.pathname==='/services.html'?'/services.html':'/')+'#'+section.id;
 if(!url)return null;
 return {title,price,description,bullets,url,image:safeImage(img?.currentSrc||img?.getAttribute('src'),location.origin)};
}
async function loadImage(src){
 if(!src)return null;
 return new Promise(resolve=>{
  const image=new Image();const timer=setTimeout(()=>resolve(null),4000);
  image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);resolve(null);}; image.src=src;
 });
}
function crop(ctx,img,x,y,w,h){
 const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
 const sw=w/scale,sh=h/scale;
 ctx.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)/2,sw,sh,x,y,w,h);
}
async function poster(data){
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Canvas unavailable');
 const family='Erthdot Poster Montserrat';
 if(document.fonts&&typeof FontFace==='function'){
  try{
   if(!document.fonts.check('700 16px "'+family+'"')){
    // font check can be true for a nonexistent family, so below we explicitly load per poster
   }
   const bold=new FontFace(family,'url(/billing-montserrat-bold.ttf)',{weight:'700'});
   const regular=new FontFace(family,'url(/billing-montserrat-regular.ttf)',{weight:'400'});
   await Promise.all([bold.load(),regular.load()]);document.fonts.add(bold);document.fonts.add(regular);
  }catch{}
 }
 const [img,stamp]=await Promise.all([loadImage(data.image),loadImage(location.origin+'/brand-assets/erthdot-stamp-colour.png')]);
 const font=(size,weight=400)=>ctx.font=weight+' '+size+'px "'+family+'",Montserrat,Arial,sans-serif';
 const draw=(value,x,y,maxWidth,size,weight,leading,maxLines)=>{
  font(size,weight);const out=fitLines(ctx,value,maxWidth,maxLines);
  for(const line of out){ctx.fillText(line,x,y);y+=leading;}return y;
 };
 ctx.fillStyle='#f4f1ea';ctx.fillRect(0,0,1080,1350);
 ctx.fillStyle='#143d29';ctx.fillRect(0,0,1080,16);
 if(stamp){const scale=112/Math.max(stamp.naturalWidth,stamp.naturalHeight);ctx.drawImage(stamp,66,44,stamp.naturalWidth*scale,stamp.naturalHeight*scale);}
 else {ctx.fillStyle='#143d29';font(36,700);ctx.fillText('ERTHDOT',64,115);}
 ctx.fillStyle='#143d29';font(30,700);ctx.fillText('DESIGN STUDIO',206,104);
 let top=178;
 if(img){crop(ctx,img,64,top,952,345);top+=390;}
 ctx.fillStyle='#182a20';
 let y=draw(data.title,64,top+64,952,64,700,74,3)+10;
 if(data.price){ctx.fillStyle='#196140';y=draw(data.price,64,y+20,952,43,700,53,2);}
 ctx.fillStyle='#182a20';
 if(data.description){const available=Math.max(1,Math.min(5,Math.floor((1165-(y+22))/40)+1));y=draw(data.description,64,y+22,952,30,400,40,available)+18;}
 for(const b of data.bullets){font(30,400);const need=lines(ctx,'• '+b,952).length*39;if(y+need>1150){font(25,700);ctx.fillText('See all inclusions on the website.',64,1166);break;}y=draw('• '+b,64,y+8,952,30,400,39,3)+4;}
 ctx.fillStyle='#143d29';ctx.fillRect(0,1220,1080,130);
 ctx.fillStyle='#fff';font(32,700);ctx.fillText('ERTHDOT.COM',64,1283);font(24);ctx.fillText('View details and current terms online',64,1321);
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image export unavailable')),'image/png'));
}
function button(label,action){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);return b;
}
let dialog,oldFocus,objectUrl;
function open(data,opener){
 oldFocus=opener;
 if(dialog?.open)dialog.close();
 if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null;
 dialog=document.createElement('dialog');dialog.className='erd-share-dialog';dialog.setAttribute('aria-label','Share '+data.title);
 const h=document.createElement('h2');h.textContent='Share '+data.title;
 const preview=document.createElement('img');preview.alt='Shareable Erthdot poster';preview.className='erd-share-preview';preview.hidden=true;
 const cap=document.createElement('textarea');cap.readOnly=true;cap.rows=5;cap.value=caption(data);cap.setAttribute('aria-label','Share caption');
 const notice=document.createElement('p');notice.setAttribute('role','status');notice.textContent='Preparing poster…';
 const buttons=document.createElement('div');buttons.className='erd-share-actions';
 const download=button('Download poster',()=>{if(!objectUrl)return;const a=document.createElement('a');a.href=objectUrl;a.download='Erthdot-'+slug(data.title)+'.png';a.click();});
 const share=button('Share image + caption',async()=>{
  if(!file)return;
  try{await navigator.share({files:[file],text:cap.value,title:data.title});notice.textContent='Share action returned. Confirm the result in your chosen app.';}
  catch(err){if(err.name!=='AbortError')notice.textContent='Image sharing is unavailable. Download the poster and copy the caption.';}
 });
 const copy=button('Copy caption',async()=>{try{await navigator.clipboard.writeText(cap.value);notice.textContent='Caption copied.';}catch{cap.focus();cap.select();notice.textContent='Caption selected. Copy it manually.';}});
 let file=null;download.disabled=true;share.disabled=true;share.hidden=true;
 const whats=document.createElement('a');whats.className='erd-share-whatsapp';whats.textContent='WhatsApp caption only';whats.href='https://wa.me/?text='+encodeURIComponent(cap.value);whats.target='_blank';whats.rel='noopener noreferrer';
 buttons.append(download,share,copy,whats,button('Close',()=>dialog.close()));dialog.append(h,preview,cap,notice,buttons);
 const thisDialog=dialog;dialog.addEventListener('close',()=>{if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}thisDialog.remove();oldFocus?.focus();});
 document.body.append(dialog);dialog.showModal();
 poster(data).then(blob=>{
  if(dialog!==thisDialog||!thisDialog.open)return;
  objectUrl=URL.createObjectURL(blob);preview.src=objectUrl;preview.hidden=false;download.disabled=false;
  if(typeof File==='function'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
   file=new File([blob],'Erthdot-'+slug(data.title)+'.png',{type:'image/png'});
   if(navigator.canShare({files:[file]})){share.hidden=false;share.disabled=false;}
  }
  notice.textContent='Download the poster and copy the caption, or share directly if your device supports it. Review before sending.';
 }).catch(()=>{notice.textContent='Poster unavailable. You can still copy the caption and website link.';});
}
function attach(node,type,host=node){
 if(!read(node,type)||host.querySelector(':scope > .erd-share-button'))return;
 const b=button('⋯',event=>{event.preventDefault();event.stopPropagation();const data=read(node,type);if(data)open(data,b);});
 b.className='erd-share-button';b.setAttribute('aria-label','Share '+read(node,type).title);
 b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation();});
 host.classList.add('erd-share-host');host.insertBefore(b,host.firstChild);
}
function init(){
 document.querySelectorAll('section.shop-section').forEach(s=>{const h=s.querySelector('.shop-banner-copy');if(h)attach(h,'section',h);});
 document.querySelectorAll('.svc-card').forEach(n=>attach(n,'package'));
 document.querySelectorAll('.ala-card').forEach(n=>attach(n,'ala'));
 // A nested button would be invalid inside a home card link: only supply independent section action here.
 document.querySelectorAll('#gallery,#services,#resources').forEach(n=>{const h=n.querySelector('.section-inner');if(h)attach(n,'section',h);});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
