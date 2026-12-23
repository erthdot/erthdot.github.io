// Review-only client module; set a verified Worker origin at deployment time.
const MAX=20*1024*1024;
const ALLOWED=new Set(['application/pdf','video/mp4','image/jpeg','image/png','application/vnd.erthdot.site+json']);
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const FILE=/^[a-f0-9]{32}$/;
export function createPrivatePreviewClient({origin,project,user,fetcher=fetch}){
 const base=new URL(origin);
 if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash||!base.hostname.endsWith('.workers.dev')||!ID.test(project))throw Error('Private file service has not been configured.');
 const endpoint=base.origin+'/api/private-previews/'+encodeURIComponent(project);
 const urls=new Set(),controller=new AbortController();
 let closed=false;
 const assertOpen=()=>{if(closed)throw Error('Project session ended.')};
 const request=async(path,options={})=>{
  assertOpen(); const token=await user.getIdToken();assertOpen();
  const response=await fetcher(endpoint+path,{...options,signal:controller.signal,redirect:'error',cache:'no-store',credentials:'omit',headers:{...options.headers,Authorization:'Bearer '+token}});
  assertOpen();
  if(!response.ok){let message='Preview files are temporarily unavailable.';try{message=(await response.json()).error||message}catch{}throw Error(message)}
  return response;
 };
 return {
  async list(){const r=await request('');const data=await r.json();assertOpen();return (Array.isArray(data.files)?data.files:[]).filter(f=>FILE.test(f.id)&&ALLOWED.has(f.mime)&&typeof f.name==='string'&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=MAX);},
  async upload(file,title,reviewCopyConfirmed){if(!reviewCopyConfirmed)throw Error('Confirm this is a watermarked review copy, not original production artwork.');if(!file||!ALLOWED.has(file.type)||file.size<1||file.size>MAX)throw Error('Choose a PDF, MP4, JPEG, PNG or packaged website up to 20 MiB.');title=title.trim();if(!title||title.length>120)throw Error('Add a title up to 120 characters.');return (await request('',{method:'POST',headers:{'Content-Type':file.type,'X-Preview-Name':encodeURIComponent(title)},body:file})).json();},
  async open(file){if(!FILE.test(file.id)||!ALLOWED.has(file.mime))throw Error('Unsupported preview.');const r=await request('/'+file.id);if(r.headers.get('Content-Type')!==file.mime)throw Error('Unexpected media format.');const b=await r.blob();assertOpen();if(b.size>MAX||b.size!==file.size)throw Error('Preview size mismatch.');const url=URL.createObjectURL(b);urls.add(url);return url;},
  release(url){if(urls.delete(url))URL.revokeObjectURL(url);},
  async remove(id){if(!FILE.test(id))throw Error('Invalid file.');await request('/'+id,{method:'DELETE'});},
  close(){closed=true;controller.abort();for(const url of urls)URL.revokeObjectURL(url);urls.clear();}
 };
}
