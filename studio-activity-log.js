'use strict';
(() => {
  const labels=Object.freeze({
    project_created:'Project created',
    project_updated:'Project saved',
    project_archived:'Project archived',
    project_restored:'Project restored',
    project_deleted:'Project deleted',
    preview_published:'Private preview published',
    preview_unpublished:'Private preview unpublished',
    client_access_removed:'Client access removed',
    quote_created:'Quotation created',
    quote_updated:'Quotation saved',
    invoice_created:'Invoice draft created',
    invoice_updated:'Invoice draft saved',
    receipt_recorded:'Payment acknowledgement recorded'
  });
  const MAX=30;
  function valid(action){return typeof action==='string'&&Object.hasOwn(labels,action);}
  function toRow(data){
    if(!data||!valid(data.action)||!data.at||typeof data.at.toMillis!=='function')return null;
    const at=data.at.toMillis();if(!Number.isFinite(at)||at<946684800000||at>8640000000000000)return null;
    return {label:labels[data.action],at};
  }
  function makeController(onChange=()=>{}){
    let db=null,api=null,session=0,queryGeneration=0,rows=[],status='locked',missed=0;
    const view=()=>({rows:rows.map(r=>({...r})),status,missed});
    function changed(){try{onChange(view());}catch{/* presentation must not interfere with business operations */}}
    function reset(){db=null;api=null;session++;queryGeneration++;rows=[];status='locked';missed=0;changed();}
    function authorize(database,helpers){reset();if(!database||!helpers)return;db=database;api=helpers;status='not-loaded';changed();}
    async function open(){
      if(!db||!api)return false;
      const gen=++queryGeneration,guard=session,database=db,methods=api;
      status='loading';rows=[];changed();
      try{
        const snap=await methods.getDocsFromServer(methods.query(methods.collection(database,'studioActivityEvents'),methods.orderBy('at','desc'),methods.limit(MAX)));
        if(guard!==session||gen!==queryGeneration)return false;
        rows=snap.docs.map(d=>toRow(d.data())).filter(Boolean).slice(0,MAX);status='ready';changed();return true;
      }catch{
        if(guard===session&&gen===queryGeneration){status='error';rows=[];changed();}
        return false;
      }
    }
    function close(){if(!db||!api)return;queryGeneration++;rows=[];status='not-loaded';changed();}
    async function record(action){
      if(!db||!api||!valid(action))return false;
      const guard=session,database=db,methods=api;
      try {
        // Only the success path of an already committed business transaction calls this.
        // Generated Firestore ID, not a private project or customer identifier.
        await methods.setDoc(methods.doc(methods.collection(database,'studioActivityEvents')),{action,at:methods.serverTimestamp()});
        if(guard!==session)return false;
        if(status!=='not-loaded')void open();
        return true;
      }catch{
        if(guard===session){missed++;changed();}
        return false;
      }
    }
    return {authorize,reset,open,close,record,view};
  }
  if(typeof module==='object'&&module.exports){module.exports={makeController,toRow,valid,labels,MAX};return;}
  const el=id=>document.getElementById(id);
  function node(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
  const log=makeController(state=>{
    const rows=el('studioOperationalRows'),status=el('studioOperationalStatus'),warning=el('studioOperationalWarning');
    if(!rows||!status||!warning)return;
    rows.replaceChildren();warning.hidden=!state.missed;
    warning.textContent=state.missed?'Some saved actions could not be written to this log. Business records are unaffected. This session may have missing events.':'';
    status.textContent=({locked:'Sign in with an authorized creator account.', 'not-loaded':'Open or refresh activity to load the log.',loading:'Loading saved log…',error:'Activity log unavailable. Try Refresh.',ready:state.rows.length?'Latest '+state.rows.length+' recorded events. Times in Zambia.':'No prospective events have been recorded yet.'})[state.status];
    const fmt=new Intl.DateTimeFormat('en-ZM',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lusaka'});
    for(const r of state.rows){const li=node('li','','activity-row');const t=node('time',fmt.format(r.at),'activity-time');t.dateTime=new Date(r.at).toISOString();li.append(node('strong',r.label),t);rows.append(li);}
  });
  // The existing verified-owner gate alone authorizes this helper. Security is enforced again by Firestore.
  window.studioActivityLog=log;
})();
