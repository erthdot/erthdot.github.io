import {SITE_MIME,packageSite,renderSitePreview} from './static-site-preview.mjs';
import {createPrivatePreviewClient} from './private-preview-client.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function mountPrivatePreviewPanel({container,origin,code,user,owner,readOnly=false,onFeedback}){
 const api=createPrivatePreviewClient({origin,project:code,user});
 let stopped=false,activeUrl=null,disposeSite=null;
 const title=el('h3','Larger private previews'),status=el('p','Connecting to private file storage…'),list=el('div'),viewer=el('div');
 status.setAttribute('role','status');container.replaceChildren(title,status,list,viewer);
 const message=t=>{if(!stopped)status.textContent=t};
 const closeViewer=()=>{if(disposeSite){disposeSite();disposeSite=null}viewer.replaceChildren();if(activeUrl){api.release(activeUrl);activeUrl=null}};
 const refresh=async()=>{
  try{
   const files=await api.list();if(stopped)return;
   list.replaceChildren();message(files.length+' private review file(s)');
   if(!files.length)list.append(el('p','No larger previews uploaded yet.'));
   for(const file of files){
    const row=el('article');row.className='review-file';row.append(el('h4',file.name),el('p',Math.ceil(file.size/1024)+' KB · '+(file.mime==='video/mp4'?'Video':file.mime==='application/pdf'?'PDF':file.mime===SITE_MIME?'Website':'Image')));
    const view=el('button','View preview');view.type='button';view.onclick=async()=>{
      closeViewer();view.disabled=true;
      try{
       const url=await api.open(file);if(stopped){api.release(url);return}
       closeViewer();activeUrl=url;
       const head=el('h4',file.name),close=el('button','Close preview');close.type='button';close.onclick=closeViewer;
       const note=el('p','Private review copy · Do not reproduce or redistribute.');
       if(file.mime===SITE_MIME){
        const data=await fetch(url).then(r=>r.blob());if(stopped)return;
        viewer.append(head,close,note,el('p','Protected website review · navigate included pages with links or the selector. Uploaded scripts, forms and external connections remain disabled. Full-function websites need a separately protected staging address.'));
        disposeSite=await renderSitePreview(data,viewer,{watermark:'Private review copy · '+(user.email||'Authorized viewer')});
        viewer.scrollIntoView({block:'nearest',behavior:'smooth'});return;
       }
       let media;
       if(file.mime==='video/mp4'){media=el('video');media.controls=true;media.playsInline=true;media.setAttribute('controlsList','nodownload noremoteplayback');media.disablePictureInPicture=true;}
       else if(file.mime==='application/pdf'){media=el('iframe');media.title=file.name;media.setAttribute('sandbox','');media.referrerPolicy='no-referrer';media.style.height='500px';}
       else{media=el('img');media.alt=file.name;media.draggable=false;}
       media.src=url;media.style.width='100%';media.style.maxWidth='100%';
       viewer.append(head,close,note,media);viewer.scrollIntoView({block:'nearest',behavior:'smooth'});
      }catch(e){message(e.message)}finally{view.disabled=false}
    };row.append(view);
    const feedback=el('button','Comment on this preview');feedback.type='button';feedback.disabled=readOnly;feedback.onclick=()=>{if(!readOnly)onFeedback?.(file.name);};row.append(feedback);
    if(owner){const remove=el('button','Remove preview');remove.type='button';remove.onclick=async()=>{if(!confirm('Remove this uploaded review copy?'))return;remove.disabled=true;try{await api.remove(file.id);closeViewer();await refresh()}catch(e){message(e.message)}finally{remove.disabled=false}};row.append(remove)}
    list.append(row);
   }
  }catch(e){closeViewer();list.replaceChildren();message(e.message)}
 };
 if(owner){
  const form=el('form'),label=el('label','Review title'),caption=el('input');caption.required=true;caption.maxLength=120;label.append(caption);
  const fLabel=el('label','PDF, MP4, JPEG or PNG (up to 20 MiB)'),file=el('input');file.type='file';file.required=true;file.accept='application/pdf,video/mp4,image/jpeg,image/png';fLabel.append(file);
  const checkLabel=el('label'),check=el('input');check.type='checkbox';check.required=true;check.style.width='auto';checkLabel.append(check,document.createTextNode(' I have prepared a watermarked review copy, not original artwork.'));
  const submit=el('button','Upload private review');submit.type='submit';
  form.append(label,fLabel,checkLabel,submit);form.onsubmit=async(e)=>{e.preventDefault();submit.disabled=true;try{await api.upload(file.files[0],caption.value,check.checked);form.reset();await refresh();}catch(e){message(e.message)}finally{submit.disabled=false}};
  container.insertBefore(form,list);
  const siteForm=el('form'),siteTitleLabel=el('label','Website preview title'),siteTitle=el('input');siteTitle.required=true;siteTitle.maxLength=120;siteTitleLabel.append(siteTitle);
  const siteFolderLabel=el('label','Choose exported website folder (HTML, CSS, images and fonts, up to 8 MiB)'),folder=el('input');folder.type='file';folder.multiple=true;folder.setAttribute('webkitdirectory','');folder.required=true;siteFolderLabel.append(folder);
  const confirmLabel=el('label'),confirmSite=el('input');confirmSite.type='checkbox';confirmSite.required=true;confirmSite.style.width='auto';confirmLabel.append(confirmSite,document.createTextNode(' This is a prepared client review copy. Internal page links work; uploaded scripts, external assets and forms will be disabled. For full JavaScript features, link an independently protected staging website.'));
  const siteSubmit=el('button','Package and upload website preview');siteSubmit.type='submit';
  siteForm.append(siteTitleLabel,siteFolderLabel,confirmLabel,siteSubmit);
  siteForm.onsubmit=async e=>{e.preventDefault();siteSubmit.disabled=true;try{message('Building protected click-through website preview…');const blob=await packageSite([...folder.files]);if(stopped)return;await api.upload(blob,siteTitle.value,confirmSite.checked);siteForm.reset();await refresh()}catch(e){message(e.message)}finally{siteSubmit.disabled=false}};
  container.insertBefore(siteForm,list);
 }
 const reload=el('button','Refresh previews');reload.type='button';reload.onclick=refresh;container.insertBefore(reload,list);
 refresh();
 return ()=>{stopped=true;closeViewer();api.close();container.replaceChildren()};
}
