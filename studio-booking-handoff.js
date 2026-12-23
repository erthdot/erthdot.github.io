(() => {
  'use strict';
  async function prepare(db,api,bookingId,now=Date.now()){
    if(!db||!api||typeof bookingId!=='string'||!/^[A-Za-z0-9_-]{1,85}$/.test(bookingId))return null;
    const id='PV-BK-'+bookingId;
    const bookingRef=api.doc(db,'bookings',bookingId),previewRef=api.doc(db,'previews',id);
    return api.runTransaction(db,async txn=>{
      const original=await txn.get(bookingRef);
      if(!original.exists()||original.data().status!=='Confirmed')return null;
      const existing=await txn.get(previewRef);
      if(existing.exists())return {id,created:false};
      const clean=(value,max)=>String(value??'').trim().slice(0,max);
      const booking=original.data(),clientName=clean(booking.name,100),service=clean(booking.service,120);
      if(!clientName)return null;
      txn.set(previewRef,{
        clientName,projectTitle:service||'Design Project',package:service,
        started:new Date(now).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),
        createdAt:now,progress:0,status:'active',published:false,note:'',items:[],linkedProjectId:'',
        stages:[
          {name:'Requirements Gathering',pct:10,status:'active'},
          {name:'Concept Development',pct:40,status:'pending'},
          {name:'Client Review',pct:70,status:'pending'},
          {name:'Revisions',pct:85,status:'pending'},
          {name:'Final Delivery',pct:100,status:'pending'}
        ]
      });
      return {id,created:true};
    });
  }
  if(typeof module==='object'&&module.exports){module.exports={prepare};return;}
  window.bookingHandoff={prepare};
})();