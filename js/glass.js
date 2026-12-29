/* Liquid Glass: the Clear to Tinted level, the window's zoom button, and edge refraction.
   Refraction bends what is behind a glass control near its rim. It needs an SVG filter inside backdrop-filter, which only
   Chromium browsers run; elsewhere the CSS blur stays in place. */
(function(){
  'use strict';
  const root=document.documentElement,LEVEL='kept4.glass',FULL='kept4.full';
  const DEFAULT_LEVEL=50,RIM=16,BEND=26,MAX_AREA=520000,CACHE_MAX=40;
  const GLASS='.tgroup,.bar .presetb,.hask2,.composer,.leg .compbox,#layer .menu,#layer .dlg,#layer .pal,.leg .menu,.leg .modal';
  const read=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){/* private mode: the choice lasts until reload */}};
  const clampLevel=v=>Math.min(100,Math.max(0,Number.isFinite(+v)?+v:DEFAULT_LEVEL));

  let level=clampLevel(read(LEVEL,DEFAULT_LEVEL));
  const applyLevel=()=>root.style.setProperty('--lg-t',String(level/100));
  applyLevel();
  root.classList.toggle('lg-full',read(FULL,false)===true);
  window.KeptGlass={level:()=>level};

  document.addEventListener('input',e=>{
    if(!e.target.matches||!e.target.matches('[data-lg-level]'))return;
    level=clampLevel(e.target.value);applyLevel();write(LEVEL,level);
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('[data-lg-zoom]');if(!b)return;
    const full=root.classList.toggle('lg-full');write(FULL,full);
    const label=full?'Show as a window':'Fill the screen';b.setAttribute('aria-label',label);b.title=label;
    window.dispatchEvent(new Event('resize'));
  });

  const plain=matchMedia('(prefers-reduced-transparency:reduce),(prefers-contrast:more)');
  if(!navigator.userAgentData||!CSS.supports('backdrop-filter','url(#x)'))return;

  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');
  svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.position='absolute';
  const cache=new Map();let serial=0;

  /* A picture the size of the control: mid grey where nothing moves, tinted towards the edge normal near the rim. */
  function lensMap(w,h,r){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d'),img=g.createImageData(w,h),d=img.data,hw=w/2,hh=h/2,rim=Math.min(RIM,hw,hh);
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const px=x+.5-hw,py=y+.5-hh,qx=Math.abs(px)-(hw-r),qy=Math.abs(py)-(hh-r);
      let nx=0,ny=0,dist;
      if(qx>0&&qy>0){const l=Math.hypot(qx,qy)||1;dist=r-l;nx=qx/l*Math.sign(px);ny=qy/l*Math.sign(py)}
      else if(qx>qy){dist=r-qx;nx=Math.sign(px)}
      else{dist=r-qy;ny=Math.sign(py)}
      const k=dist<rim?Math.pow(1-Math.max(0,dist)/rim,2.2):0;
      d[i]=128-nx*k*127;d[i+1]=128-ny*k*127;d[i+2]=128;d[i+3]=255;
    }
    g.putImageData(img,0,0);return c.toDataURL();
  }
  function lensId(w,h,r){
    const key=w+'x'+h+'x'+r,hit=cache.get(key);if(hit)return hit;
    if(cache.size>=CACHE_MAX){const used=new Set([...document.querySelectorAll('[data-lens]')].map(e=>e.dataset.lens));
      for(const[k,id]of cache)if(!used.has(id)){const n=document.getElementById(id);if(n)n.remove();cache.delete(k)}}
    const id='lg-lens-'+(++serial),f=document.createElementNS(NS,'filter'),im=document.createElementNS(NS,'feImage'),dm=document.createElementNS(NS,'feDisplacementMap');
    const set=(n,o)=>Object.entries(o).forEach(([k,v])=>n.setAttribute(k,v));
    set(f,{id,x:0,y:0,width:w,height:h,filterUnits:'userSpaceOnUse',primitiveUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'});
    set(im,{href:lensMap(w,h,r),x:0,y:0,width:w,height:h,preserveAspectRatio:'none',result:'m'});
    set(dm,{in:'SourceGraphic',in2:'m',scale:BEND*2,xChannelSelector:'R',yChannelSelector:'G'});
    f.append(im,dm);svg.append(f);cache.set(key,id);return id;
  }
  function fit(el){
    const w=el.offsetWidth,h=el.offsetHeight;
    if(plain.matches||!w||!h||w*h>MAX_AREA){if(el.dataset.lens){delete el.dataset.lens;el.style.backdropFilter=''}return}
    const r=Math.round(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0,w/2,h/2)),id=lensId(w,h,r);
    if(el.dataset.lens===id)return;
    el.dataset.lens=id;el.style.backdropFilter='blur(var(--lens-blur,calc(var(--lg-blur)*.5))) url(#'+id+') saturate(180%)';
  }
  let queued=false;const watched=new WeakSet();
  const sizes=new ResizeObserver(es=>es.forEach(e=>{if(e.target.isConnected)fit(e.target)}));
  const scan=()=>{queued=false;document.querySelectorAll(GLASS).forEach(el=>{if(!watched.has(el)){watched.add(el);sizes.observe(el)}})};
  const queue=()=>{if(!queued){queued=true;requestAnimationFrame(scan)}};
  document.body.prepend(svg);
  new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});
  plain.addEventListener('change',()=>document.querySelectorAll(GLASS).forEach(fit));
  queue();
})();
