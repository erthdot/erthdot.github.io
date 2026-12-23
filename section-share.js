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

const POSTER_FORMATS={square:{width:1080,height:1080,label:'Square · 1:1'},portrait:{width:1080,height:1350,label:'Portrait · 4:5'}};
const POSTER_PALETTES={
 logos:{label:'Logo design',background:'#EF761B',foreground:'#0f0800',imageLeft:false},
 brandkits:{label:'Company branding',background:'#f4f1ea',foreground:'#141410',imageLeft:true},
 social:{label:'Social media',background:'#0c2426',foreground:'#ffffff',imageLeft:false},
 websites:{label:'Website design',background:'#dcefe9',foreground:'#0f2b22',imageLeft:true},
 gallery:{label:'Portfolio',background:'#DCEFE9',foreground:'#102C22'},
 resources:{label:'Free resources',background:'#DCEFE9',foreground:'#102C22'},
 services:{label:'Design services',background:'#DCEFE9',foreground:'#102C22'}
};
function posterSize(format){return POSTER_FORMATS[format]||POSTER_FORMATS.square;}
function renderPoster(ctx,data,format,img,stamp,family='Montserrat'){
 const {width:W,height:H}=posterSize(format),M=64,inner=W-M*2,portrait=H>W;
 const p=POSTER_PALETTES[data.category]||POSTER_PALETTES.services;
 const ink='#16382A',paper='#F6F5F0',muted='#526159',green='#1A7047';
 const font=(size,weight=400)=>{ctx.font=weight+' '+size+'px "'+family+'",Montserrat,Arial,sans-serif';};
 function rounded(x,y,w,h,r){const rr=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+rr,y);ctx.lineTo(x+w-rr,y);ctx.quadraticCurveTo(x+w,y,x+w,y+rr);ctx.lineTo(x+w,y+h-rr);ctx.quadraticCurveTo(x+w,y+h,x+w-rr,y+h);ctx.lineTo(x+rr,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-rr);ctx.lineTo(x,y+rr);ctx.quadraticCurveTo(x,y,x+rr,y);ctx.closePath();}
 function text(value,x,y,maxWidth,size,weight,leading,limit,color){
  font(size,weight);const wrapped=fitLines(ctx,value,maxWidth,limit);ctx.fillStyle=color;
  wrapped.forEach((line,i)=>ctx.fillText(line,x,y+i*leading));return y+wrapped.length*leading;
 }
 function contain(image,x,y,w,h){const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;if(!iw||!ih)return;const scale=Math.min(w/iw,h/ih);ctx.drawImage(image,x+(w-iw*scale)/2,y+(h-ih*scale)/2,iw*scale,ih*scale);}
 ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
 if(stamp){contain(stamp,M,46,64,64);ctx.fillStyle=ink;font(37,700);ctx.fillText('ERTHDOT',M+80,93);}
 else {ctx.fillStyle=ink;font(37,700);ctx.fillText('ERTHDOT',M,93);}

 // Feature panel follows the original category colour and supplied portfolio artwork.
 const top=142,hasImg=!!img,panelH=hasImg?(portrait?700:508):(portrait?490:374),panelW=inner;
 const imageH=hasImg?(portrait?472:300):0,imageBottom=top+imageH;
 const tx=M+36,price=clean(data.price,100),amount=price.match(/^(K[\d,]+\+?)(?:\s+(.*))?$/i);
 const titleW=price?panelW-398:panelW-72;
 rounded(M,top,panelW,panelH,26);ctx.fillStyle=p.background;ctx.fill();
 if(hasImg){
  // Use the website's MOBILE card composition: full-width artwork above the
  // title/price, with its bottom fading directly into the category colour.
  const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  const scale=Math.max(panelW/iw,imageH/ih),sw=panelW/scale,sh=imageH/scale;
  const focal=data.category==='social'?.25:.50;
  const sy=Math.min(ih-sh,Math.max(0,(ih-sh)*focal));
  ctx.save();rounded(M,top,panelW,panelH,26);ctx.clip();
  ctx.drawImage(img,(iw-sw)/2,sy,sw,sh,M,top,panelW,imageH);
  const fade=ctx.createLinearGradient(M,imageBottom-imageH*.28,M,imageBottom);
  fade.addColorStop(0,p.background+'00');fade.addColorStop(1,p.background);
  ctx.fillStyle=fade;ctx.fillRect(M,imageBottom-imageH*.28,panelW,imageH*.28);
  ctx.restore();
 }
 const label=p.label.toUpperCase(),labelY=imageBottom+40;
 font(23,700);ctx.fillStyle=p.foreground;ctx.fillText(label,tx,labelY);
 const titleY=imageBottom+104;let titleSize=portrait?64:59,wrapped;
 for(;titleSize>=42;titleSize-=2){font(titleSize,700);wrapped=lines(ctx,data.title,titleW);if(wrapped.length<=2&&clean(data.title).split(' ').every(word=>ctx.measureText(word).width<=titleW))break;}
 const titleLeading=Math.round(titleSize*1.10);
 text(data.title,tx,titleY,titleW,titleSize,700,titleLeading,2,p.foreground);
 if(price){
  const px=M+panelW-36,priceW=302,priceY=imageBottom+106;
  ctx.textAlign='right';ctx.fillStyle=p.foreground;
  if(amount){font(50,700);if(ctx.measureText(amount[1]).width>priceW)font(43,700);ctx.fillText(amount[1],px,priceY);
    if(amount[2])text(amount[2],px,priceY+36,priceW,25,400,31,2,p.foreground);}
  else text(price==='Enquire'?'Request a quote':price,px,priceY,priceW,31,700,39,2,p.foreground);
  ctx.textAlign='left';
 }
 // Give the inclusions explicit visual breathing room; the unabridged caption
 // contains every package detail if a long list cannot fit the poster cleanly.
 const footerTop=H-112,bodyTop=top+panelH+49,bodyEnd=footerTop-28;
 const bullets=(data.bullets||[]).filter(Boolean),bodyLabel=bullets.length||data.price?'WHAT’S INCLUDED':'ABOUT THIS SERVICE';
 font(25,700);ctx.fillStyle=green;ctx.fillText(bodyLabel,M,bodyTop);
 const start=bodyTop+48;
 if(bullets.length){
  const single=bullets.length<=(portrait?4:3),cols=single?1:2,gap=48,cw=(inner-gap*(cols-1))/cols;
  const bodySize=single?(portrait?37:34):(portrait?32:29),leading=single?(portrait?49:43):(portrait?41:37);
  const maxPerCol=Math.ceil(bullets.length/cols);let omitted=false,bottom=start;
  for(let col=0;col<cols;col++){
   let y=start;const group=bullets.slice(col*maxPerCol,(col+1)*maxPerCol);
   for(const bullet of group){
    font(bodySize,400);const rows=lines(ctx,bullet,cw-26),lastLine=y+(rows.length-1)*leading;
    if(lastLine>bodyEnd){omitted=true;continue;}
    const x=M+col*(cw+gap);ctx.fillStyle=green;ctx.beginPath();ctx.arc(x+5,y-10,4.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=ink;rows.forEach((row,i)=>ctx.fillText(row,x+24,y+i*leading));
    bottom=Math.max(bottom,lastLine);y+=rows.length*leading+(single?14:13);
   }
  }
  if(omitted){font(24,700);ctx.fillStyle=muted;ctx.fillText('Full inclusions in caption',M,footerTop-18);}
  else if(data.description&&bottom+55<bodyEnd){
    font(30,400);const detail=lines(ctx,data.description,inner);if(bottom+50+(detail.length-1)*39<=bodyEnd)text(data.description,M,bottom+50,inner,30,400,39,detail.length,muted);
  }
 }else{
  const desc=data.description||'Explore Erthdot’s design services and resources.';
  const bodySize=desc.length<95?(portrait?43:39):34,leading=Math.round(bodySize*1.30);
  const count=Math.max(2,Math.floor((bodyEnd-start)/leading)+1);
  text(desc,M,start,inner,bodySize,400,leading,Math.min(count,portrait?7:4),ink);
 }
 // Same baseline and generous safe area on both social aspect ratios.
 ctx.fillStyle=ink;ctx.fillRect(0,footerTop,W,112);
 ctx.fillStyle='#fff';font(32,700);ctx.fillText('ERTHDOT.COM',M,footerTop+49);
 font(23,400);ctx.fillText('Explore packages and request a quote',M,footerTop+83);
 ctx.textAlign='right';font(25,700);ctx.fillText('WHATSAPP',W-M,footerTop+46);
 font(25,400);ctx.fillText('+260 971 009 632',W-M,footerTop+82);ctx.textAlign='left';
}

if(typeof module==='object'&&module.exports){module.exports={slug,caption,safeImage,lines,fitLines,renderPoster,posterSize};return;}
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
 return {title,price,description,bullets,url,category:section.id,image:safeImage(img?.currentSrc||img?.getAttribute('src'),location.origin)};
}
async function loadImage(src){
 if(!src)return null;
 return new Promise(resolve=>{
  const image=new Image();const timer=setTimeout(()=>resolve(null),4000);
  image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);resolve(null);}; image.src=src;
 });
}
let posterFonts;
async function poster(data,format){
 const canvas=document.createElement('canvas'),size=posterSize(format);canvas.width=size.width;canvas.height=size.height;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 const family='Erthdot Poster Montserrat';
 if(document.fonts&&typeof FontFace==='function'){
  if(!posterFonts)posterFonts=(async()=>{try{
    const bold=new FontFace(family,'url(/billing-montserrat-bold.ttf)',{weight:'700'});
    const regular=new FontFace(family,'url(/billing-montserrat-regular.ttf)',{weight:'400'});
    await Promise.all([bold.load(),regular.load()]);document.fonts.add(bold);document.fonts.add(regular);
  }catch{}})();
  await posterFonts;
 }
 const [img,stamp]=await Promise.all([loadImage(data.image),loadImage(location.origin+'/brand-assets/erthdot-stamp-colour.png')]);
 renderPoster(ctx,data,format,img,stamp,family);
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
 const formatRow=document.createElement('label');formatRow.className='erd-format-row';formatRow.textContent='Poster size';const format=document.createElement('select');format.setAttribute('aria-label','Poster size');for(const [key,value] of Object.entries(POSTER_FORMATS)){const opt=document.createElement('option');opt.value=key;opt.textContent=value.label+' · '+value.width+' × '+value.height;format.append(opt);}formatRow.append(format);
 const cap=document.createElement('textarea');cap.readOnly=true;cap.rows=5;cap.value=caption(data);cap.setAttribute('aria-label','Share caption');
 const notice=document.createElement('p');notice.setAttribute('role','status');notice.textContent='Preparing poster…';
 const buttons=document.createElement('div');buttons.className='erd-share-actions';
 const download=button('Download poster',()=>{if(!objectUrl)return;const a=document.createElement('a');a.href=objectUrl;a.download='Erthdot-'+slug(data.title)+'-'+format.value+'.png';a.click();});
 const share=button('Share image + caption',async()=>{
  if(!file)return;
  try{await navigator.share({files:[file],text:cap.value,title:data.title});notice.textContent='Share action returned. Confirm the result in your chosen app.';}
  catch(err){if(err.name!=='AbortError')notice.textContent='Image sharing is unavailable. Download the poster and copy the caption.';}
 });
 const copy=button('Copy caption',async()=>{try{await navigator.clipboard.writeText(cap.value);notice.textContent='Caption copied.';}catch{cap.focus();cap.select();notice.textContent='Caption selected. Copy it manually.';}});
 let file=null;download.disabled=true;share.disabled=true;share.hidden=true;
 const whats=document.createElement('a');whats.className='erd-share-whatsapp';whats.textContent='WhatsApp caption only';whats.href='https://wa.me/?text='+encodeURIComponent(cap.value);whats.target='_blank';whats.rel='noopener noreferrer';
 buttons.append(download,share,copy,whats,button('Close',()=>dialog.close()));dialog.append(h,formatRow,preview,cap,notice,buttons);
 const thisDialog=dialog;dialog.addEventListener('close',()=>{if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}thisDialog.remove();oldFocus?.focus();});
 document.body.append(dialog);dialog.showModal();
 let revision=0;
 function generate(){const ticket=++revision;download.disabled=true;share.disabled=true;share.hidden=true;file=null;preview.hidden=true;notice.textContent='Preparing '+POSTER_FORMATS[format.value].label+' poster…';if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
 poster(data,format.value).then(blob=>{
  if(dialog!==thisDialog||!thisDialog.open||ticket!==revision)return;
  objectUrl=URL.createObjectURL(blob);preview.src=objectUrl;preview.hidden=false;download.disabled=false;
  if(typeof File==='function'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
   file=new File([blob],'Erthdot-'+slug(data.title)+'-'+format.value+'.png',{type:'image/png'});
   if(navigator.canShare({files:[file]})){share.hidden=false;share.disabled=false;}
  }
  notice.textContent='Download the poster and copy the caption, or share directly if your device supports it. Review before sending.';
 }).catch(()=>{if(ticket===revision)notice.textContent='Poster unavailable. You can still copy the caption and website link.';});}
 format.addEventListener('change',generate);generate();
}
function attach(node,type,host=node){
 if(!read(node,type)||host.querySelector(':scope > .erd-share-button, :scope > .erd-share-title-row > .erd-share-button'))return;
 const b=button('⋯',event=>{event.preventDefault();event.stopPropagation();const data=read(node,type);if(data)open(data,b);});
 b.className='erd-share-button';b.setAttribute('aria-label','Share '+read(node,type).title);
 b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation();});
 host.classList.add('erd-share-host');
 const title=host.querySelector(':scope > .svc-name, :scope > .ala-name, :scope > h2');
 if(title){const row=document.createElement('div');row.className='erd-share-title-row';host.insertBefore(row,title);row.append(title,b);}else host.insertBefore(b,host.firstChild);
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
