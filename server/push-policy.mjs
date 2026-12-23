// Pure boundary helpers; not an HTTP handler or authentication implementation.
export function providerEndpoint(value){
 if(typeof value!=='string'||value.length>2048||value!==value.trim())return null;
 let url;
 try{url=new URL(value);}catch{return null;}
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash)return null;
 const allowed={
  'fcm.googleapis.com':/^\/fcm\/send\/[A-Za-z0-9:_-]+$/,
  'updates.push.services.mozilla.com':/^\/wpush\/v2\/[A-Za-z0-9_-]+$/,
  'web.push.apple.com':/^\/Q[A-Za-z0-9_-]+$/
 };
 const rule=Object.hasOwn(allowed,url.hostname)?allowed[url.hostname]:null;
 return rule?.test(url.pathname)?url.href:null;
}
export function recipients(preview,ownerUid,actorUid, verifiedCommit){
 if(verifiedCommit!==true||!preview||preview.published!==true||
    ![ownerUid,actorUid,preview.clientUid].every(uid=>typeof uid==='string'&&uid.length>0)||
    ![ownerUid,preview.clientUid].includes(actorUid))return [];
 return [...new Set([ownerUid,preview.clientUid])];
}
