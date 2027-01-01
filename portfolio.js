(()=>{
 const g=document.querySelector('#gallery'), grid=g?.querySelector('.work-grid'), dialog=document.querySelector('#portfolioStory');
 if(!grid||!dialog)return;
 const validImg=x=>x&&typeof x.alt==='string'&&typeof x.src==='string'&&/^projects\/(?:[\w-]+\/)*[\w.-]+\.(?:avif|webp|png|jpe?g)$/i.test(x.src);
 const validProject=p=>p&&typeof p.title==='string'&&typeof p.category==='string'&&typeof p.summary==='string'&&typeof p.id==='string'&&Array.isArray(p.images)&&p.images.length&&p.images.every(validImg);
 const el=(tag,cl,text)=>{const n=document.createElement(tag);if(cl)n.className=cl;if(text!==undefined)n.textContent=text;return n};
 const img=x=>{let n=el('img');n.src=x.src;n.alt=x.alt;n.loading='lazy';n.decoding='async';return n};
 let projects=[],showAll=false,opener,observer;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
 function decorateMotion(card,cover){
  if(!fine.matches)return;
  let request=0,x=0,y=0;
  const draw=()=>{request=0;if(!cover.isConnected||reduced.matches)return;cover.style.setProperty('--work-x',x+'px');cover.style.setProperty('--work-y',y+'px');};
  card.addEventListener('pointermove',e=>{if(reduced.matches||e.pointerType!=='mouse')return;const r=cover.getBoundingClientRect();if(!r.width||!r.height)return;x=Math.max(-6,Math.min(6,((e.clientX-r.left)/r.width-.5)*12));y=Math.max(-6,Math.min(6,((e.clientY-r.top)/r.height-.5)*12));if(!request)request=requestAnimationFrame(draw);},{passive:true});
  const reset=()=>{if(request)cancelAnimationFrame(request);request=0;cover.style.removeProperty('--work-x');cover.style.removeProperty('--work-y');};
  card.addEventListener('pointerleave',reset);card.addEventListener('blur',reset);
 }
 function observeCards(){observer?.disconnect();if(reduced.matches||!('IntersectionObserver' in window))return;observer=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){e.target.dataset.reveal='visible';observer.unobserve(e.target);}}},{threshold:.12});for(const card of grid.querySelectorAll('.work-card')){card.dataset.reveal='pending';observer.observe(card);}}
 const more=g.querySelector('.work-more');
 function render(){
  const featured=projects.filter(p=>p.featured);const list=showAll||!featured.length?projects:featured;
  grid.replaceChildren(...list.map(p=>{
   const b=el('button','work-card');b.type='button';b.setAttribute('aria-label','View '+p.title);
   const f=el('span','work-cover');f.append(img(p.images[0]));
   const cap=el('span','work-caption'),labels=el('span');labels.append(el('strong','',p.title),el('small','',p.category));const arrow=el('span','work-arrow','↗');arrow.setAttribute('aria-hidden','true');cap.append(labels,arrow);b.append(f,cap);decorateMotion(b,f);b.addEventListener('click',()=>open(p,b));return b;
  }));
  observeCards();more.hidden=featured.length===projects.length||!featured.length;more.textContent=showAll?'Show featured work':'Explore all '+projects.length+' projects';more.setAttribute('aria-expanded',String(showAll));
 }
 function open(p,button){
  opener=button;dialog.querySelector('.story-category').textContent=p.category;dialog.querySelector('h2').textContent=p.title;dialog.querySelector('.story-summary').textContent=p.summary;
  const images=dialog.querySelector('.story-images');images.dataset.layout=['editorial','full','comparison'].includes(p.layout)?p.layout:'editorial';images.replaceChildren(...p.images.map(x=>{const f=el('figure');const i=img(x);i.loading='eager';f.append(i);return f}));
  dialog.querySelector('.work-cta').href='https://wa.me/260971009632?text='+encodeURIComponent('Hi Erthdot, I saw your '+p.title+' work and would like to discuss a design project.');
  dialog.showModal();dialog.scrollTop=0;
 }
 more.addEventListener('click',()=>{showAll=!showAll;render();});
 dialog.querySelector('.story-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>opener?.focus());
 fetch('portfolio-data.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('portfolio unavailable');return r.json()}).then(d=>{if(d.version!==1||!Array.isArray(d.projects)||!d.projects.length||!d.projects.every(validProject))throw Error('invalid portfolio');projects=d.projects;render();g.querySelector('.work-fallback').hidden=true;}).catch(()=>{more.hidden=true;});
})();
