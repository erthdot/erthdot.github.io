/* Soft, interactive orbit. Self-contained Canvas 2D; no WebGL/CDN dependency. */
(() => {
  'use strict';
  const canvas=document.getElementById('heroAtmosphere');
  const hero=canvas?.closest('#home'),toggle=hero?.querySelector('.hero-motion-toggle'),tiltButton=hero?.querySelector('.hero-tilt-toggle'),status=hero?.querySelector('.hero-motion-status');
  if(!canvas||!hero||!toggle)return;
  let ctx;try{ctx=canvas.getContext('2d',{alpha:true});}catch{return;}if(!ctx)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer: coarse)');
  const TAU=Math.PI*2,clamp=(n,min=-1,max=1)=>Math.min(max,Math.max(min,n));
  const depthResponse=depth=>.18+1.38*depth*depth;
  let seed=14732;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  const particles=Array.from({length:840},()=>({
    x:(random()-.5)*4.6,y:(random()-.5)*3.2,z:(random()-.5)*3,
    size:.55+Math.pow(random(),1.8)*4.2,alpha:.20+random()*.58,phase:random()*TAU
  }));
  // Sampled from the real Erthdot stamp's opaque pixels, not an invented shape.
  const logoCoordinates=Uint8Array.from(atob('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'),c=>c.charCodeAt(0));
  const logoImages={dark:new Image(),light:new Image()};
  logoImages.dark.src='/hero-logo-white.png';logoImages.light.src='/hero-logo-colour.png';
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  function ring(major,minor,uCount,vCount){
    const lines=[],point=(u,v)=>({x:(major+minor*Math.cos(v))*Math.cos(u),y:(major+minor*Math.cos(v))*Math.sin(u),z:minor*Math.sin(v)});
    // Smooth concentric curves, with just a few curved meridians, avoid a boxy wireframe.
    for(let j=0;j<vCount;j++){const line=[];for(let i=0;i<=uCount;i++)line.push(point(i/uCount*TAU,j/vCount*TAU));lines.push({points:line,minor:false});}
    for(let i=0;i<uCount;i+=8){const line=[];for(let j=0;j<=24;j++)line.push(point(i/uCount*TAU,j/24*TAU));lines.push({points:line,minor:true});}
    return lines;
  }
  const inner=ring(.83,.23,64,9),outer=ring(1.36,.09,72,5);
  let width=1,height=1,frame=0,last=0,elapsed=0,angle=0,visible=true,paused=false,light=false;
  let pointerX=0,pointerY=0,driftX=0,driftY=0,sensorActive=false,sensorPermissionSettled=false,sensorStarted=false,detectTimer=0,statusTimer=0,baseline=null,baselineAngle=null;
  const phone=()=>coarse.matches||width<760;
  function position(){width=Math.max(1,hero.clientWidth);height=Math.max(1,hero.clientHeight);
    const dpr=Math.min(window.devicePixelRatio||1,phone()?1.05:1.35,1550/width,1200/height);
    canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  }
  function rotation(rx,ry,rz){
    const cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
    return p=>{const y=p.y*cx-p.z*sx,z=p.y*sx+p.z*cx,x=p.x*cy+z*sy;
      return{x:x*cz-y*sz,y:x*sz+y*cz,z:-p.x*sy+z*cy};};
  }
  function sprite(rgb){
    const stamp=document.createElement('canvas');stamp.width=stamp.height=48;
    const g=stamp.getContext('2d');if(!g)return null;
    const glow=g.createRadialGradient(24,24,0,24,24,24);
    glow.addColorStop(0,'rgba('+rgb+',1)');glow.addColorStop(.18,'rgba('+rgb+',.86)');glow.addColorStop(.5,'rgba('+rgb+',.30)');glow.addColorStop(1,'rgba('+rgb+',0)');
    g.fillStyle=glow;g.fillRect(0,0,48,48);return stamp;
  }
  const sprites={dark:sprite('92,211,153'),light:sprite('18,123,79')};
  function draw(){
    ctx.clearRect(0,0,width,height);
    light=document.documentElement.getAttribute('data-theme')==='light';
    const mobile=phone(),intro=Math.exp(-elapsed/1.10);
    const dissolve=reduced.matches?1:smooth((elapsed-.22)/1.50);
    const logoFade=reduced.matches?0:1-smooth((elapsed-.14)/.64);
    const scale=Math.min(width*(mobile?.61:.38),height*.56)*(1+.18*intro);
    const cx=width*(mobile?.68:.76),cy=height*(mobile?.43:.45);
    const logoSize=Math.min(width*(mobile?.39:.22),height*.42,mobile?190:255);
    const logoImage=logoImages[light?'light':'dark'];
    const logoLoaded=logoImage.complete&&logoImage.naturalWidth>0;
    if(dissolve<1)canvas.style.filter='blur('+(dissolve*(mobile?2:1.4)).toFixed(2)+'px)';
    else if(canvas.style.filter)canvas.style.removeProperty('filter');
    // Treat gesture/tilt as a camera movement. A near particle moves more in
    // the opposite direction than a far one, like looking through a window.
    const project=(p,weight=1)=>{
      const k=4.5/(4.5-p.z),depth=clamp((p.z+1.65)/3.3,0,1);
      const response=depthResponse(depth)*weight;
      return[cx+p.x*scale*k-driftX*(mobile?88:132)*response,
        cy+p.y*scale*k-driftY*(mobile?72:105)*response,k,depth];
    };
    const rgb=light?'21,123,85':'65,184,128';
    const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,scale*1.50);
    glow.addColorStop(0,light?'rgba(35,161,111,.07)':'rgba(34,144,93,.16)');
    glow.addColorStop(.60,light?'rgba(35,161,111,.08)':'rgba(34,144,93,.11)');
    glow.addColorStop(1,'rgba(34,144,93,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    const rings=[
      {lines:inner,rx:.48+.22*Math.sin(angle*.43)+driftY*.45,ry:.28+.24*Math.cos(angle*.35)+driftX*.48,rz:angle*.55-.36,alpha:light?.13:.19},
      {lines:outer,rx:.42+.18*Math.sin(angle*.31+1)+driftY*.32,ry:-.32+.18*Math.cos(angle*.24)+driftX*.35,rz:-angle*.4+.55,alpha:light?.075:.10}
    ];
    for(const r of rings){
      const transform=rotation(r.rx,r.ry,r.rz);
      for(const minor of [false,true]){
        ctx.beginPath();
        for(const line of r.lines){
          if(line.minor!==minor)continue;
          line.points.forEach((point,i)=>{const p=project(transform(point),.48);if(i===0)ctx.moveTo(p[0],p[1]);else ctx.lineTo(p[0],p[1]);});
        }
        ctx.lineWidth=minor?.75:1.3;ctx.strokeStyle='rgba('+rgb+','+(r.alpha*(minor?.36:1)*dissolve)+')';ctx.stroke();
      }
    }
    const transform=rotation(angle*.15-driftY*.16,angle*.42-driftX*.20,angle*.30);
    const dot=sprites[light?'light':'dark'];
    for(let i=0;i<(mobile?380:particles.length);i++){
      const particle=particles[i],p=project(transform(particle));
      if(dissolve<1){
        const lx=(logoCoordinates[i*2]/255-.5)*logoSize;
        const ly=(logoCoordinates[i*2+1]/255-.5)*logoSize;
        const plume=Math.sin(Math.PI*dissolve)*.09*logoSize;
        p[0]=cx+lx+(p[0]-cx-lx)*dissolve+Math.cos(particle.phase)*plume;
        p[1]=cy+ly+(p[1]-cy-ly)*dissolve+Math.sin(particle.phase)*plume;
      }
      const orbitRadius=particle.size*p[2]*(mobile?.9:1.12)*2.2*(.72+.75*p[3]);
      const r=(logoSize*.013)*(1-dissolve)+orbitRadius*dissolve;
      const alpha=clamp((logoLoaded?1-logoFade*.85:1)*particle.alpha*(light?.64:1)*(.78+.22*Math.sin(elapsed*.9+particle.phase))*(.60+.45*p[3]),0,1);
      if(p[0]<-12||p[0]>width+12||p[1]<-12||p[1]>height+12)continue;
      if(dot){ctx.globalAlpha=alpha;ctx.drawImage(dot,p[0]-r,p[1]-r,r*2,r*2);}
      else{ctx.fillStyle='rgba('+rgb+','+alpha.toFixed(3)+')';ctx.beginPath();ctx.arc(p[0],p[1],r*.30,0,TAU);ctx.fill();}
    }
    ctx.globalAlpha=1;
    if(logoLoaded&&logoFade>0){ctx.globalAlpha=logoFade*.87;ctx.drawImage(logoImage,cx-logoSize/2,cy-logoSize/2,logoSize,logoSize);ctx.globalAlpha=1;}
  }
  function announce(message){
    if(!status||!phone()||reduced.matches||paused||document.hidden)return;
    if(status.textContent===message&&status.classList.contains('is-visible'))return;
    clearTimeout(statusTimer);status.classList.remove('is-visible');
    status.textContent=message;
    // Restart the short left-to-right reveal after a meaningful state transition.
    void status.offsetWidth;status.classList.add('is-visible');
    statusTimer=setTimeout(()=>status.classList.remove('is-visible'),3500);
  }
  function detectTilt(){
    if(!phone()||reduced.matches||paused)return;
    if(sensorActive){announce('Tilt active');return;}
    if(!orientationSupported){announce('Touch motion active');return;}
    if(typeof window.DeviceOrientationEvent.requestPermission==='function'&&!sensorPermissionSettled){announce('Tilt needs permission');return;}
    if(!sensorStarted){announce('Touch motion active');return;}
    announce('Detecting tilt…');clearTimeout(detectTimer);
    detectTimer=setTimeout(()=>{if(!sensorActive)announce('Touch motion active');},2500);
  }
  function sync(){
    const animate=visible&&!document.hidden&&!paused&&!reduced.matches;
    if(animate&&!frame){last=0;frame=requestAnimationFrame(tick);}
    if(!animate&&frame){cancelAnimationFrame(frame);frame=0;last=0;}
    toggle.hidden=reduced.matches;
    if((paused||reduced.matches||!visible)&&status)status.classList.remove('is-visible');
    if(tiltButton)tiltButton.hidden=reduced.matches||!phone()||sensorActive||sensorPermissionSettled||typeof window.DeviceOrientationEvent?.requestPermission!=='function';
  }
  function tick(now){
    frame=0;if(!visible||document.hidden||paused||reduced.matches){sync();return;}
    const interval=15; // Use the display's normal 60 fps cadence on both desktop and mobile.
    if(!last||now-last>=interval){
      const dt=last?Math.min((now-last)/1000,.10):0;
      elapsed+=dt;last=now;
      // Strong but brief initial orbital movement, gradually settles into a slow drift.
      angle+=dt*(.19+2.25*Math.exp(-elapsed/.77));
      const ease=1-Math.exp(-dt*6);
      driftX+=(pointerX-driftX)*ease;driftY+=(pointerY-driftY)*ease;draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function resize(){position();draw();sync();}
  toggle.addEventListener('click',()=>{paused=!paused;toggle.setAttribute('aria-pressed',String(paused));const label=paused?'Resume background movement':'Pause background movement';toggle.setAttribute('aria-label',label);toggle.title=label;sync();if(!paused&&phone())detectTilt();});
  hero.addEventListener('pointermove',event=>{
    if(reduced.matches||paused||(event.pointerType!=='mouse'&&sensorActive))return;
    const r=hero.getBoundingClientRect();
    pointerX=clamp((event.clientX-r.left)/width*2-1);pointerY=clamp((event.clientY-r.top)/height*2-1);
  },{passive:true});
  hero.addEventListener('pointerleave',()=>{if(!sensorActive){pointerX=0;pointerY=0;}},{passive:true});
  // Use only relative angles in memory; no sensor data is saved or transmitted.
  function orientation(event){
    if(!phone()||!visible||document.hidden||paused||reduced.matches)return;
    if(!Number.isFinite(event.gamma)||!Number.isFinite(event.beta))return;
    const screenAngle=window.screen?.orientation?.angle??0;
    if(!baseline||baselineAngle!==screenAngle){baseline={gamma:event.gamma,beta:event.beta};baselineAngle=screenAngle;}
    const deadzone=n=>Math.abs(n)<.035?0:n;
    const x=deadzone(clamp((event.gamma-baseline.gamma)/26)),y=deadzone(clamp((event.beta-baseline.beta)/26));
    let targetX=x,targetY=y;if(screenAngle===90){targetX=y;targetY=-x;}else if(screenAngle===270||screenAngle===-90){targetX=-y;targetY=x;}else if(screenAngle===180){targetX=-x;targetY=-y;}
    // Filter noisy sensor events before the frame-rate-independent easing.
    pointerX+=(targetX-pointerX)*.30;pointerY+=(targetY-pointerY)*.30;
    if(!sensorActive){sensorActive=true;clearTimeout(detectTimer);announce('Tilt active');}sync();
  }
  function startSensor(){if(sensorStarted)return;sensorStarted=true;window.addEventListener('deviceorientation',orientation,{passive:true});}
  const orientationSupported=typeof window.DeviceOrientationEvent==='function';
  if(orientationSupported&&typeof window.DeviceOrientationEvent.requestPermission!=='function')startSensor();
  if(tiltButton)tiltButton.addEventListener('click',async()=>{
    if(!orientationSupported||reduced.matches)return;
    try{if(await window.DeviceOrientationEvent.requestPermission()==='granted'){sensorPermissionSettled=true;startSensor();tiltButton.hidden=true;detectTilt();}else{sensorPermissionSettled=true;tiltButton.hidden=true;announce('Touch motion active');}}catch{sensorPermissionSettled=true;tiltButton.hidden=true;announce('Touch motion active');}
  });
  window.addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',sync);
  const reducedChange=()=>{if(reduced.matches){pointerX=pointerY=driftX=driftY=0;draw();}sync();};
  if(reduced.addEventListener)reduced.addEventListener('change',reducedChange);else if(reduced.addListener)reduced.addListener(reducedChange);
  if('MutationObserver' in window)new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync();},{threshold:.02}).observe(hero);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(hero);
  resize();if(phone())detectTilt();
})();