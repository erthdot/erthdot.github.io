// Candidate: separate free Workers service with SQLite Durable Object.
// No service account credentials, no automatic client subscription.
import {providerEndpoint} from './push-policy.mjs';
import {generateKeyPairSync, sign} from 'node:crypto';
import {Buffer} from 'node:buffer';
const FIRESTORE='https://firestore.googleapis.com/v1/projects/erthdot26-website/databases/(default)/documents/';
const ORIGINS=new Set(['https://erthdot.com','https://www.erthdot.com']);
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const MINUTE=60000;
const response=(body,status=200,origin='')=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...(ORIGINS.has(origin)?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})}});
const validString=x=>typeof x==='string'&&x.length>0;
class Failure extends Error{constructor(status,message){super(message);this.status=status}}
async function doc(path,token,fetcher){
 const r=await fetcher(FIRESTORE+path.split('/').map(encodeURIComponent).join('/'),{headers:{Authorization:token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 if([401,403,404].includes(r.status))return null;
 if(!r.ok)throw new Failure(503,'Could not verify current project access.');
 return (await r.json()).fields||{};
}
function actorFromVerifiedToken(header){
 // Only called AFTER Firestore successfully verifies the exact same bearer token.
 let claims;
 try{claims=JSON.parse(Buffer.from(header.slice(7).split('.')[1],'base64url').toString())}catch{throw new Failure(401,'Invalid sign-in session.')}
 if(!ID.test(claims.sub||'')||claims.email_verified!==true||claims.aud!=='erthdot26-website')throw new Failure(401,'Verified email sign-in required.');
 return claims.sub;
}
function f(fields,key,type){return fields?.[key]?.[type]}
async function authorize(req,project,fetcher){
 const token=req.headers.get('Authorization')||'';
 if(!/^Bearer [\w.-]{20,8192}$/.test(token))throw new Failure(401,'Sign in first.');
 const fields=await doc('previews/'+project,token,fetcher);
 if(!fields)throw new Failure(403,'Project access required.');
 const actor=actorFromVerifiedToken(token),client=f(fields,'clientUid','stringValue'),published=f(fields,'published','booleanValue'),archived=f(fields,'archived','booleanValue');
 if(!published||archived===true||!validString(client))throw new Failure(403,'Project access is not active.');
 const owner=!!await doc('studioAccess/owner',token,fetcher);
 if(!owner&&actor!==client)throw new Failure(403,'Project access required.');
 return {actor,client,role:owner?'Erthdot':'Client',token,fields};
}
function verifiedEvent(fields,kind,actor,now=Date.now()){
 if(!fields)return null;
 const date=f(fields,kind==='task'?'updatedAt':kind==='milestone'?'progressUpdatedAt':'createdAt','timestampValue');
 const time=Date.parse(date);
 if(!Number.isFinite(time)||time>now+5000||now-time>5*MINUTE)return null;
 if(kind==='task'&&(f(fields,'updatedBy','stringValue')!==actor.role||typeof f(fields,'done','booleanValue')!=='boolean'))return null;
 if(kind==='comment'&&(f(fields,'authorUid','stringValue')!==actor.actor||f(fields,'role','stringValue')!==actor.role))return null;
 if(kind==='milestone'&&(actor.role!=='Erthdot'||f(fields,'progressUpdatedBy','stringValue')!==actor.actor||![0,50,75,100].includes(Number(f(fields,'progress','integerValue')))))return null;
 return date;
}
async function smallJSON(req){
 const contentLength=req.headers.get('Content-Length');
 if(contentLength&&(!/^\d+$/.test(contentLength)||Number(contentLength)>5000))throw new Failure(413,'Request too large.');
 if(!req.body)throw new Failure(400,'Missing request.');
 const reader=req.body.getReader();let total=0,parts=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>5000){await reader.cancel();throw new Failure(413,'Request too large.')}parts.push(value);}}finally{reader.releaseLock()}
 try{return JSON.parse(Buffer.concat(parts.map(p=>Buffer.from(p))).toString('utf8'))}catch{throw new Failure(400,'Invalid request.')}
}
async function route(req,env,fetcher=fetch){
 const origin=req.headers.get('Origin')||'';
 if(!ORIGINS.has(origin))return response({error:'Open Erthdot Client Space.'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin'}});
 try{
  const path=new URL(req.url).pathname.match(/^\/api\/push\/([\w-]{1,128})\/(key|subscribe|unsubscribe|notify)$/);
  if(!path||!env.PUSH_STATE)throw new Failure(404,'Push service is unavailable.');
  const [,project,op]=path;
  if((op==='key'&&req.method!=='GET')||(op!=='key'&&req.method!=='POST'))throw new Failure(405,'Method not allowed.');
  const actor=await authorize(req,project,fetcher);
  const body=op==='key'?{}:await smallJSON(req);
  if(!body||typeof body!=='object')throw new Failure(400,'Invalid request.');
  let command={op,project,actor:actor.actor,role:actor.role,client:actor.client};
  if(op==='subscribe'||op==='unsubscribe'){
   const endpoint=providerEndpoint(body.endpoint);
   if(!endpoint)throw new Failure(400,'Unsupported notification provider.');
   command.endpoint=endpoint;
   if(op==='subscribe'&&actor.role==='Erthdot'&&!await doc('previews/'+project+'/notificationOwnerProof/'+actor.actor,actor.token,fetcher))throw new Failure(403,'Creator notification enrollment is incomplete.');
  }else if(op==='notify'){
   const {kind,id}=body;
   if(!['task','comment','milestone'].includes(kind)||!ID.test(id||''))throw new Failure(400,'Invalid update.');
   const fields=kind==='milestone'?(id===project?actor.fields:null):await doc('previews/'+project+'/'+(kind==='task'?'tasks':'comments')+'/'+id,actor.token,fetcher);
   const event=verifiedEvent(fields,kind,actor);
   if(!event)throw new Failure(409,'No recent authorized update was verified.');
   command.eventKey=[project,kind,id,event].join(':');command.token=actor.token;
   // Do not send text or URLs from untrusted callers. The DO receives only an event key.
  }
  const state=env.PUSH_STATE.get(env.PUSH_STATE.idFromName('erthdot-client-push-v1'));
  const r=await state.fetch(new Request('https://private-internal.invalid/push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}));
  return response(await r.json(),r.status,origin);
 }catch(e){return response({error:e instanceof Failure?e.message:'Notification service unavailable.'},e instanceof Failure?e.status:503,origin)}
}
const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
async function deliver(endpoint,keys,fetcher=fetch){
 const u=new URL(endpoint),body=b64({typ:'JWT',alg:'ES256'})+'.'+b64({aud:u.origin,sub:'mailto:caleb@erthdot.com',exp:Math.floor(Date.now()/1000)+3600});
 const signature=sign('sha256',Buffer.from(body),{key:keys.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
 const r=await fetcher(endpoint,{method:'POST',redirect:'error',headers:{Authorization:'vapid t='+body+'.'+signature+', k='+keys.publicKey,TTL:'3600',Urgency:'normal'},body:new Uint8Array(0),signal:AbortSignal.timeout(10000)});
 return r.status;
}
function createKeys(){
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),pub=pair.publicKey.export({format:'jwk'});
 return {publicKey:Buffer.concat([Buffer.from([4]),Buffer.from(pub.x,'base64url'),Buffer.from(pub.y,'base64url')]).toString('base64url'),privateKey:pair.privateKey.export({type:'pkcs8',format:'pem'}).toString()}
}
// SQLite-backed single DO: event claim is a synchronous database operation before
// any outbound sends. Guarantees at-most-once dispatch attempts, not delivery.
// No public route accepts a subscription record or notification without auth.
export class PushState {
 constructor(ctx){
  this.ctx=ctx;this.sql=ctx.storage.sql;
  this.sql.exec('CREATE TABLE IF NOT EXISTS push_keys(id INTEGER PRIMARY KEY, data TEXT)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS push_subs(project TEXT NOT NULL, actor TEXT NOT NULL, role TEXT NOT NULL, endpoint TEXT NOT NULL, PRIMARY KEY(project,actor,endpoint))');
  this.sql.exec('CREATE TABLE IF NOT EXISTS push_events(id TEXT PRIMARY KEY, created INTEGER)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS push_rate(actor TEXT NOT NULL, project TEXT NOT NULL, minute INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(actor,project,minute))');
 }
 keys(){
  let row=this.sql.exec('SELECT data FROM push_keys WHERE id=1').toArray()[0];if(row)return JSON.parse(row.data);
  const keys=createKeys();this.sql.exec('INSERT INTO push_keys VALUES(1,?)',JSON.stringify(keys));return keys;
 }
 async fetch(req){
  const input=await req.json();const {op,project,actor,role,client,endpoint,eventKey,token}=input;
  if(op==='key')return response({publicKey:this.keys().publicKey});
  if(op==='subscribe'){
   const n=this.sql.exec('SELECT COUNT(*) AS n FROM push_subs WHERE project=? AND actor=?',project,actor).toArray()[0].n;
   const same=this.sql.exec('SELECT endpoint FROM push_subs WHERE project=? AND actor=? AND endpoint=?',project,actor,endpoint).toArray().length;
   if(n>=6&&!same)return response({error:'Device limit reached.'},429);
   this.sql.exec('DELETE FROM push_subs WHERE endpoint=? AND actor<>?',endpoint,actor);
   this.sql.exec('INSERT OR REPLACE INTO push_subs VALUES(?,?,?,?)',project,actor,role,endpoint);
   return response({enabled:true});
  }
  if(op==='unsubscribe'){this.sql.exec('DELETE FROM push_subs WHERE project=? AND actor=? AND endpoint=?',project,actor,endpoint);return response({enabled:false});}
  if(op!=='notify')return response({error:'Unsupported operation.'},400);
  // Synchronous check/insert without any awaits; all sends run only after claim.
  this.sql.exec('DELETE FROM push_events WHERE created<?',Date.now()-24*60*MINUTE);
  if(this.sql.exec('SELECT id FROM push_events WHERE id=?',eventKey).toArray().length)return response({accepted:true,duplicate:true});
  const minute=Math.floor(Date.now()/MINUTE);
  this.sql.exec('DELETE FROM push_rate WHERE minute<?',minute-60);
  const rate=this.sql.exec('SELECT SUM(n) AS n FROM push_rate WHERE actor=? AND project=?',actor,project).toArray()[0].n||0;
  if(rate>=30)return response({error:'Notification limit reached. Project changes remain saved.'},429);
  this.sql.exec('INSERT INTO push_rate VALUES(?,?,?,1) ON CONFLICT(actor,project,minute) DO UPDATE SET n=n+1',actor,project,minute);
  this.sql.exec('INSERT INTO push_events VALUES(?,?)',eventKey,Date.now());
  // Reverify assignment and every owner proof using the caller's token.
  // Token stays in memory for this request only; it is never stored in SQLite.
  const current=await doc('previews/'+project,token,fetch);
  if(!current||f(current,'published','booleanValue')!==true||f(current,'archived','booleanValue')===true||f(current,'clientUid','stringValue')!==client)return response({error:'Project access changed.'},403);
  const rows=this.sql.exec('SELECT actor,role,endpoint FROM push_subs WHERE project=? AND actor<>? AND ((role=? AND actor=?) OR role=?)',project,actor,'Client',client,'Erthdot').toArray();
  const authorized=[];
  for(const row of rows){
   if(row.role==='Erthdot'&&!await doc('previews/'+project+'/notificationOwnerProof/'+row.actor,token,fetch))continue;
   authorized.push(row);
  }
  const keys=this.keys();
  this.ctx.waitUntil(Promise.allSettled([...new Map(authorized.map(r=>[r.endpoint,r])).values()].map(async row=>{
   const status=await deliver(row.endpoint,keys);
   if([404,410].includes(status))this.sql.exec('DELETE FROM push_subs WHERE project=? AND endpoint=?',project,row.endpoint);
  })));
  return response({accepted:true});
 }
}
export default {fetch(req,env){return route(req,env,fetch)}};
export {route, verifiedEvent};
