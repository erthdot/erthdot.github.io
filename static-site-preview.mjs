export const SITE_MIME='application/vnd.erthdot.site+json';
const RAW_LIMIT=8*1024*1024,OUT_LIMIT=20*1024*1024;
const IMG={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif'};
const FONT={woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf'};
const pathExt=p=>p.split('.').pop().toLowerCase();
export function resolvePath(from,reference){
 if(typeof reference!=='string'||!reference||reference.startsWith('//')||/[\\\u0000-\u001f]/.test(reference)||/^[a-z][a-z\d+.-]*:/i.test(reference))return null;
 let raw=reference.split(/[?#]/)[0];if(!raw)return null;
 try{raw=decodeURIComponent(raw)}catch{return null}
 if(raw.startsWith('//')||/[\\\u0000-\u001f]/.test(raw))return null;
 const stack=raw.startsWith('/')?[]:from.split('/').slice(0,-1);
 for(const part of raw.split('/')){if(!part||part==='.')continue;if(part==='..'){if(!stack.length)return null;stack.pop();}else stack.push(part);}
 return stack.join('/')||null;
}
export function indexFolder(files){
 if(files.length<1||files.length>200)throw Error('Choose a website folder with up to 200 files.');
 let root=null,total=0;const map=new Map();
 for(const file of files){
  const path=file.webkitRelativePath||file.name,parts=path.split('/');
  if(root===null)root=parts[0];
  if(parts[0]!==root||parts.length<2||parts.some(p=>!p||p==='.'||p==='..'||/[\\\u0000-\u001f]/.test(p)))throw Error('Choose one complete website folder.');
  const key=parts.slice(1).join('/');if(map.has(key))throw Error('Duplicate website file.');
  total+=file.size;if(total>RAW_LIMIT)throw Error('Website folder must be under 8 MiB. Export a lighter review copy.');
  map.set(key,file);
 }
 const pages=[...map.keys()].filter(k=>/\.html?$/i.test(k)).sort((a,b)=>a==='index.html'?-1:b==='index.html'?1:a.localeCompare(b));
 if(!pages.length||pages.length>20)throw Error('Use 1–20 HTML pages in the website folder.');
 return {map,pages};
}
// Resolve only links to pages already included in the reviewed folder. Never
// preserve a URL or provide uploaded JavaScript with access to the portal.
export function reviewLink(from,reference,pages){
 if(typeof reference!=='string'||!reference||reference.startsWith('//')||/^[a-z][a-z\d+.-]*:/i.test(reference))return null;
 const page=reference.startsWith('#')?from:resolvePath(from,reference);
 if(!page||!pages.includes(page))return null;
 let anchor='';const at=reference.indexOf('#');
 if(at>=0){try{anchor=decodeURIComponent(reference.slice(at+1))}catch{return null}if(anchor&&!/^[A-Za-z][\w.:-]{0,119}$/.test(anchor))return null;}
 return {page,anchor};
}
async function dataUrl(file,mime){
 const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
 for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return 'data:'+mime+';base64,'+btoa(binary);
}
export function sanitizeMarkup(html){
 const t=document.createElement('template');t.innerHTML=html;
 for(const node of t.content.querySelectorAll('script,meta,base,link,iframe,object,embed,form,template,svg,math,video,audio,source'))node.remove();
 for(const node of t.content.querySelectorAll('*')){
   for(const a of [...node.attributes]){
    const name=a.name.toLowerCase();
    if(name.startsWith('on')||['href','srcset','action','formaction','ping','target','background','autofocus','download','srcdoc','nonce'].includes(name)||(name==='src'&&!/^data:image\/(png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(a.value)))node.removeAttribute(a.name);
   }
 }
 return t.innerHTML;
}
export const SITE_CSP='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; font-src data:; base-uri \'none\'; form-action \'none\'; frame-src \'none\'; connect-src \'none\'">';
export async function packageSite(files){
 const {map,pages}=indexFolder(files),assets=new Map();
 const localAsset=async(from,ref)=>{
  if(/^data:(?:image\/(?:png|jpeg|webp|gif|avif)|font\/(?:woff2?|ttf|otf));base64,[A-Za-z0-9+/=]+$/i.test(ref))return ref;
  const key=resolvePath(from,ref),file=map.get(key);
  if(!file)return '';
  const ext=pathExt(key),mime=IMG[ext]||FONT[ext];if(!mime)return '';
  if(!assets.has(key))assets.set(key,await dataUrl(file,mime));
  return assets.get(key);
 };
 const css=async(from,value)=>{
  // No external resources or CSS imports. Local url() references become data.
  value=value.replace(/@import\s+(?:url\([^)]*\)|"[^"]*"|'[^']*')[^;]*;/gi,'');
  const re=/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi;
  const matches=[...value.matchAll(re)];let out='',last=0;
  for(const m of matches){out+=value.slice(last,m.index);const url=await localAsset(from,(m[1]??m[2]??m[3]).trim());out+='url("'+url+'")';last=m.index+m[0].length;if(out.length>OUT_LIMIT)throw Error('Website preview is too large.');}
  return out+value.slice(last);
 };
 const packed=[];
 for(const page of pages){
  const t=document.createElement('template');t.innerHTML=await map.get(page).text();
  for(const link of t.content.querySelectorAll('link[rel="stylesheet"]')){
   const key=resolvePath(page,link.getAttribute('href')||'');if(key&&map.has(key)&&pathExt(key)==='css'){const style=document.createElement('style');style.textContent=await css(key,await map.get(key).text());link.replaceWith(style);}else link.remove();
  }
  for(const style of t.content.querySelectorAll('style'))style.textContent=await css(page,style.textContent);
  for(const node of t.content.querySelectorAll('[style]'))node.setAttribute('style',await css(page,node.getAttribute('style')));
  for(const image of t.content.querySelectorAll('img[src]'))image.setAttribute('src',await localAsset(page,image.getAttribute('src')));
  // Discard uploaded copies of the bridge attributes; generate only validated links.
  for(const node of t.content.querySelectorAll('[data-review-page],[data-review-anchor]')){node.removeAttribute('data-review-page');node.removeAttribute('data-review-anchor');}
  for(const link of t.content.querySelectorAll('a[href]')){
   const dest=reviewLink(page,link.getAttribute('href'),pages);if(!dest)continue;
   link.setAttribute('data-review-page',dest.page);link.setAttribute('data-review-anchor',dest.anchor);link.setAttribute('role','link');link.setAttribute('tabindex','0');
  }
  packed.push({name:page,html:sanitizeMarkup(t.innerHTML)});
  if(JSON.stringify(packed).length>OUT_LIMIT)throw Error('Website preview is too large. Reduce images or number of pages.');
 }
 const blob=new Blob([JSON.stringify({version:1,pages:packed})],{type:SITE_MIME});
 if(blob.size>OUT_LIMIT)throw Error('Website preview is too big.');
 return blob;
}
function escapeText(value){return String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));}
function safeJs(value){return JSON.stringify(value).replace(/</g,'\\u003c');}
export function renderSitePreview(blob,host,{watermark='Private review copy'}={}){
 return blob.text().then(text=>{
  const data=JSON.parse(text);
  if(data.version!==1||!Array.isArray(data.pages)||!data.pages.length||data.pages.length>20)throw Error('Invalid website preview.');
  const select=document.createElement('select'),frame=document.createElement('iframe'),label=document.createElement('label');label.textContent='Website page ';
  // The uploaded HTML never executes script. Only this fixed bridge is allowed
  // via a fresh CSP nonce; the frame has an opaque origin and no forms, popups,
  // downloads, same-origin access, network connections or top navigation.
  frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.style.width='100%';frame.style.height='560px';frame.style.background='#fff';frame.title='Private website review';
  const names=new Set();
  for(const [i,p] of data.pages.entries()){if(typeof p.name!=='string'||typeof p.html!=='string'||names.has(p.name))throw Error('Invalid website page.');names.add(p.name);const option=document.createElement('option');option.value=String(i);option.textContent=p.name;select.append(option);}
  const channel=crypto.randomUUID();
  let nonce='',disposed=false;
  const show=(anchor='')=>{
   if(disposed)return;nonce=crypto.randomUUID().replace(/-/g,'');
   const policy=SITE_CSP.replace("default-src 'none';","default-src 'none'; script-src 'nonce-"+nonce+"'; object-src 'none'; worker-src 'none';");
   const script='(()=>{const channel='+safeJs(channel)+',anchor='+safeJs(anchor)+';function follow(e){const a=e.target instanceof Element?e.target.closest("a[data-review-page]"):null;if(!a)return;if(e.type==="keydown"&&e.key!=="Enter"&&e.key!==" ")return;e.preventDefault();parent.postMessage({type:"erthdot-review-nav",channel,page:a.getAttribute("data-review-page"),anchor:a.getAttribute("data-review-anchor")||""},"*");}document.addEventListener("click",follow);document.addEventListener("keydown",follow);document.addEventListener("contextmenu",e=>{if(e.target instanceof HTMLImageElement)e.preventDefault()});document.addEventListener("dragstart",e=>{if(e.target instanceof HTMLImageElement)e.preventDefault()});if(anchor)window.addEventListener("DOMContentLoaded",()=>document.getElementById(anchor)?.scrollIntoView());})();';
   const shield='<style>a[data-review-page]{cursor:pointer}a[data-review-page]:focus-visible{outline:3px solid #79af8f!important;outline-offset:3px}img{-webkit-user-drag:none}body::after{content:"";display:block;height:34px}.erthdot-review-mark{position:fixed;z-index:2147483647;bottom:0;left:0;right:0;padding:6px 10px;background:#10241ed9;color:white;text-align:center;font:600 12px/1.4 system-ui,sans-serif;pointer-events:none;overflow-wrap:anywhere}</style><div class="erthdot-review-mark">'+escapeText(watermark).slice(0,500)+'</div>';
   frame.srcdoc=policy+sanitizeMarkup(data.pages[Number(select.value)].html)+shield+'<script nonce="'+nonce+'">'+script+'<\/script>';
  };
  const onMessage=e=>{
   if(disposed||e.source!==frame.contentWindow||e.origin!=='null')return;
   const d=e.data;if(!d||d.type!=='erthdot-review-nav'||d.channel!==channel||typeof d.page!=='string'||!names.has(d.page)||typeof d.anchor!=='string'||(d.anchor&&!/^[A-Za-z][\w.:-]{0,119}$/.test(d.anchor)))return;
   select.value=String(data.pages.findIndex(p=>p.name===d.page));show(d.anchor);
  };
  window.addEventListener('message',onMessage);
  label.append(select);select.onchange=()=>show();host.append(label,frame);show();
  return ()=>{disposed=true;window.removeEventListener('message',onMessage);frame.removeAttribute('srcdoc');frame.remove();label.remove();};
 });
}
