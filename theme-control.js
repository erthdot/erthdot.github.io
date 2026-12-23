/* One quiet, hero-bound day/night control. No floating UI on scroll. */
(() => {
 'use strict';
 const root=document.documentElement,button=document.getElementById('themeToggle');
 if(!button)return;
 const icon=button.querySelector('path'),hero=button.closest('#home,.shop-header');
 if(!icon||!hero)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const MOON='M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z';
 const SUN='M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42';
 let swapTimer=0,frame=0;
 const isLight=()=>root.getAttribute('data-theme')==='light';
 function renderIcon(){icon.setAttribute('d',isLight()?SUN:MOON);}
 function updateLabel(){const label=isLight()?'Switch to dark theme':'Switch to light theme';button.setAttribute('aria-label',label);button.title=label;}
 function fade(){
  frame=0;
  const rect=hero.getBoundingClientRect();
  const progress=Math.max(0,-rect.top/Math.max(1,rect.height*.48)),opacity=Math.max(0,1-progress);
  button.style.setProperty('--theme-visibility',opacity.toFixed(3));
  const off=opacity<=.015||rect.bottom<=0;
  button.classList.toggle('is-offscreen',off);button.tabIndex=off?-1:0;
  if(off)button.setAttribute('aria-hidden','true');else button.removeAttribute('aria-hidden');
 }
 function queueFade(){if(!frame)frame=requestAnimationFrame(fade);}
 function toggle(){
  clearTimeout(swapTimer);renderIcon();
  const light=!isLight();if(light)root.setAttribute('data-theme','light');else root.removeAttribute('data-theme');
  try{localStorage.setItem('erthdot_theme',light?'light':'dark');}catch{}
  updateLabel();
  if(reduced.matches){button.classList.remove('is-turning');renderIcon();return;}
  button.classList.remove('is-turning');void button.offsetWidth;button.classList.add('is-turning');
  swapTimer=setTimeout(renderIcon,308);
 }
 button.addEventListener('click',toggle);
 button.addEventListener('animationend',()=>{button.classList.remove('is-turning');renderIcon();});
 window.addEventListener('scroll',queueFade,{passive:true});
 window.addEventListener('resize',queueFade,{passive:true});
 window.addEventListener('pageshow',()=>{renderIcon();updateLabel();fade();});
 renderIcon();updateLabel();fade();
})();
