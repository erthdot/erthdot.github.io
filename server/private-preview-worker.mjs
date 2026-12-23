// Candidate-only; requires separate private KV binding. No credentials in source.
const PROD_PROJECT='erthdot26-website';
const ALLOWED=new Set(['https://erthdot.com','https://www.erthdot.com']);
const MAX=20*1024*1024;
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const FILE_ID=/^[a-f0-9]{32}$/;
const MIME=new Set(['application/pdf','video/mp4','image/jpeg','image/png','application/vnd.erthdot.site+json']);
class HttpError extends Error{constructor(status,message){super(message);this.status=status}}
function json(body,status=200,origin){return Response.json(body,{status,headers:headers(origin)})}
function headers(origin){return {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(ALLOWED.has(origin)?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})}}
function tokenFrom(req){
 const h=req.headers.get('Authorization')||'';
 if(!/^Bearer [\w.-]{20,8192}$/.test(h))throw new HttpError(401,'Sign in to your project.');
 return h;
}
async function firestore(path,auth,fetcher=fetch){
 const res=await fetcher('https://firestore.googleapis.com/v1/projects/'+PROD_PROJECT+'/databases/(default)/documents/'+path,{headers:{Authorization:auth},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(res.status===401||res.status===403||res.status===404)return null;
 if(!res.ok)throw new HttpError(503,'Project authorization is temporarily unavailable.');
 return res.json();
}
async function authorize(req,id,write,fetcher){
 const auth=tokenFrom(req);
 // Firebase itself verifies the ID token and checks current rules for the project.
 const project=await firestore('previews/'+encodeURIComponent(id),auth,fetcher);
 if(!project)throw new HttpError(403,'Project access is required.');
 if(write){
   // Owner record is readable only by verified allowlisted administrators.
   const owner=await firestore('studioAccess/owner',auth,fetcher);
   if(!owner)throw new HttpError(403,'Only Erthdot can manage preview files.');
 }else if(project.fields?.archived?.booleanValue===true){
   // An archived project is inaccessible to clients; owners may still review it.
   if(!await firestore('studioAccess/owner',auth,fetcher))throw new HttpError(403,'Project access has ended.');
 }
}
function magic(bytes,mime){
 const a=new Uint8Array(bytes);
 if(mime==='application/vnd.erthdot.site+json'){
  try{
   const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(a));
   return d.version===1&&Object.keys(d).every(k=>['version','pages'].includes(k))&&Array.isArray(d.pages)&&d.pages.length>0&&d.pages.length<=20&&d.pages.every(p=>p&&Object.keys(p).every(k=>['name','html'].includes(k))&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=240&&typeof p.html==='string'&&p.html.length<=MAX);
  }catch{return false}
 }
 if(mime==='application/pdf')return a.length>=5&&String.fromCharCode(...a.slice(0,5))==='%PDF-';
 if(mime==='image/jpeg')return a[0]===255&&a[1]===216&&a[2]===255;
 if(mime==='image/png')return a.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>a[i]===v);
 if(mime==='video/mp4')return a.length>=12&&String.fromCharCode(...a.slice(4,8))==='ftyp';
 return false;
}
async function boundedBody(req){
 const length=req.headers.get('Content-Length');
 if(length&&(!/^\d+$/.test(length)||Number(length)>MAX))throw new HttpError(413,'Maximum preview size is 20 MiB.');
 if(!req.body)throw new HttpError(400,'Select a preview file.');
 const reader=req.body.getReader();let size=0,chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();throw new HttpError(413,'Maximum preview size is 20 MiB.')}chunks.push(value)}}finally{reader.releaseLock()}
 const out=new Uint8Array(size);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length}
 return out.buffer;
}
function titleFrom(req){
 let name;try{name=decodeURIComponent(req.headers.get('X-Preview-Name')||'')}catch{throw new HttpError(400,'Invalid file name.')}
 name=name.normalize('NFKC').replace(/[\u0000-\u001f\u007f\/\\]/g,' ').replace(/\s+/g,' ').trim();
 if(!name||name.length>120)throw new HttpError(400,'Enter a preview name (up to 120 characters).');
 return name;
}
async function handle(req,env,fetcher=fetch){
 const origin=req.headers.get('Origin')||'';
 const url=new URL(req.url);
 if(origin&&!ALLOWED.has(origin))return json({error:'Origin not allowed.'},403);
 if(req.method==='OPTIONS'){
  if(!ALLOWED.has(origin))return json({error:'Origin not allowed.'},403);
  return new Response(null,{status:204,headers:{...headers(origin),'Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type, X-Preview-Name','Access-Control-Max-Age':'600'}})
 }
 try{
  const match=/^\/api\/private-previews\/([^/]+)(?:\/([^/]+))?$/.exec(url.pathname);
  if(!match||!ID.test(match[1])||(match[2]&&!FILE_ID.test(match[2])))throw new HttpError(404,'Not found.');
  const [,project,id]=match;
  if(!env.PRIVATE_PREVIEWS)throw new HttpError(503,'Private storage is not configured.');
  if(!['GET','POST','DELETE'].includes(req.method))throw new HttpError(405,'Method not allowed.');
  if(req.method!=='GET'&&!ALLOWED.has(origin))throw new HttpError(403,'Use the Erthdot Creator Dashboard.');
  await authorize(req,project,req.method!=='GET',fetcher);
  const prefix='preview:'+project+':';
  if(req.method==='POST'){
   if(id)throw new HttpError(405,'Use the project upload action.');
   const mime=(req.headers.get('Content-Type')||'').toLowerCase();
   if(!MIME.has(mime))throw new HttpError(415,'Unsupported preview format.');
   const name=titleFrom(req);
   const existing=await env.PRIVATE_PREVIEWS.list({prefix,limit:21});
   if(existing.keys.length>=20||!existing.list_complete)throw new HttpError(409,'This project has reached its 20-preview limit.');
   const data=await boundedBody(req);
   if(!magic(data,mime))throw new HttpError(415,'File content does not match its preview format.');
   // IDs are server-generated; filenames never determine storage keys.
   const fileId=crypto.randomUUID().replaceAll('-','');
   const metadata={id:fileId,name,mime,size:data.byteLength,createdAt:new Date().toISOString()};
   await env.PRIVATE_PREVIEWS.put(prefix+fileId,data,{metadata});
   return json(metadata,201,origin);
  }
  if(req.method==='DELETE'){
   if(!id)throw new HttpError(405,'Select one preview to remove.');
   await env.PRIVATE_PREVIEWS.delete(prefix+id);
   return new Response(null,{status:204,headers:headers(origin)});
  }
  if(!id){
   const result=await env.PRIVATE_PREVIEWS.list({prefix,limit:21});
   return json({files:result.keys.map(k=>k.metadata).filter(m=>m&&FILE_ID.test(m.id)&&MIME.has(m.mime)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,20)},200,origin);
  }
  const item=await env.PRIVATE_PREVIEWS.getWithMetadata(prefix+id,{type:'arrayBuffer'});
  if(!item.value||!item.metadata)throw new HttpError(404,'Preview not found.');
  if(!MIME.has(item.metadata.mime))throw new HttpError(415,'Unsupported preview format.');
  // Always attachment on the worker origin; the authenticated client fetches
  // a Blob for its controlled media viewer. Do not render user HTML here.
  return new Response(item.value,{headers:{...headers(origin),'Content-Type':item.metadata.mime,'Content-Disposition':'attachment','Content-Security-Policy':"default-src 'none'; sandbox"}})
 }catch(e){return json({error:e instanceof HttpError?e.message:'Private preview service is temporarily unavailable.'},e instanceof HttpError?e.status:503,origin)}
}
export default {fetch(req,env){return handle(req,env,fetch)}};
export {handle,MAX,magic};
