/* Lightweight decorative 3-D-style atmosphere. No CDN or WebGL dependency. */
(() => {
  'use strict';
  const canvas = document.getElementById('heroAtmosphere');
  if (!canvas) return;
  const hero = canvas.closest('#home');
  const toggle = hero?.querySelector('.hero-motion-toggle');
  if (!hero || !toggle) return;
  let ctx;
  try { ctx = canvas.getContext('2d', { alpha: true }); } catch { return; }
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  let seed = 14732;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Recreate the original green orbital rings and distant floating particles.
  const particles = Array.from({length: 460}, () => ({
    x:(random()-.5)*3.8, y:(random()-.5)*2.8, z:(random()-.5)*2.8,
    size:.6+random()*2.5, alpha:.12+random()*.50, phase:random()*TAU
  }));
  function torus(major, minor, uCount, vCount) {
    const lines = [];
    const point = (u,v) => ({x:(major+minor*Math.cos(v))*Math.cos(u),
      y:(major+minor*Math.cos(v))*Math.sin(u), z:minor*Math.sin(v)});
    for(let j=0;j<vCount;j++) {
      const line=[];for(let i=0;i<=uCount;i++)line.push(point(i/uCount*TAU,j/vCount*TAU));lines.push(line);
    }
    for(let i=0;i<uCount;i+=3) {
      const line=[];for(let j=0;j<=vCount;j++)line.push(point(i/uCount*TAU,j/vCount*TAU));lines.push(line);
    }
    return lines;
  }
  const inner=torus(.79,.24,36,9), outer=torus(1.30,.085,45,7);
  let width=1,height=1,dpr=1,frame=0,last=0,elapsed=0,visible=true,paused=false,light=false;
  let pointerX=0,pointerY=0,driftX=0,driftY=0;
  const position = () => {
    const w=Math.max(1,hero.clientWidth),h=Math.max(1,hero.clientHeight);
    width=w;height=h;
    dpr=Math.min(window.devicePixelRatio||1,1.25,1450/w,1100/h);
    canvas.width=Math.max(1,Math.round(w*dpr));
    canvas.height=Math.max(1,Math.round(h*dpr));
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  };
  function rotate(p,rx,ry,rz) {
    const cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
    const y1=p.y*cx-p.z*sx,z1=p.y*sx+p.z*cx;
    const x2=p.x*cy+z1*sy,z2=-p.x*sy+z1*cy;
    return {x:x2*cz-y1*sz,y:x2*sz+y1*cz,z:z2};
  }
  function draw() {
    ctx.clearRect(0,0,width,height);
    light=document.documentElement.getAttribute('data-theme')==='light';
    const mobile=width<760;
    const scale=Math.min(width*(mobile?.55:.37),height*.58);
    const centerX=width*(mobile?.69:.73)+driftX*15;
    const centerY=height*(mobile?.42:.46)+driftY*12;
    const project=p=>{const k=3.9/(3.9-p.z);return [centerX+p.x*scale*k,centerY+p.y*scale*k,k];};
    const color=light?'21,123,85':'62,181,124';
    const glow=ctx.createRadialGradient(centerX,centerY,0,centerX,centerY,scale*1.32);
    glow.addColorStop(0,light?'rgba(35,161,111,.07)':'rgba(34,144,93,.14)');
    glow.addColorStop(.62,light?'rgba(35,161,111,.08)':'rgba(34,144,93,.12)');
    glow.addColorStop(1,'rgba(34,144,93,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    const rings=[{lines:inner,rx:.80+elapsed*.055,ry:.42+elapsed*.09,rz:-.34+elapsed*.025,alpha:light?.15:.20},
      {lines:outer,rx:.3+elapsed*.035,ry:-.50+elapsed*.045,rz:.3-elapsed*.025,alpha:light?.075:.105}];
    rings.forEach(ring=>{
      ctx.beginPath();
      for(const line of ring.lines)line.forEach((point,i)=>{
        const p=project(rotate(point,ring.rx,ring.ry,ring.rz));
        if(i===0)ctx.moveTo(p[0],p[1]);else ctx.lineTo(p[0],p[1]);
      });
      ctx.lineWidth=mobile?1.45:1.25;ctx.strokeStyle='rgba('+color+','+ring.alpha+')';ctx.stroke();
    });
    for(let i=0;i<(mobile?220:particles.length);i++) {
      const particle=particles[i];
      const p=project(rotate(particle,.08+elapsed*.007,elapsed*.025,.07));
      const r=particle.size*p[2]*(mobile?.82:1);
      const alpha=particle.alpha*(light?.60:1)*(.78+.22*Math.sin(elapsed*.5+particle.phase));
      if(p[0]<-8||p[0]>width+8||p[1]<-8||p[1]>height+8)continue;
      ctx.beginPath();ctx.fillStyle='rgba('+color+','+alpha.toFixed(3)+')';
      ctx.arc(p[0],p[1],r,0,TAU);ctx.fill();
    }
  }
  function sync() {
    const animate=visible&&!document.hidden&&!paused&&!reduced.matches;
    if(animate&&!frame){last=0;frame=requestAnimationFrame(tick);}
    if(!animate&&frame){cancelAnimationFrame(frame);frame=0;last=0;}
    toggle.hidden=reduced.matches;
  }
  function tick(now) {
    frame=0;
    if(!visible||document.hidden||paused||reduced.matches){sync();return;}
    const interval=width<760?62:42; // Cap painting to ~16 fps mobile, 24 fps desktop.
    if(!last||now-last>=interval) {
      elapsed+=last?Math.min((now-last)/1000,.14):0;
      last=now;driftX+=(pointerX-driftX)*.09;driftY+=(pointerY-driftY)*.09;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function resize(){position();draw();sync();}
  function pause(){paused=!paused;toggle.setAttribute('aria-pressed',String(paused));const label=paused?'Resume background movement':'Pause background movement';toggle.setAttribute('aria-label',label);toggle.title=label;sync();}
  toggle.addEventListener('click',pause);
  hero.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse')return;
    const r=hero.getBoundingClientRect();pointerX=(event.clientX-r.left)/width-.5;pointerY=(event.clientY-r.top)/height-.5;
  },{passive:true});
  hero.addEventListener('pointerleave',()=>{pointerX=pointerY=0;},{passive:true});
  window.addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',sync);
  const reducedChange=()=>{if(reduced.matches)draw();sync();};
  if(reduced.addEventListener)reduced.addEventListener('change',reducedChange);
  else if(reduced.addListener)reduced.addListener(reducedChange);
  if('MutationObserver' in window)new MutationObserver(()=>{draw();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync();},{threshold:.02}).observe(hero);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(hero);
  resize();
})();
