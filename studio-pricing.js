(() => {
  const $=id=>document.getElementById(id);
  const make=(tag,text)=>{const item=document.createElement(tag);item.textContent=text||'';return item;};
  async function open(db,api){
    const shared=window.erthdotPricing,status=$('pricing-owner-status'),list=$('pricing-owner-list');
    list.replaceChildren();status.textContent='Loading published prices...';
    if(!db||!api||!shared){status.textContent='Price list unavailable. Try refreshing.';return;}
    let values;
    try{
      const snap=await api.getDocsFromServer(api.query(api.collection(db,shared.pricingCollection),api.limit(32)));
      values=shared.pricingMap(snap.docs);
    }catch(_){status.textContent='Could not load prices. Nothing can be published until they load.';return;}
    status.textContent='';
    for(const [title,records] of shared.catalog){
      const group=make('details');group.style.margin='0 0 12px';group.append(make('summary',title));
      for(const [id,name,initial,,print] of records){
        const row=make(print?'div':'form');row.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid #8884';
        const caption=make('span',name);caption.style.minWidth='12rem';row.append(caption);
        if(print){row.append(make('small','Quote needed'));group.append(row);continue;}
        const input=make('input'),button=make('button','Publish'),result=make('small');
        input.inputMode='decimal';input.placeholder='Quote needed';input.setAttribute('aria-label',name+' price in kwacha');
        input.style.cssText='width:9rem;padding:.35rem';button.type='submit';button.className='btn btn-sm btn-primary';
        result.setAttribute('role','status');
        let published=values.has(id)?values.get(id):initial;
        const show=()=>{result.textContent='Current: '+(published===null?'Quote needed':shared.money(published));};
        input.value=published===null?'':(published/100).toFixed(2);show();
        row.addEventListener('submit',async e=>{
          e.preventDefault();const raw=input.value.trim(),amount=raw?shared.parsePrice(raw):null;
          if(raw&&amount===null){result.textContent='Enter a positive amount in kwacha, up to K1,000,000 with two decimals, or leave blank.';return;}
          if(amount===published){show();return;}
          input.disabled=true;button.disabled=true;result.textContent='Publishing...';
          try{await api.setDoc(api.doc(db,shared.pricingCollection,id),{priceMinor:amount});published=amount;show();result.textContent+=' (Published)';}
          catch(_){result.textContent='Not published. Your previous price is unchanged. Try again.';}
          finally{input.disabled=false;button.disabled=false;}
        });
        row.append(input,button,result);group.append(row);
      }
      list.append(group);
    }
  }
  window.studioPricing={open};
})();