export const SITE_MIME='application/vnd.erthdot.site+json';
const RAW_LIMIT=8*1024*1024,OUT_LIMIT=20*1024*1024;
const IMG={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif'};
const FONT={woff:'font/woff',woff2:'font/woff2'};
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
    if(name.startsWith('on')||['href','srcset','action','formaction','ping','target','background','autofocus','download','srcdoc'].includes(name)||(name==='src'&&!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(a.value)))node.removeAttribute(a.name);
   }
 }
 return t.innerHTML;
}
export const SITE_CSP='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; font-src data:; base-uri \'none\'; form-action \'none\'; frame-src \'none\'; connect-src \'none\'">';
export async function packageSite(files){
 const {map,pages}=indexFolder(files),assets=new Map();
 const localAsset=async(from,ref)=>{
  if(/^data:(?:image\/(?:png|jpeg|webp|gif)|font\/woff2?);base64,[A-Za-z0-9+/=]+$/i.test(ref))return ref;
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
  packed.push({name:page,html:sanitizeMarkup(t.innerHTML)});
  if(JSON.stringify(packed).length>OUT_LIMIT)throw Error('Website preview is too large. Reduce images or number of pages.');
 }
 const blob=new Blob([JSON.stringify({version:1,pages:packed})],{type:SITE_MIME});
 if(blob.size>OUT_LIMIT)throw Error('Website preview is too big.');
 return blob;
}
export function renderSitePreview(blob,host){
 return blob.text().then(text=>{
  const data=JSON.parse(text);
  if(data.version!==1||!Array.isArray(data.pages)||!data.pages.length||data.pages.length>20)throw Error('Invalid website preview.');
  const select=document.createElement('select'),frame=document.createElement('iframe'),label=document.createElement('label');label.textContent='Website page ';
  frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';frame.style.width='100%';frame.style.height='560px';frame.style.background='#fff';frame.title='Static website review';
  for(const [i,p] of data.pages.entries()){if(typeof p.name!=='string'||typeof p.html!=='string')throw Error('Invalid website page.');const option=document.createElement('option');option.value=String(i);option.textContent=p.name;select.append(option);}
  label.append(select);const show=()=>{frame.srcdoc=SITE_CSP+sanitizeMarkup(data.pages[Number(select.value)].html)};select.onchange=show;host.append(label,frame);show();
 });
}
