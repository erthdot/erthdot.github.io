(() => {
  'use strict';
  // Add only approved referral URLs obtained from Erthdot's own partner accounts.
  // Format: {title:'Tool name', url:'https://...', description:'Why this tool is useful'}
  const approvedLinks=[];
  const list=document.getElementById('referral-links');
  for(const item of approvedLinks){
    let url;try{url=new URL(item.url);}catch(_){continue;}
    if(url.protocol!=='https:' || url.username || url.password || !item.title || !item.description)continue;
    const card=document.createElement('article'),heading=document.createElement('h3'),body=document.createElement('p'),link=document.createElement('a');
    card.className='card';heading.textContent=item.title;body.textContent=item.description;
    link.textContent='View '+item.title+' (affiliate link)';link.href=url.href;link.rel='sponsored noopener noreferrer';link.target='_blank';
    card.append(heading,body,link);list.append(card);
  }
  document.getElementById('referrals').hidden=!list.children.length;
})();