'use strict';
(() => {
  // An in-memory view of server-confirmed data the creator has already loaded.
  // No public tracking, storage, network requests, client identities or private text.
  const MAX_ROWS=12;
  const UNKNOWN='Not connected';
  function stamp(value){
    if(value && typeof value.toMillis==='function') value=value.toMillis();
    else if(typeof value==='string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) value=Date.parse(value);
    return Number.isFinite(value) && value>=946684800000 && value<=8640000000000000 ? value : null;
  }
  function projectRows(records){
    const events=[];
    for(const p of records || []){
      const created=stamp(p.createdAt);
      if(created!==null)events.push({kind:'project',title:'Project created',at:created});
      const progress=stamp(p.progressUpdatedAt);
      if(progress!==null && Number.isInteger(p.lastNotifiedMilestone) && [0,50,75,100].includes(p.lastNotifiedMilestone)){
        events.push({kind:'project',title:'Progress milestone recorded',detail:p.lastNotifiedMilestone===0?'Started':p.lastNotifiedMilestone+'%',at:progress});
      }
    }
    return recent(events);
  }
  function quoteRows(records){
    return recent((records||[]).flatMap(q=>{
      const updated=stamp(q.updatedAt);
      if(updated===null || !['draft','ready'].includes(q.status))return [];
      return [{kind:'quotation',title:'Quotation last saved',detail:q.status==='ready'?'Ready to share':'Draft',at:updated}];
    }));
  }
  function recent(events){return [...events].sort((a,b)=>b.at-a.at).slice(0,MAX_ROWS);}
  function decorate(rows){return rows.map(x=>({...x}));}
  if(typeof module==='object'&&module.exports){module.exports={stamp,projectRows,quoteRows,recent,UNKNOWN};return;}
  const el=id=>document.getElementById(id);
  const state={owner:false,projects:'not-loaded',quotes:'not-loaded',projectRows:[],quoteRows:[]};
  function node(tag,text,klass){
    const e=document.createElement(tag); if(text!==undefined)e.textContent=text;if(klass)e.className=klass;return e;
  }
  function message(source,status){
    switch(status){
      case 'ready':return source+' loaded from live records.';
      case 'loading':return 'Loading '+source.toLowerCase()+'…';
      case 'error':return source+' unavailable. Open its section to retry.';
      default:return source+' not yet loaded. Open its section to load records.';
    }
  }
  function render(){
    const list=el('studioActivityRows'), status=el('studioActivityStatus');
    if(!list||!status)return;
    list.replaceChildren();
    if(!state.owner){status.textContent='Sign in with an authorized creator account.';return;}
    status.textContent=message('Projects',state.projects)+' '+message('Quotations',state.quotes);
    const rows=recent([...state.projectRows,...state.quoteRows]);
    if(!rows.length){list.append(node('li',state.projects==='ready'&&state.quotes==='ready'?'No recent dated records found.':'No confirmed activity records available yet.','activity-empty'));return;}
    const fmt=new Intl.DateTimeFormat('en-ZM',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lusaka'});
    for(const row of rows){
      const li=node('li',undefined,'activity-row'), copy=node('div',undefined,'activity-copy');
      copy.append(node('strong',row.title));if(row.detail)copy.append(node('span',row.detail));
      const time=node('time',fmt.format(row.at),'activity-time');time.dateTime=new Date(row.at).toISOString();
      li.append(copy,time);list.append(li);
    }
  }
  function reset(){
    state.owner=false;state.projects=state.quotes='not-loaded';state.projectRows=[];state.quoteRows=[];render();
  }
  window.studioActivity={
    authorize(){reset();state.owner=true;render();}, reset, render,
    setProjects(records,status='ready'){
      if(!state.owner)return;
      state.projects=status;state.projectRows=status==='ready'?projectRows(records):[];render();
    },
    setQuotes(records,status='ready'){
      if(!state.owner)return;
      state.quotes=status;state.quoteRows=status==='ready'?quoteRows(records):[];render();
    },
    shouldLoadQuotes(){return state.owner&&state.quotes==='not-loaded';}
  };
})();
