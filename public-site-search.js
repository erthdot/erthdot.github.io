(() => {
  'use strict';
  // Public navigation only. No project, contact, quote or customer records are indexed.
  const entries = [
    ['Logo design','Services','/logo-design.html','Custom logo design in Zambia','logo logos symbol icon vector brand mark'],
    ['Logo packages','Packages','/services.html#logos','Compare logo design packages','price cost instant logo full logo kit pricing'],
    ['Company branding','Services','/company-branding.html','Complete brand identity and communication design','brand identity brand guidelines brand kit graphic design'],
    ['Brand kits','Packages','/services.html#brandkits','Compare company branding packages','logo stationery company profile price'],
    ['Company profile design','Services','/company-profile-design.html','Professional business profiles for print and digital','brochure tender capability statement company report'],
    ['Corporate stationery','Services','/corporate-stationery.html','Business cards, letterheads and business documents','business card letterhead envelope quotation invoice receipt email signature'],
    ['Social media management','Services','/social-media-management.html','Content, scheduling and management','facebook instagram whatsapp campaign social marketing'],
    ['Social media packages','Packages','/services.html#social','Compare social media plans','social media price advertising posters carousel'],
    ['Website development','Services','/website-development.html','Business websites and online presence','web design hosting ecommerce landing page online shop'],
    ['Website packages','Packages','/services.html#websites','Compare web building plans','web pricing development cost domain hosting'],
    ['Build your own package','Packages','/build-your-package.html','Select services and see your running estimate','quote quotation price calculator custom package estimate cost enquiry'],
    ['Printing and production','Packages','/build-your-package.html#category-6','Printing, labels, posters, signage and merchandise','printer print business card flyer banner tshirt t-shirt branded merchandise'],
    ['Packaging and labels','Packages','/build-your-package.html#category-4','Product labels, boxes, bottles and mockups','packaging product label sticker pouch packshot'],
    ['Documents and stationery','Packages','/build-your-package.html#category-2','Select documents and stationery designs','invoice receipts business card presentation letterhead email signatures'],
    ['Posters and advertising','Packages','/build-your-package.html#category-3','Choose posters, flyers and social media designs','poster flyer banner advertisement ad campaign'],
    ['Portfolio','Explore','/#gallery','Browse selected design work','work gallery projects samples examples client designs'],
    ['Request a quote','Explore','/#book','Choose services or start a WhatsApp enquiry','book booking appointment reserve contact whatsapp start project quote'],
    ['Track your project','Explore','/#tracker','Find your project or view public progress','tracker tracking client portal client space private preview progress update'],
    ['How it works','Explore','/#process','Learn our design and delivery process','process steps payment deposit timeline turnaround'],
    ['Free design tools','Tools','/erthdot-tools.html','Explore free client tools','free calculator questionnaire brief generator'],
    ['Logo brief questionnaire','Tools','/erthdot-tools.html#panel-logo','Prepare a brief for your designer','logo discovery questionnaire brand name creative brief'],
    ['Company profile builder','Tools','/erthdot-tools.html#panel-profile','Prepare your company profile content','company profile tool mission vision builder'],
    ['Colour palette generator','Tools','/erthdot-tools.html#panel-color','Create and save colour palettes','color palette colour hex codes brand color generator'],
    ['Useful resources','Guides','/#resources','Find free tools, guides and startup checklists','help information useful branding resources'],
    ['Branding in Zambia','Guides','/branding-in-zambia.html#guide','Read the free branding starter guide','startup business blog article brand advice'],
    ['Free branding checklists','Guides','/branding-in-zambia.html#downloads','Download the branding brief and startup checklist PDFs','startup checklist pdf download free branding brief'],
    ['Frequently asked questions','Guides','/branding-in-zambia.html#questions','Answers to common branding questions','faq q&a questions help support'],
    ['Newsletter','Guides','/branding-in-zambia.html#newsletter-form','Sign up for branding tips','subscribe email news updates'],
    ['Recommended tools','Guides','/recommended-tools.html','Explore recommended tools and disclosed referrals','referral recommendations resources affiliate'],
    ['Contact Erthdot','Explore','/fallback-contact.html','Reach Erthdot directly','contact email telephone phone whatsapp call help'],
    ['Instant Logo','Packages','/build-your-package.html?item=instant-logo','Choose the individual logo option and see its current rate','instant logo single logo affordable design']
  ];
  const nav = document.querySelector('#mainNav .nav-right') ||
    document.querySelector('.mast-inner, .top-inner, header > nav, body > nav > div');
  if (!nav) return;
  const button=document.createElement('button');
  button.type='button';button.className='ed-site-search-trigger';
  button.setAttribute('aria-label','Search website');button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-controls','ed-site-search');button.title='Search website';
  button.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
  const burger=nav.querySelector('.hamburger');
  nav.insertBefore(button,burger||null);
  // Compact, consistent public navigation on standalone resource and service pages.
  if(!burger){
    nav.classList.add('ed-secondary-nav');
    const menu=document.createElement('details');menu.className='ed-secondary-menu';
    const summary=document.createElement('summary');summary.title='Website menu';summary.setAttribute('aria-label','Website menu');summary.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h14"/></svg>';
    const links=document.createElement('div');links.className='ed-secondary-links';
    [['Home','/'],['Services','/services.html'],['Build my package','/build-your-package.html'],['Portfolio','/#gallery'],['Useful resources','/#resources'],['Free tools','/erthdot-tools.html'],['Client space','/#tracker']].forEach(([name,url])=>{const a=document.createElement('a');a.href=url;a.textContent=name;links.append(a);});
    menu.append(summary,links);nav.append(menu);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;summary.focus();}});
    document.addEventListener('click',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
  }

  const dialog=document.createElement('dialog');
  dialog.id='ed-site-search';dialog.setAttribute('aria-labelledby','ed-search-title');
  dialog.innerHTML='<div class="ed-search-heading"><h2 id="ed-search-title">Search Erthdot</h2><button type="button" class="ed-search-close" aria-label="Close search">×</button></div><label for="ed-search-query">What are you looking for?</label><input type="search" id="ed-search-query" placeholder="Try logo, printing, or colour…" autocomplete="off" maxlength="120"><p class="ed-search-status" role="status" aria-live="polite"></p><div class="ed-search-results"></div>';
  document.body.append(dialog);
  const input=dialog.querySelector('input'), status=dialog.querySelector('.ed-search-status'), results=dialog.querySelector('.ed-search-results');
  const normalize=value=>value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const popular=[0,10,11,17,22,25];
  function match(query){
    const q=normalize(query), terms=q.split(' ').filter(Boolean);
    if(!terms.length)return popular.map(i=>entries[i]);
    return entries.map((entry,i)=>{
      const [title,category,,desc,aliases]=entry.map(normalize);
      const score=terms.reduce((s,t)=>s+(title.includes(t)?6:desc.includes(t)?3:aliases.includes(t)?2:category.includes(t)?1:-100),0);
      return {entry,i,score:score+(title===q?20:title.startsWith(q)?8:0),found:terms.every(t=>[title,category,desc,aliases].some(v=>v.includes(t)))};
    }).filter(x=>x.found).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.entry);
  }
  function render(){
    const list=match(input.value);
    results.replaceChildren();
    status.textContent=normalize(input.value)?(list.length?list.length+' result'+(list.length===1?'':'s'):'No matches. Try a different keyword.'):'Popular searches';
    for(const [title,category,url,desc] of list){
      const a=document.createElement('a');a.href=url;a.className='ed-search-result';
      const copy=document.createElement('span'), name=document.createElement('strong'), description=document.createElement('small'), tag=document.createElement('span');
      name.textContent=title;description.textContent=desc;tag.textContent=category;tag.className='ed-search-tag';
      copy.append(name,description);a.append(copy,tag);a.addEventListener('click',()=>dialog.close());results.append(a);
    }
  }
  function open(){
    if(dialog.open)return;
    input.value='';render();dialog.showModal();input.focus();
  }
  button.addEventListener('click',open);
  dialog.querySelector('.ed-search-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  input.addEventListener('input',render);
  input.addEventListener('keydown',event=>{
    if(event.key!=='Enter'&&event.key!=='ArrowDown')return;
    const first=results.querySelector('a');if(!first)return;
    event.preventDefault();if(event.key==='Enter')first.click();else first.focus();
  });
  results.addEventListener('keydown',event=>{
    if(!['ArrowUp','ArrowDown'].includes(event.key))return;
    const links=Array.from(results.querySelectorAll('a')),i=links.indexOf(document.activeElement);
    if(i<0)return;event.preventDefault();if(event.key==='ArrowUp'&&i===0)input.focus();
    else links[Math.max(0,Math.min(links.length-1,i+(event.key==='ArrowDown'?1:-1)))].focus();
  });
  document.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==='k'&&!document.querySelector('dialog[open], .modal-overlay.open, .mobile-menu.open')){event.preventDefault();open();}
  });
  // Deep-link to the actual tool/category, rather than landing on a collapsed panel.
  function activateTarget(){
    if(location.pathname.endsWith('/erthdot-tools.html')){
      const match=/^#panel-(logo|profile|color)$/.exec(location.hash);
      if(match&&typeof window.switchTool==='function')window.switchTool(match[1]);
    }
    if(location.pathname.endsWith('/build-your-package.html')){
      const match=/^#category-[1-6]$/.exec(location.hash);
      if(match){const group=document.getElementById(match[0].slice(1));if(group){group.open=true;group.scrollIntoView({block:'start'});}}
    }
  }
  window.addEventListener('hashchange',activateTarget);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',activateTarget,{once:true});else activateTarget();
})();

