const ORIGIN='https://erthdotwebsite.caleb-mutale.workers.dev';
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const keyBytes=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
const text=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
export function pushApi(user,project){
 if(!ID.test(project))throw Error('Invalid project');
 return async(op,data)=>{
  const token=await user.getIdToken();
  const r=await fetch(ORIGIN+'/api/push/'+encodeURIComponent(project)+'/'+op,{method:op==='key'?'GET':'POST',headers:{Authorization:'Bearer '+token,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{}),cache:'no-store',credentials:'omit',redirect:'error'});
  if(!r.ok){let t='Notifications temporarily unavailable.';try{t=(await r.json()).error||t}catch{}throw Error(t)}
  return r.json();
 };
}
export function mountPushPanel({host,user,code,owner,db,api}){
 let active=true;
 const request=pushApi(user,code);
 const h=text('h3','Project notifications'),status=text('p','Optional alerts when project updates are made.'),on=text('button','Enable alerts'),off=text('button','Turn off alerts for this project');
 on.type=off.type='button';status.setAttribute('role','status');
 host.replaceChildren(h,status,on,off);
 const tell=t=>{if(active)status.textContent=t};
 async function registration(){
  if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window))throw Error('On iPhone, install Client Space using Safari’s Add to Home Screen, then open it and enable alerts.');
  return await navigator.serviceWorker.ready;
 }
 let prepared=null;
 on.disabled=true;
 (async()=>{try{
  const reg=await registration(), {publicKey}=await request('key');
  const sub=await reg.pushManager.getSubscription();
  if(!active)return;
  prepared={reg,publicKey,sub};
  tell('Optional alerts when project updates are made. Enable them on this device.');
  on.disabled=false;
 }catch(e){tell(e.message);}})();
 on.onclick=async()=>{
  if(!prepared||!active)return;
  on.disabled=true;
  try{
   const {reg,publicKey}=prepared;
   let sub=prepared.sub;
   if(Notification.permission==='denied')throw Error('Notifications are blocked. Allow them in browser settings, then reopen Client Space.');
   if(sub&&sub.options.applicationServerKey){
    const expected=keyBytes(publicKey),current=new Uint8Array(sub.options.applicationServerKey);
    if(expected.length!==current.length||expected.some((v,i)=>v!==current[i]))throw Error('This device has an older alert subscription. Remove old browser notification permission, then reopen Client Space.');
   }
   // subscribe() is invoked directly from the user's click. Browser permission
   // is requested by PushManager, with no preceding asynchronous network call.
   if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(publicKey)});
   prepared.sub=sub;
   if(owner){
    const email=user.email?.trim().toLowerCase();if(!email)throw Error('Verified creator account required.');
    const batch=api.writeBatch(db);
    batch.set(api.doc(db,'notificationOwnerBindings',user.uid),{email});
    batch.set(api.doc(db,'previews',code,'notificationOwnerProof',user.uid),{active:true});
    await batch.commit();
   }
   await request('subscribe',{endpoint:sub.endpoint});
   tell('Project alerts enabled on this device. Delivery depends on device/browser permissions.');
  }catch(e){tell(e.message||'Could not enable alerts.')}finally{on.disabled=false}
 };
 off.onclick=async()=>{off.disabled=true;try{const reg=await registration(),sub=await reg.pushManager.getSubscription();if(sub)await request('unsubscribe',{endpoint:sub.endpoint});tell('Alerts turned off for this project.');}catch(e){tell(e.message)}finally{off.disabled=false}};
 // Sign-out does not automatically opt in or send any alert. Explicit off
 // removes this project enrollment while preserving others on the same device.
 return {notify:async(kind,id)=>{try{await request('notify',{kind,id});return true}catch{return false}},close:()=>{active=false;host.replaceChildren()}};
}
