import {mountPushPanel} from './push-client.mjs';
import {stageCounts,checklistGroups} from './workspace-layout.mjs';
import { mountPrivatePreviewPanel } from './private-preview-panel.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
let installPrompt=null;
export function setUpInstall(){
 if('serviceWorker' in navigator) navigator.serviceWorker.register('/client-space-sw.js',{scope:'/client-preview.html'}).catch(()=>{});
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
 window.addEventListener('appinstalled',()=>{$('clientInstall').hidden=true;installPrompt=null;});
 $('clientInstallButton').onclick=async()=>{if(installPrompt){try{await installPrompt.prompt();await installPrompt.userChoice;}finally{installPrompt=null;$('clientInstall').hidden=true;}}else $('clientInstallHelp').hidden=false;};
 $('clientInstallLater').onclick=()=>{$('clientInstall').hidden=true;try{sessionStorage.setItem('erthdot-install-dismissed','1');}catch{}};
}
export function offerInstall(){if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;try{if(sessionStorage.getItem('erthdot-install-dismissed'))return;}catch{}$('clientInstall').hidden=false;}
export function showProjects(snap){const box=$('clientProjectList');box.replaceChildren();for(const d of snap.docs){const p=d.data();if(p.archived===true)continue;const row=el('p');const a=el('a',(p.projectTitle||'Project')+' · '+(p.progress||0)+'%');a.href='/client-preview.html?id='+encodeURIComponent(d.id);row.append(a);box.append(row);}if(!box.children.length)box.append(el('p','No projects assigned yet. Ask Erthdot to send your personal invitation.'));$('clientProjects').hidden=false;}
export function openWorkspace(db,api,code,user,owner,{readOnly=false,clientAccess=true}={}){
 owner=owner&&!readOnly;
 const box=$('clientWorkspace'),taskList=$('workspaceTasks'),comments=$('workspaceComments'),feed=$('workspaceFeed');
 box.hidden=false;taskList.replaceChildren();comments.replaceChildren();$('checklistManage').hidden=!owner;$('taskCreate').hidden=!owner;$('taskBulk').hidden=!owner; $('reviewUpload').hidden=!owner;$('reviewMedia').replaceChildren();
 const push=readOnly?{close(){},notify:async()=>false}:mountPushPanel({host:$('projectPushPanel'),user,code,owner,db,api});
 if(readOnly)$('projectPushPanel').replaceChildren(el('p','Notification controls are disabled in this read-only client view.'));
 for(const control of $('workspaceCommentForm').querySelectorAll('textarea,button'))control.disabled=readOnly;
 const role=owner?'Erthdot':'Client',tasks=api.collection(db,'previews',code,'tasks'),discussion=api.collection(db,'previews',code,'comments'),media=api.collection(db,'previews',code,'reviewMedia');
 let alive=true,taskReady=false,commentReady=false,taskCount=0;
 // Endpoint is a fixed, separately provisioned Worker, never supplied by a client or project.
 const privateOrigin='https://erthdotwebsite.caleb-mutale.workers.dev';
 const privateFiles=$('largerPrivatePreviews');
 let closePrivateFiles=()=>{};
 try{if(readOnly&&!clientAccess)privateFiles.textContent='Larger previews are not available to clients until access is enabled.';else closePrivateFiles=mountPrivatePreviewPanel({container:privateFiles,origin:privateOrigin,code,user,owner,readOnly,onFeedback:name=>{if(readOnly)return;const input=$('workspaceComment');input.value='Review: '+name+'\n';$('workspaceDiscussionFold').open=true;input.focus();}})}catch{privateFiles.textContent='Larger private previews are temporarily unavailable.';}

 const tell=t=>{if(alive)feed.textContent=t;};
 const err=()=>{if(alive){taskList.replaceChildren();comments.replaceChildren();$('checklistSummary').replaceChildren(el('p','Checklist summary unavailable.'));tell('Workspace unavailable. Check your connection or ask Erthdot.');}};
 const stops=[];
 stops.push(api.onSnapshot(api.query(tasks,api.orderBy('createdAt','asc'),api.limit(100)),{includeMetadataChanges:true},snapshot=>{
  if(!alive||snapshot.metadata.fromCache)return;const entries=snapshot.docs.map(d=>({id:d.id,...d.data()}));taskCount=entries.length;taskList.replaceChildren();const counts=stageCounts(entries);$('checklistCount').textContent=' · '+counts.done+'/'+counts.total;
  const grid=el('div');grid.className='workspace-count-grid';
  for(const [label,n] of [['Completed',counts.done],['Remaining',counts.open],['Total tasks',counts.total]]){const card=el('div');card.append(el('strong',n),el('span',label));grid.append(card);}
  const progress=el('progress');progress.max=100;progress.value=counts.pct;progress.setAttribute('aria-label','Checklist completion: '+counts.pct+' percent');
  $('checklistSummary').replaceChildren(grid,progress);
  for(const group of checklistGroups(entries)){const section=el('section');section.className='workspace-group';const gc=stageCounts(group.items.map(i=>i.task)),head=el('h4',group.title);const count=el('span',gc.done+' of '+gc.total+' complete');count.className='group-count';head.append(count);section.append(head);taskList.append(section);
  for(const {task:t,label} of group.items){const row=el('label');row.className='workspace-task';const tick=el('input');tick.type='checkbox';tick.checked=t.done;tick.disabled=readOnly;tick.setAttribute('aria-label',t.title);const text=el('span',label);const at=t.updatedAt?.toDate?.();text.append(el('small',(t.done?'Completed':'Open')+' · '+t.updatedBy+(at?' · '+at.toLocaleString():'')));row.append(tick,text);section.append(row);
    tick.onchange=async()=>{if(readOnly||!alive){tick.checked=t.done;return;}const want=tick.checked;tick.disabled=true;try{await api.runTransaction(db,async tx=>{const ref=api.doc(db,'previews',code,'tasks',t.id);const snap=await tx.get(ref);if(!snap.exists()||snap.data().done!==t.done)throw Error('changed');tx.update(ref,{done:want,updatedAt:api.serverTimestamp(),updatedBy:role});});tell('Checklist updated.');push.notify('task',t.id).then(ok=>{if(!ok)tell('Checklist saved. Alert could not be queued.');});}catch{tick.checked=t.done;tell('Not saved; refresh the project and try again.');}finally{tick.disabled=false;}};
    if(owner){const remove=el('button','Remove');remove.type='button';remove.onclick=async e=>{e.preventDefault();if(confirm('Remove this task?'))try{await api.deleteDoc(api.doc(db,'previews',code,'tasks',t.id));}catch{tell('Could not remove task.');}};row.append(remove);}
  }}if(!entries.length)taskList.append(el('p','No checklist tasks yet.'));
  if(taskReady&&snapshot.docChanges().some(c=>c.type==='modified'||c.type==='added'))tell('Checklist changed. Review the latest progress.');else tell('Live workspace connected.');taskReady=true;
 },err));
 stops.push(api.onSnapshot(api.query(discussion,api.orderBy('createdAt','desc'),api.limit(100)),{includeMetadataChanges:true},snapshot=>{
  if(!alive||snapshot.metadata.fromCache)return;comments.replaceChildren();
  for(const d of [...snapshot.docs].reverse()){const p=d.data(),entry=el('article');entry.className='workspace-comment';const date=p.createdAt?.toDate?.();entry.append(el('small',p.role+(date?' · '+date.toLocaleString():'')),el('p',p.text));comments.append(entry);}
  if(!snapshot.docs.length)comments.append(el('p','No comments yet. Start the conversation.'));
  if(commentReady&&snapshot.docChanges().some(c=>c.type==='added'))tell('New feedback in your project.');commentReady=true;
 },err));
 let fileCount=0;
 const mediaBox=$('reviewMedia');
 stops.push(api.onSnapshot(api.query(media,api.orderBy('createdAt','desc'),api.limit(12)),{includeMetadataChanges:true},snapshot=>{
   if(!alive||snapshot.metadata.fromCache)return;fileCount=snapshot.docs.length;mediaBox.replaceChildren();
   for(const d of snapshot.docs){const p=d.data(),row=el('article');row.className='review-file';
     row.append(el('h4',p.caption));
     if(p.kind==='image'&&typeof p.content==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.content)){const img=el('img');img.alt=p.caption;img.draggable=false;img.src=p.content;row.classList.add('preview-media');row.append(img);}
     else if(p.kind==='html'&&typeof p.content==='string'){const iframe=el('iframe');iframe.className='preview-upload-frame';iframe.setAttribute('sandbox','');iframe.referrerPolicy='no-referrer';iframe.title=p.caption;iframe.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; font-src data:; base-uri \'none\'; form-action \'none\'; frame-src \'none\'">'+sanitizeStatic(p.content);row.append(iframe,el('p','Static site preview · interactive scripts disabled'));}
     const feedback=el('button','Comment on this preview');feedback.type='button';feedback.disabled=readOnly;feedback.onclick=()=>{if(readOnly)return;const input=$('workspaceComment');input.value='Review: '+p.caption+'\n';$('workspaceDiscussionFold').open=true;input.focus();};row.append(feedback);if(owner){const remove=el('button','Remove preview');remove.type='button';remove.onclick=async()=>{if(confirm('Remove this preview file?'))try{await api.deleteDoc(api.doc(db,'previews',code,'reviewMedia',d.id));}catch{tell('Could not remove preview.');}};row.append(remove);}
     mediaBox.append(row);
   }
   if(!fileCount)mediaBox.append(el('p','No private review files yet.'));
 },()=>{mediaBox.replaceChildren(el('p','Preview files unavailable.'));}));
 $('reviewUpload').onsubmit=async e=>{e.preventDefault();if(!owner||!alive)return;const file=$('reviewFile').files[0],caption=$('reviewCaption').value.trim();if(!file||!caption)return;if(fileCount>=12){tell('Remove an existing preview before adding another.');return;}const btn=e.currentTarget.querySelector('button');btn.disabled=true;
   try{let kind,content;if(/\.html?$/i.test(file.name)){if(file.size>140000)throw Error('Use a self-contained HTML file under 140 KB.');kind='html';content=await file.text();if(content.length>150000)throw Error('HTML file too large.');}
     else{kind='image';content=await createImagePreview(file);}
     if(!alive)return;
     await api.addDoc(media,{kind,caption,content,createdAt:api.serverTimestamp()});$('reviewCaption').value='';$('reviewFile').value='';tell('Private preview uploaded.');
   }catch(error){tell(error.message||'Could not upload preview.');}finally{btn.disabled=false;}
 };
 $('taskCreate').onsubmit=async e=>{e.preventDefault();if(!owner||!alive)return;if(taskCount>=100){tell('Checklist limit reached.');return;}const input=$('taskTitle'),title=input.value.trim();if(!title)return;const btn=e.currentTarget.querySelector('button');btn.disabled=true;try{await api.addDoc(tasks,{title,done:false,createdAt:api.serverTimestamp(),updatedAt:api.serverTimestamp(),updatedBy:role});input.value='';tell('Task added.');}catch{tell('Task not saved. Try again.');}finally{btn.disabled=false;}};
 $('taskImport').onsubmit=async e=>{e.preventDefault();if(!owner||!alive)return;const input=$('taskImportText'),lines=input.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!lines.length||lines.some(x=>x.length>180)||lines.length+taskCount>100){tell('Use one task per line, max 180 characters and 100 tasks per project.');return;}const btn=e.currentTarget.querySelector('button');btn.disabled=true;try{const batch=api.writeBatch(db);for(const title of lines){batch.set(api.doc(tasks),{title,done:false,createdAt:api.serverTimestamp(),updatedAt:api.serverTimestamp(),updatedBy:role});}await batch.commit();input.value='';tell(lines.length+' checklist tasks added.');}catch{tell('Checklist was not imported. Try again.');}finally{btn.disabled=false;}};
 $('workspaceCommentForm').onsubmit=async e=>{e.preventDefault();if(readOnly||!alive)return;const input=$('workspaceComment'),text=input.value.trim();if(!text)return;const btn=e.currentTarget.querySelector('button');btn.disabled=true;try{const saved=await api.addDoc(discussion,{text,authorUid:user.uid,role,createdAt:api.serverTimestamp()});input.value='';tell('Comment sent.');push.notify('comment',saved.id).then(ok=>{if(!ok)tell('Comment saved. Alert could not be queued.');});}catch{tell('Comment not sent. Check your connection.');}finally{btn.disabled=false;}};
 return ()=>{alive=false;push.close();closePrivateFiles();for(const stop of stops)stop();taskList.replaceChildren();comments.replaceChildren();mediaBox.replaceChildren();$('checklistSummary').replaceChildren();$('projectPushPanel').replaceChildren();$('largerPrivatePreviews').replaceChildren();box.hidden=true;};
}

async function createImagePreview(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('Choose a JPEG, PNG or WebP under 20 MB.');const image=await createImageBitmap(file);try{let scale=Math.min(1,1400/Math.max(image.width,image.height));for(let attempt=0;attempt<5;attempt++){const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(image.width*scale));canvas.height=Math.max(1,Math.floor(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);ctx.save();ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(-Math.PI/7);ctx.font='600 '+Math.max(13,Math.round(canvas.width/27))+'px sans-serif';ctx.textAlign='center';ctx.lineWidth=2;ctx.strokeStyle='#111';ctx.fillStyle='#fff';ctx.globalAlpha=.78;ctx.strokeText('ERTHDOT · PRIVATE REVIEW',0,0);ctx.fillText('ERTHDOT · PRIVATE REVIEW',0,0);ctx.restore();const data=canvas.toDataURL('image/jpeg',.78);if(data.length<=500000)return data;scale*=.75;}throw Error('Could not reduce this image to preview size.');}finally{image.close();}}

function sanitizeStatic(html){const t=document.createElement('template');t.innerHTML=html;for(const node of t.content.querySelectorAll('script,meta,base,link,iframe,object,embed,form,template,svg,math,video,audio,source'))node.remove();for(const node of t.content.querySelectorAll('*')){for(const a of [...node.attributes]){if(a.name.startsWith('on')||['href','srcset','action','formaction','ping','target','background'].includes(a.name)||(a.name==='src'&&!/^data:image\/(png|jpeg|webp);base64,/i.test(a.value)))node.removeAttribute(a.name);}}return t.innerHTML;}
