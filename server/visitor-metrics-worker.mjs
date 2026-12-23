// Aggregate Cloudflare RUM only. A Firebase admin record read is the authorization boundary.
const ORIGINS=new Set(['https://erthdot.com','https://www.erthdot.com']);
const OWNER='https://firestore.googleapis.com/v1/projects/erthdot26-website/databases/(default)/documents/studioAccess/owner';
const ACCOUNT='4a42ece672085e5992de9e5c73003807';
const SITE='2c67b1dddb1b4631b98407013647f2de';
const GRAPHQL='https://api.cloudflare.com/client/v4/graphql';
const HOUR=3600000;
const PERIODS={'24h':24,'7d':168};
const cache=new Map();
function headers(origin){return {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(ORIGINS.has(origin)?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})}}
function reply(body,status,origin){return Response.json(body,{status,headers:headers(origin)})}
function number(x){if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Invalid metric');return Math.round(x)}
function rows(data,field,label){if(!Array.isArray(data))throw Error('Invalid group');return data.slice(0,8).map(r=>({label:typeof r.dimensions?.[field]==='string'?(r.dimensions[field].slice(0,160)||label):label,views:number(r.count),visits:number(r.sum?.visits)}))}
function queryFor(since,until) {
 // Fixed site and bounded period. No arbitrary GraphQL, search strings or URLs accepted from users.
 const filter=`{siteTag:"${SITE}",datetime_geq:"${since}",datetime_leq:"${until}",bot:0}`;
 const group=(dim)=>`rumPageloadEventsAdaptiveGroups(filter:${filter},limit:8,orderBy:[count_DESC]){count sum{visits} dimensions{${dim}}}`;
 return `query { viewer { accounts(filter:{accountTag:"${ACCOUNT}"}) {
 total: rumPageloadEventsAdaptiveGroups(filter:${filter},limit:1){count sum{visits}}
 pages:${group('requestPath')}
 countries:${group('countryName')}
 referrers:${group('refererHost')}
 } } }`;
}
export async function handleVisitorMetrics(req,env,fetcher=fetch,now=Date.now()){
 const origin=req.headers.get('Origin')||'';
 if(origin&&!ORIGINS.has(origin))return reply({error:'Origin not allowed.'},403,origin);
 if(req.method==='OPTIONS'){
  if(!ORIGINS.has(origin))return reply({error:'Origin not allowed.'},403,origin);
  return new Response(null,{status:204,headers:{...headers(origin),'Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Authorization','Access-Control-Max-Age':'600'}});
 }
 if(req.method!=='GET')return reply({error:'Method not allowed.'},405,origin);
 if(!ORIGINS.has(origin))return reply({error:'Use the Creator Dashboard.'},403,origin);
 const auth=req.headers.get('Authorization')||'';
 if(!/^Bearer [\w.-]{20,8192}$/.test(auth))return reply({error:'Sign in as a creator.'},401,origin);
 const params=new URL(req.url).searchParams;
 const period=params.get('period')||'7d';
 if(!Object.hasOwn(PERIODS,period)||[...params.keys()].some(k=>k!=='period')||params.getAll('period').length>1)return reply({error:'Invalid report period.'},400,origin);
 try{
  const owner=await fetcher(OWNER,{headers:{Authorization:auth},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if([401,403,404].includes(owner.status))return reply({error:'Only verified creators can see analytics.'},403,origin);
  if(!owner.ok)return reply({error:'Could not verify creator access.'},503,origin);
  // Verify Firebase returned the existing owner record, rather than an unrelated 200 response.
  const identity=await owner.json();
  if(typeof identity.name!=='string'||!identity.name.endsWith('/documents/studioAccess/owner'))return reply({error:'Could not verify creator access.'},503,origin);
  if(!env.CF_WEB_ANALYTICS_READ_TOKEN)return reply({error:'Analytics server credentials are not configured.'},503,origin);
  const current=cache.get(period);
  if(current&&now-current.time>=0&&now-current.time<60000)return reply(current.result,200,origin);
  const until=new Date(now).toISOString().replace(/\.\d{3}Z$/,'Z');
  const since=new Date(now-PERIODS[period]*HOUR).toISOString().replace(/\.\d{3}Z$/,'Z');
  const cf=await fetcher(GRAPHQL,{method:'POST',headers:{Authorization:'Bearer '+env.CF_WEB_ANALYTICS_READ_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query:queryFor(since,until)}),signal:AbortSignal.timeout(10000),redirect:'error',cache:'no-store'});
  if(!cf.ok)return reply({error:cf.status===401||cf.status===403?'Cloudflare rejected the read-only analytics credential.':'Cloudflare statistics are temporarily unavailable.'},503,origin);
  const result=await cf.json();
  const account=result.data?.viewer?.accounts?.[0];
  // GraphQL can return HTTP 200 with errors; never present that as zero.
  if(result.errors?.length){const reasons=result.errors.map(e=>String(e.message||'')).join(' ').toLowerCase();const detail=/cannot query|unknown (?:argument|field)|does not exist|invalid (?:value|argument)|expected type/.test(reasons)?'Cloudflare report schema did not match.':/permission|not authorized|not have access|unauthorized/.test(reasons)?'Cloudflare did not authorize this analytics dataset.':/duration|too old|older than|date range|date.*range|period/.test(reasons)?'Cloudflare does not support this report range.':'Cloudflare returned an analytics query error.';return reply({error:detail},503,origin);}
  if(!account||!Array.isArray(account.total)||account.total.length>1)return reply({error:'Cloudflare returned an incomplete analytics report.'},503,origin);
  const total=account.total[0];
  const output={source:'Cloudflare Web Analytics',period,since,until,views:total?number(total.count):0,visits:total?number(total.sum?.visits):0,
   pages:rows(account.pages,'requestPath','Unknown'),countries:rows(account.countries,'countryName','Unknown'),referrers:rows(account.referrers,'refererHost','Direct / unknown')};
  cache.set(period,{time:now,result:output});return reply(output,200,origin);
 }catch{return reply({error:'Could not load visitor analytics. Try again later.'},503,origin)}
}
export {queryFor};
