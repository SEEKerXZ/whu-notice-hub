// This is a regular page. Links and section changes work with no canvas.
(() => {
  const $ = sel => document.querySelector(sel);
  const all = sel => [...document.querySelectorAll(sel)];
  const root = document.documentElement;
  const journey = $('#journey');
  const surface = $('.wave-space');
  const copy = $('#explore');
  const canvas = $('.wave-horizon');
  const backdrop = $('.wave-fallback');
  const destinations = all('.shortcut[data-topic]');
  const shortcuts = all('[data-jump]');
  const screenMedia=matchMedia('screen');
  const desktop = matchMedia($('#desktopGlass').media);
  const reduced = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), (prefers-reduced-transparency: reduce)');
  const clamp = n => Math.max(0, Math.min(1,n));
  const ease = (a,b,x) => {
    const k = clamp((x-a)/(b-a));
    return k*k*(3-2*k);
  };
  const themes = {news:'46,158,255', study:'18,224,158', bench:'140,82,255', book:'242,135,44'};
  function choose(key) {
    for (const a of shortcuts) {
      if (a.dataset.jump===key) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
    for (const a of destinations) a.toggleAttribute('data-chosen',a.dataset.topic===key);
  }

  let space, loading=false, enabled=false, opening=0, active=false;
  let resumeContent=false;
  let origin=0, range=1, viewW=0, viewH=0, center=.5;
  let movement=0, focusNext=false, lastProgress=-1, frame=0, prev=0, layoutFrame=0;
  const aim={x:0,y:0,hover:0};
  const scene={x:0,y:0,lightX:0,lightY:0,hover:0,press:0,age:0,progress:0,
    tone:themes.news,waves:[],arrival:0};
  const prop=(key,value) => journey.parentElement.style.setProperty('--'+key,value);
  function reveal(p,initial) {
    const maxR=Math.hypot(viewW*Math.max(center,1-center),viewH*1.12)+12;
    const arc=viewH*.098+(maxR-viewH*.098)*ease(0,.83,p);
    prop('radius',arc+'px');
    prop('center',center*100+'%');
    prop('edge-alpha',ease(.01,.13,p)*(1-ease(.74,.84,p)));
    prop('links-alpha',ease(.56,.84,initial)*(1-ease(.038,.29,p)));
    prop('links-hit',initial>.61 && p<.23?'auto':'none');
    prop('dive-hit',initial>.26 && p<.125?'auto':'none');
    prop('links-y',((1-initial)*26-p*viewH*.21)+'px');
    prop('dive-alpha',ease(.19,.46,initial)*(1-ease(0,.14,p)));
    prop('line-start',1-ease(.27,.43,p));
    prop('line-middle',1-ease(.3,.47,p));
    prop('line-end',1-ease(.33,.51,p));
    prop('emblem-y',(91-80*ease(.2,.69,p))+'%');
    prop('emblem-alpha',ease(.26,.37,p)*(1-ease(.5,.68,p)));
    prop('copy-alpha',ease(.56,.735,p));
    prop('copy-offset',(1-ease(.54,.96,p))*40+'px');
    prop('dock-offset',(1-ease(.62,.97,p))*23+'px');
    copy.toggleAttribute('data-covered',p<.61);
    copy.toggleAttribute('data-settled',p>=.97);
    surface.toggleAttribute('data-covered',p>.31);
    root.classList.toggle('over-space',arc < viewH*1.12 - 88);
    if (focusNext && p>.978) {
      const target=focusNext;
      focusNext=false;
      target.focus({preventScroll:true});
    }
  }
  function next() {
    if (!frame && active && enabled && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function draw(now) {
    frame=0;
    if (!active || !enabled || document.hidden) return;
    const busy=now-movement<425 || scene.arrival<.999 || scene.waves.length ||
      Math.abs(scene.progress-lastProgress)>.0001;
    if (now-prev<(busy ? (desktop.matches ? 14 : 20) : 42)) { next(); return; }
    const dt=Math.min(.05,Math.max(0,(now-prev)/1000));
    prev=now;
    const lag=1-Math.exp(-dt*7.6);
    scene.x+=(aim.x-scene.x)*lag;
    scene.y+=(aim.y-scene.y)*lag;
    scene.hover+=(aim.hover-scene.hover)*lag;
    scene.lightX+=(aim.x-scene.lightX)*Math.min(1,lag*1.7);
    scene.lightY+=(aim.y-scene.lightY)*Math.min(1,lag*1.7);
    scene.age+=dt;
    // Give the tunnel, wordmark and final glint room to settle. Scroll
    // can advance the opening at any point; never gate the real content.
    const initial=scene.arrival;
    const u=clamp((now-opening)/4100);
    const arrival=.58*u+.42*ease(0,1,u);
    scene.arrival=Math.max(initial,arrival,ease(.025,.34,scene.progress));
    scene.waves=scene.waves.filter(w => (w.p=Math.max(0,(now-w.start)/1000))<1);
    scene.press=scene.waves.reduce((v,w)=>Math.max(v,Math.sin(w.p*Math.PI)*(1-w.p)),0);
    if (scene.arrival!==initial) reveal(scene.progress,scene.arrival);
    space.render(scene);
    lastProgress=scene.progress;
    if (busy || now-movement<5200 || now-opening<5400) next();
  }
  function returnResistance() {
    let last=-Infinity, start=0, distance=0, previous=0, steady=0;
    let repeat=false, passed=false;
    function reset() {
      last=-Infinity;
      passed=false;
    }
    function push(pixels,now) {
      const pause=now-last;
      if (pause>175) {
        // A second, distinct pull is intentional. A single large trackpad
        // impulse counts only once, even if it spans the whole viewport.
        repeat=pause<1850;
        start=now;
        distance=steady=previous=0;
        passed=false;
      }
      last=now;
      const step=Math.min(pixels,110);
      distance+=step;
      // A row of wheel notches can also cross the stop without a pause.
      // Falling momentum samples cannot accumulate deliberate pressure.
      if (pixels<previous*.94 || pixels<12) steady=0;
      else steady+=step;
      previous=pixels;
      if ((repeat && distance>=85) ||
          (now-start>=230 && distance>=360 && steady>=180)) passed=true;
      return passed;
    }
    return {push,reset};
  }
  const brake=returnResistance();
  let stopY=0, protectUntil=0, nextRecoil=0, recoil=null;
  function clearReturnBrake() {
    brake.reset();
    protectUntil=nextRecoil=0;
    recoil?.cancel();
    recoil=null;
  }
  function cushion(pixels) {
    if (recoil?.playState==='running' || !copy.animate) return;
    const pull=6+12*(1-Math.exp(-pixels/100));
    recoil=copy.animate([
      {translate:'0 0',easing:'cubic-bezier(.22,.65,.35,1)'},
      {translate:'0 '+pull+'px',offset:.26,easing:'cubic-bezier(.2,.65,.25,1)'},
      {translate:'0 0'}
    ],{duration:360});
  }
  // Native touch scrolls stay passive. Stop a returning flick once at the
  // content boundary; a fresh swipe from there can reveal the glass again.
  let touch=null, touchReadyUntil=0;
  function startPull(e) {
    if (!enabled) return;
    focusNext=false;
    clearReturnBrake();
    touch=null;
    if (window.visualViewport?.scale>1.01 || e.touches.length!==1 || e.target.closest?.('dialog,.search-pop,.mobile-nav,.dropdown,textarea,select,[contenteditable="true"]')) {
      touchReadyUntil=0;
      return;
    }
    const point=e.touches[0], end=origin+range;
    if (scrollY<origin+range*.835) {
      touchReadyUntil=0;
      return;
    }
    touch={x:point.clientX,y:point.clientY,boundary:Math.min(scrollY,end),
      repeat:scrollY<=end+4 && performance.now()<touchReadyUntil};
  }
  function movePull(e) {
    if (!touch || e.touches.length!==1) return;
    const point=e.touches[0];
    const dy=point.clientY-touch.y, dx=point.clientX-touch.x;
    if (Math.max(Math.abs(dy),Math.abs(dx))<3) return;
    if (dy<0 && -dy>=Math.abs(dx)) {
      protectUntil=touchReadyUntil=0;
      touch.x=point.clientX;
      touch.y=point.clientY;
      touch.repeat=false;
      return;
    }
    if (Math.abs(dx)>dy) {
      protectUntil=touchReadyUntil=0;
      touch=null;
      return;
    }
    if (touch.repeat && dy>=34) {
      // The user deliberately pulled again. Let native momentum take over.
      protectUntil=touchReadyUntil=0;
      touch=null;
      return;
    }
    stopY=touch.boundary;
    protectUntil=performance.now()+900;
  }
  function endPull(e) {
    if (e.type==='touchcancel') {
      protectUntil=touchReadyUntil=0;
    } else if (touch && protectUntil) {
      protectUntil=performance.now()+1900;
    }
    touch=null;
  }
  function onWheel(event) {
    const mode=event.deltaMode;
    if (!enabled || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || Math.abs(event.deltaX)>=Math.abs(event.deltaY) ||
        event.target.closest?.('dialog,.search-pop,.dropdown,textarea,select,[contenteditable="true"]')) return;
    focusNext=false;
    if (event.deltaY>0) {
      touchReadyUntil=0;
      clearReturnBrake();
      return;
    }
    // Only the boundary between the portal and the opening has resistance.
    // Normal scrolling inside either section stays native.
    const y=scrollY, edge=origin+range;
    if (y<origin+range*.835) return;
    const units=mode===1 ? 20 : mode===2 ? viewH : 1;
    const pixels=-event.deltaY*units;
    const gap=Math.max(0,y-edge);
    const now=performance.now();
    stopY=Math.min(y,edge);
    protectUntil=now+180;
    if (gap>pixels+1) {
      brake.reset();
      return;
    }
    const remainder=Math.max(1,pixels-gap);
    if (brake.push(remainder,now)) {
      protectUntil=0;
      recoil?.cancel();
      return;
    }
    if (event.cancelable) event.preventDefault();
    if (gap>1) window.scrollTo({top:edge,behavior:'instant'});
    if (now>=nextRecoil) cushion(remainder);
    nextRecoil=now+175;
  }
  // Some browsers make momentum events non-cancelable or animate several
  // wheel ticks together. Clip any residual travel in that gesture only.
  function holdAtBoundary() {
    if (protectUntil && performance.now()<protectUntil && scrollY<stopY-1) {
      const excess=stopY-scrollY;
      window.scrollTo({top:stopY,behavior:'instant'});
      touchReadyUntil=performance.now()+2000;
      if (performance.now()>=nextRecoil) cushion(excess);
      nextRecoil=performance.now()+175;
    }
  }
  function updatePage() {
    if (!enabled) return;
    holdAtBoundary();
    const p=clamp((window.scrollY-origin)/range);
    if (p===1 && !active && !focusNext && copy.hasAttribute('data-settled')) return;
    if (p!==scene.progress) movement=performance.now();
    scene.progress=p;
    active=p<.835;
    reveal(p,scene.arrival);
    if (active) next();
    else {
      cancelAnimationFrame(frame);
      frame=0;
      scene.arrival=1;
    }
  }
  function measure() {
    if (!enabled) return;
    clearReturnBrake();
    // Keep the same offset into the portal on desktop height changes.
    const previousEnd=viewH ? origin+range : null;
    const rect=surface.getBoundingClientRect();
    viewW=rect.width;
    viewH=rect.height;
    origin=journey.getBoundingClientRect().top+scrollY;
    range=Math.max(1,journey.offsetHeight-viewH);
    if (previousEnd!==null && scene.progress>=.97 && Math.abs(previousEnd-origin-range)>1) {
      window.scrollTo({top:origin+range+Math.max(0,scrollY-previousEnd),behavior:'instant'});
    }
    const resized=space.resize();
    copy.removeAttribute('data-settled');
    updatePage();
    // Resizing clears the bitmap. Paint in the same frame, even if the
    // motion loop is throttled or the pointer has already come to rest.
    if (resized && active) space.render(scene);
  }
  const resize=new ResizeObserver(() => {
    cancelAnimationFrame(layoutFrame);
    layoutFrame=requestAnimationFrame(measure);
  });
  function settle(e) {
    if (!enabled || !active || (e.pointerType==='touch' && e.type!=='pointerdown')) return;
    const box=surface.getBoundingClientRect();
    aim.x=2*(e.clientX-box.left)/box.width-1;
    aim.y=2*(e.clientY-box.top)/box.height-1;
    aim.hover=1;
    movement=performance.now();
    const section=e.target.closest('[data-jump]');
    scene.tone=themes[section?.dataset.jump]||themes.news;
    next();
  }
  surface.addEventListener('pointermove',settle,{passive:true});
  surface.addEventListener('pointerleave',() => {
    aim.x=aim.y=aim.hover=0;
    movement=performance.now();
    next();
  });
  surface.addEventListener('pointerdown',event => {
    if (!enabled || !active || event.button!==0 || !event.isPrimary) return;
    settle(event);
    if (scene.waves.length>=3) scene.waves.shift();
    scene.waves.push({x:aim.x,y:aim.y,start:performance.now(),p:0});
    next();
  },{passive:true});
  for (const action of ['pointercancel','pointerup']) {
    surface.addEventListener(action,e=>{
      if (e.pointerType!=='touch' || !enabled) return;
      aim.x=aim.y=aim.hover=0;
      movement=performance.now();
      next();
    },{passive:true});
  }
  function enterContent(target, smooth) {
    clearReturnBrake();
    const key=target.dataset.topic;
    choose(key);
    const dock=$('.shortcuts');
    const extra=key ? Math.max(0,dock.offsetTop+dock.offsetHeight+28-viewH) : 0;
    const top=origin+range+extra;
    focusNext=target;
    window.scrollTo({top,behavior:smooth?'smooth':'instant'});
    if (!smooth || Math.abs(window.scrollY-top)<1) updatePage();
  }
  for (const link of [...shortcuts,$('.dive'),$('.skip')]) {
    link.addEventListener('click',event => {
      if (!enabled || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey || event.defaultPrevented) return;
      const target=link.classList.contains('skip') ? copy : document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      const rect=link.getBoundingClientRect();
      center=link.dataset.jump ? .5+((rect.x+rect.width*.5)/viewW-.5)*.46 : .5;
      enterContent(target,!link.classList.contains('skip'));
    });
  }
  // The site search shortcut, Ctrl/Cmd+K, and keyboard tabbing must
  // work before the opening finishes, without focusing invisible content.
  copy.addEventListener('focusin',event => {
    if (!enabled || focusNext) return;
    const search=event.target.id==='searchInput';
    if (scrollY<origin+range*(search ? .99 : .73)) {
      window.scrollTo({top:origin+range,behavior:'instant'});
      updatePage();
    }
  });
  function followFragment() {
    if (!enabled) return;
    const hash=location.hash;
    if (hash==='#explore' || hash==='#main') enterContent(copy,false);
    else if (hash==='#searchInput') enterContent($('#searchInput'),false);
    else if (hash==='#faq') $('#faq').scrollIntoView({block:'start'});
    else if (hash.startsWith('#part-')) {
      const target=destinations.find(a=>'#'+a.id===hash);
      if (target) enterContent(target,false);
    }
  }
  window.addEventListener('touchstart',startPull,{passive:true});
  window.addEventListener('touchmove',movePull,{passive:true});
  for (const type of ['touchend','touchcancel']) window.addEventListener(type,endPull,{passive:true});
  window.addEventListener('hashchange',followFragment);
  window.addEventListener('scroll',updatePage,{passive:true});
  // Keyboard, scrollbar drags and direct links must bypass the wheel brake.
  for (const type of ['keydown','pointerdown','pagehide','blur','hashchange']) {
    window.addEventListener(type,clearReturnBrake,{capture:true,passive:true});
  }
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) {cancelAnimationFrame(frame);frame=0;}
    else next();
  });
  window.addEventListener('pagehide',() => {cancelAnimationFrame(frame);frame=0;});
  window.addEventListener('pageshow', () => {
    updatePage();
    if (active) next();
  });

  function fallback() {
    clearReturnBrake();
    touch=null;
    touchReadyUntil=0;
    window.removeEventListener('wheel',onWheel);
    const wasEnabled=enabled;
    const offset=Math.max(0,scrollY-origin-range);
    if (wasEnabled) resumeContent=scene.progress>=.69;
    enabled=active=false;
    cancelAnimationFrame(frame);
    frame=0;
    resize.disconnect();
    canvas.hidden=true;
    canvas.width=canvas.height=1;
    space=null;
    backdrop.hidden=false;
    root.classList.remove('home-opening','tour-on','over-space');
    choose(null);
    focusNext=false;
    copy.removeAttribute('data-settled');
    scene.waves=[];
    aim.x=aim.y=aim.hover=0;
    copy.removeAttribute('data-covered');
    surface.removeAttribute('data-covered');
    journey.parentElement.removeAttribute('style');
    if (wasEnabled) window.scrollTo({top:offset,behavior:'instant'});
    viewH=0;
    scene.progress=0;
  }
  async function sync() {
    if (!screenMedia.matches || reduced.matches) {fallback();return;}
    if (loading || enabled) return;
    loading=true;
    const returning=!root.classList.contains('home-opening');
    const portalOffset=returning && (resumeContent || scrollY>2 || copy.contains(document.activeElement))
      ? scrollY : null;
    if (!returning) root.classList.toggle('over-space',scrollY<surface.clientHeight*.25);
    try {
      const {createSpace}=await import('/static/wave-space.js?v=4');
      if (!screenMedia.matches || reduced.matches) return;
      space=createSpace(canvas);
      enabled=true;
      canvas.hidden=false;
      root.classList.add('home-opening','tour-on');
      opening=performance.now();
      scene.arrival=scrollY>surface.clientHeight*.25 ? 1 : 0;
      measure();
      backdrop.hidden=true;
      resize.observe(surface);
      window.addEventListener('wheel',onWheel,{passive:false});
      if (portalOffset!==null) {
        window.scrollTo({top:origin+range+portalOffset,behavior:'instant'});
        updatePage();
      } else if (!returning || location.hash==='#explore') {
        followFragment();
      }
      resumeContent=false;
      next();
    } catch {
      fallback();
    } finally {loading=false;}
  }
  [screenMedia,reduced].forEach(query=>query.addEventListener('change',sync));
  sync();
})();
