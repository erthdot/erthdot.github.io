'use strict';
(() => {
 const ENDPOINT='https://erthdotwebsite.caleb-mutale.workers.dev/api/visitor-metrics';
 const el=id=>document.getElementById(id); let user=null,request=0,last=0,pending=false;
 const fmt=new Intl.NumberFormat('en-ZM');
 function reset(){user=null;request++;pending=false;last=0;const panel=el('studioVisitorReport');if(panel)panel.hidden=true;const state=el('studioVisitorStatus');if(state)state.textContent='Sign in as a creator.';}
 function fill(id,items){const list=el(id);list.replaceChildren();if(!items.length){const li=document.createElement('li');li.textContent='No data yet';list.append(li);return;}items.slice(0,8).forEach(row=>{const li=document.createElement('li'),left=document.createElement('span'),right=document.createElement('strong');left.textContent=row.label;right.textContent=fmt.format(row.views);li.append(left,right);list.append(li);});}
 async function refresh(force=false){
  if(!user||pending||(!force&&Date.now()-last<60000))return;
  const mine=++request,current=user,status=el('studioVisitorStatus'),report=el('studioVisitorReport'),button=el('studioVisitorRefresh');if(!status||!report||!button)return;
  pending=true;button.disabled=true;status.textContent='Loading visitor statistics…';report.hidden=true;
  const period=el('studioVisitorPeriod').value;
  try{
   const token=await current.getIdToken();
   const response=await fetch(ENDPOINT+'?period='+encodeURIComponent(period),{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(15000)});
   const result=await response.json();
   if(!response.ok){const message=typeof result.error==='string'?result.error:'Visitor statistics request failed.';throw Error(message+' (HTTP '+response.status+')');}
   if(!Number.isFinite(result.visits)||!Number.isFinite(result.views)||result.period!==period)throw Error('Visitor report was incomplete.');
   if(mine!==request||user!==current)return;
   el('studioVisitorCount').textContent=fmt.format(result.visits);
   el('studioVisitorViews').textContent=fmt.format(result.views);
   fill('studioVisitorPages',result.pages);fill('studioVisitorCountries',result.countries);fill('studioVisitorReferrers',result.referrers);
   const stamp=new Intl.DateTimeFormat('en-ZM',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lusaka'}).format(new Date(result.until));
   status.textContent=result.views===0?'No recorded page views yet. New data may take time to arrive.':'Updated '+stamp+' · Zambia time · estimated aggregates';
   report.hidden=false;last=Date.now();
  }catch(error){if(mine===request&&user===current){const detail=typeof error?.message==='string'&&error.message.length<200?error.message:'Statistics could not load.';status.textContent=detail+' Open the Cloudflare report or try again.';report.hidden=true;}}
  finally{if(mine===request){pending=false;button.disabled=false;}}
 }
 window.studioVisitorMetrics={authorize(u){reset();user=u;},reset,open(){void refresh()},refresh(){void refresh(true)},changePeriod(){request++;pending=false;last=0;void refresh(true)}};
})();
