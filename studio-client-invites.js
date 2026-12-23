(function(root){
  'use strict';
  const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);
  const validToken = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  const emailAddress = value => String(value || '').trim().toLowerCase();
  const validEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  function token() {
    return Array.from(root.crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2,'0')).join('');
  }
  function link(origin,id,key) {
    if (!validId(id) || !validToken(key)) throw Error('Invalid invitation');
    const url=new URL('/client-preview.html',origin);
    url.searchParams.set('id',id);
    url.hash='invite='+key;
    return url.href;
  }
  async function issue(db,api,id,email,key) {
    email=emailAddress(email);
    if(!validId(id)||!validEmail(email)||!validToken(key))throw Error('Invalid invitation details');
    const preview=api.doc(db,'previews',id), invite=api.doc(db,'previewInvites',id);
    await api.runTransaction(db,async tx=>{
      const snap=await tx.get(preview);
      if(!snap.exists()||snap.data().published!==false||snap.data().clientUid)throw Error('Project already assigned or missing');
      tx.set(invite,{email,token:key,createdAt:api.serverTimestamp()});
    });
  }
  async function claim(db,api,id,key,uid) {
    if(!validId(id)||!validToken(key)||!uid)throw Error('Invalid invitation');
    const batch=api.writeBatch(db);
    batch.update(api.doc(db,'previews',id),{clientUid:uid,published:true});
    batch.update(api.doc(db,'previewInvites',id),{acceptedBy:uid,proof:key});
    await batch.commit();
  }
  const api={validId,validToken,emailAddress,validEmail,token,link,issue,claim};
  if(typeof module==='object' && module.exports)module.exports=api;
  else root.studioClientInvites=api;
})(globalThis);
