(() => {
  'use strict';
  const business='260971009632', inbox='erthdot@gmail.com';
  const clean=(v,n)=>String(v||'').trim().slice(0,n);
  function enquiry({name,email,phone,brief}){
    const rows=['Hi Erthdot, I would like a branding quote.','Source: Branding guide',
      'Business/project: '+clean(name,90), 'What I need: '+clean(brief,400)];
    if(clean(email,120)) rows.push('Quote email: '+clean(email,120));
    if(clean(phone,30)) rows.push('Callback number: '+clean(phone,30));
    return 'https://wa.me/'+business+'?text='+encodeURIComponent(rows.join('\n'));
  }
  function newsletter(email){
    return 'mailto:'+inbox+'?subject='+encodeURIComponent('Erthdot branding newsletter signup')+
      '&body='+encodeURIComponent('Please add '+clean(email,120)+' to Erthdot branding tips. I am opting in to email updates and can unsubscribe by replying.');
  }
  if(typeof module==='object'&&module.exports){module.exports={enquiry,newsletter};return;}
  const $=id=>document.getElementById(id);
  const lead=$('lead-form'),news=$('newsletter-form');
  if(lead){
    $('lead-brief').addEventListener('input',()=>$('lead-brief').setCustomValidity(''));
    $('lead-name').addEventListener('input',()=>$('lead-name').setCustomValidity(''));
    lead.addEventListener('input',()=>{$('lead-next').hidden=true;$('lead-wa').removeAttribute('href');});
    lead.addEventListener('submit',e=>{
      e.preventDefault();
      for(const id of ['lead-name','lead-brief'])if(!$(id).value.trim()){$(id).setCustomValidity('Please enter a short response.');$(id).reportValidity();return;}
      if(!lead.reportValidity())return;
      $('lead-wa').href=enquiry({name:$('lead-name').value,email:$('lead-email').value,phone:$('lead-phone').value,brief:$('lead-brief').value});
      $('lead-next').hidden=false;$('lead-wa').focus();
    });
  }
  if(news){
    news.addEventListener('input',()=>{$('news-next').hidden=true;$('news-link').removeAttribute('href');});
    news.addEventListener('submit',e=>{
      e.preventDefault();if(!news.reportValidity()||!$('news-opt-in').checked)return;
      $('news-link').href=newsletter($('news-email').value);$('news-next').hidden=false;$('news-link').focus();
    });
  }
})();