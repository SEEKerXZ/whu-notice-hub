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
  let origin=0, range=1, viewH=0;
  let destination=0, restTimer=0, touching=false, goingIn=true, inputUntil=0;
  let movement=0, focusNext=false, lastProgress=-1, frame=0, prev=0, layoutFrame=0;
  const aim={x:0,y:0,hover:0};
  const scene={x:0,y:0,lightX:0,lightY:0,hover:0,press:0,age:0,progress:0,
    tone:themes.news,waves:[],arrival:0};
  const mast=$('.masthead');
  const properties=new Map();
  function prop(key,value) {
    if (properties.get(key)===value) return;
    properties.set(key,value);
    journey.parentElement.style.setProperty('--'+key,value);
  }
  let releaseTimer=0, pointer=null, samples=0, delayed=0;
  function reveal(p,initial) {
    const shrinking=1-ease(.015,.20,p);
    // Clear the silhouette while crossing the glass. Focused navigation
    // and open menus stay usable even if a keyboard user skips the flight.
    const navAlpha=1-ease(.09,.31,p)+ease(.842,.987,p);
    if(navAlpha<1)mast.style.setProperty('--gate-nav',navAlpha);
    else mast.style.removeProperty('--gate-nav');
    mast.toggleAttribute('data-through',navAlpha<.12);
    prop('links-alpha',ease(.56,.84,initial)*shrinking);
    prop('links-hit',initial>.61 && p<.125?'auto':'none');
    prop('gate-state',initial>.48 && p<.13?'visible':'hidden');
    prop('dive-hit',initial>.26 && p<.125?'auto':'none');
    prop('links-y',((1-initial)*26+ease(0,.29,p)*viewH*.065)+'px');
    prop('links-scale',1+.28*ease(0,.28,p));
    prop('dive-alpha',ease(.19,.46,initial)*(1-ease(0,.14,p)));
    // Cancel the page's remaining vertical displacement. Only the camera
    // moves during the passage, so the search bar stays behind the opening.
    prop('pin',Math.min(0,scrollY-origin-range)+'px');
    prop('eye-line',viewH*.47+'px');
    prop('page-scale',.18+.82*ease(.39,1,p));
    prop('copy-alpha',ease(.23,.64,p));
    copy.toggleAttribute('data-covered',p<.99);
    copy.toggleAttribute('data-settled',p>=1);
    journey.parentElement.toggleAttribute('data-flying',p>0&&p<1);
    surface.toggleAttribute('data-covered',p>.205);
    surface.toggleAttribute('data-passed',p>=1);
    root.classList.toggle('over-space',p<.60);
    if (focusNext && p>=1) {
      focusNext.focus({preventScroll:true});
      focusNext=false;
    }
  }
  function next() {
    if (!frame && active && enabled && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function showFrame(refresh=true) {
    if(refresh)reveal(scene.progress,scene.arrival);
    if (scene.progress>=1 && destination>=1) {
      active=false;
      scene.arrival=1;
      lastProgress=1;
      pointer=null;
      if (!releaseTimer) releaseTimer=setTimeout(() => {
        releaseTimer=0;
        // A quick reverse keeps the glass warm. On the content page let
        // the browser reclaim all three full-screen backing stores.
        if (enabled && !active && scene.progress===1) space.release();
      },2200);
      cancelAnimationFrame(frame);
      frame=0;
      return;
    }
    if (releaseTimer) {clearTimeout(releaseTimer);releaseTimer=0;}
    space.render(scene);
    lastProgress=scene.progress;
  }
  function draw(now) {
    frame=0;
    if (!active || !enabled || document.hidden) return;
    if (pointer) {settle(pointer,false);pointer=null;}
    const travelling=scene.progress!==destination;
    const busy=travelling || now-movement<425 || scene.arrival<.999 || scene.waves.length ||
      Math.abs(scene.progress-lastProgress)>.0001;
    if (now-prev<(busy ? (desktop.matches ? 12 : 14) : 42)) {next();return;}
    const elapsed=now-prev;
    // Only reduce in-motion fill rate after sustained missed frames, never on
    // the basis of a user-agent string, a single stall or a background pause.
    if (samples<12 && scene.arrival>.04 && scene.arrival<.95 && elapsed>0 && elapsed<105) {
      if (elapsed>27) delayed++;
      if (++samples===12 && delayed>=7) scene.lightweight=true;
    }
    const dt=Math.min(.065,Math.max(0,elapsed/1000));
    prev=now;
    const lag=1-Math.exp(-dt*7.6);
    scene.x+=(aim.x-scene.x)*lag;
    scene.y+=(aim.y-scene.y)*lag;
    scene.hover+=(aim.hover-scene.hover)*lag;
    scene.lightX+=(aim.x-scene.lightX)*Math.min(1,lag*1.7);
    scene.lightY+=(aim.y-scene.lightY)*Math.min(1,lag*1.7);
    scene.age+=dt;
    const u=clamp((now-opening)/4100);
    const arrival=.58*u+.42*ease(0,1,u);
    // Allow an early gesture to finish forming the letters before entering A.
    const entering=scene.arrival<1;
    scene.arrival=Math.max(arrival,Math.min(1,scene.arrival+(destination>0?dt*1.6:0)));
    if (travelling) {
      const distance=destination-scene.progress;
      const speed=distance>0 ? .64*(.08+.92*ease(.45,.83,scene.arrival)) : .90;
      const step=dt*speed;
      scene.progress=Math.abs(distance)<=step+.00001?destination:scene.progress+Math.sign(distance)*step;
    }
    scene.waves=scene.waves.filter(w => (w.p=Math.max(0,(now-w.start)/1000))<1);
    scene.press=scene.waves.reduce((v,w)=>Math.max(v,Math.sin(w.p*Math.PI)*(1-w.p)),0);
    showFrame(entering || travelling || lastProgress!==scene.progress);
    if (busy || now-movement<1400 || now-opening<4550) next();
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
    clearTimeout(restTimer);
    touching=e.touches.length===1;
    inputUntil=0;
    touch=null;
    if (window.visualViewport?.scale>1.01 || e.touches.length!==1 || e.target.closest?.('dialog,.search-pop,.mobile-nav,.dropdown,textarea,select,[contenteditable="true"]')) {
      touchReadyUntil=0;
      return;
    }
    const point=e.touches[0], end=origin+range;
    if (scrollY<origin+range*.835 || scene.progress<.835) {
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
    touching=e.touches.length>0;
    if(!touching) {
      if(scene.progress<.95)inputUntil=performance.now()+850;
      settleScroll();
    }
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
      if(scene.progress<.93){
        inputUntil=performance.now()+320;
        if(scrollY>=origin+range-.75 && event.cancelable)event.preventDefault();
      }
      return;
    }
    // Only the boundary between the portal and the opening has resistance.
    // Normal scrolling inside either section stays native.
    const y=scrollY, edge=origin+range;
    inputUntil=0;
    if (y<origin+range*.835 || scene.progress<.835) return;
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
  function settleScroll() {
    clearTimeout(restTimer);
    if (touching || destination<=0 || destination>=1 || !enabled || window.visualViewport?.scale>1.01) return;
    // Complete a short wheel gesture or swipe. Never leave a partly open
    // aperture covering the home page when the user lifts their finger.
    restTimer=setTimeout(()=>{
      if (!enabled || touching || destination<=0 || destination>=1 || document.hidden) return;
      const enter=goingIn?destination>Math.min(.052,32/range):destination>.92;
      window.scrollTo({top:origin+(enter?range:0),behavior:'instant'});
      updatePage();
    },155);
  }
  function updatePage(immediate=false) {
    if (!enabled) return;
    const jump=immediate===true || document.hidden;
    holdAtBoundary();
    const y=scrollY-origin;
    const target=y>=range-.75?1:y<=.75?0:clamp(y/range);
    if (target===1 && !active && !focusNext && copy.hasAttribute('data-settled')) return;
    if (target!==destination) {
      goingIn=target>destination;
      if(!goingIn)focusNext=false;
      movement=performance.now();
      destination=target;
    }
    if (jump) {
      scene.progress=target;
      if(target>0)scene.arrival=1;
    } else if (y>range+1 && scene.progress<.93 && !focusNext && goingIn && (touching || performance.now()<inputUntil)) {
      // A fast flick should land at the start of the home page, not halfway down.
      window.scrollTo({top:origin+range,behavior:'instant'});
    }
    settleScroll();
    if (jump || (scene.progress===1 && target===1)) {
      active=scene.progress<1;
      showFrame();
    } else {
      active=true;
    }
    if(active)next();
  }
  function measure() {
    if (!enabled) return;
    clearReturnBrake();
    // Keep the same offset into the portal on desktop height changes.
    const previousEnd=viewH ? origin+range : null;
    const rect=surface.getBoundingClientRect();
    viewH=rect.height;
    origin=journey.getBoundingClientRect().top+scrollY;
    range=Math.max(1,journey.offsetHeight);
    if (previousEnd!==null && (scene.progress>=.97 || destination===1) && Math.abs(previousEnd-origin-range)>1) {
      window.scrollTo({top:origin+range+Math.max(0,scrollY-previousEnd),behavior:'instant'});
    }
    if (active || previousEnd===null || scene.progress<1) space.resize();
    copy.removeAttribute('data-settled');
    updatePage(previousEnd===null);
    if(previousEnd!==null && active)showFrame();
  }
  const resize=new ResizeObserver(() => {
    cancelAnimationFrame(layoutFrame);
    layoutFrame=requestAnimationFrame(measure);
  });
  function settle(e,schedule=true) {
    if (!enabled || !active || (e.pointerType==='touch' && e.type!=='pointerdown')) return;
    const box=surface.getBoundingClientRect();
    aim.x=2*(e.clientX-box.left)/box.width-1;
    aim.y=2*(e.clientY-box.top)/box.height-1;
    aim.hover=1;
    movement=performance.now();
    const section=e.target.closest('[data-jump]');
    scene.tone=themes[section?.dataset.jump]||themes.news;
    if(schedule)next();
  }
  surface.addEventListener('pointermove',e => {
    if (!enabled || !active || e.pointerType==='touch') return;
    pointer=e;
    next();
  },{passive:true});
  surface.addEventListener('pointerleave',() => {
    pointer=null;
    aim.x=aim.y=aim.hover=0;
    movement=performance.now();
    next();
  });
  surface.addEventListener('pointerdown',event => {
    if (!enabled || !active || event.button!==0 || !event.isPrimary) return;
    pointer=null;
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
    inputUntil=0;
    window.scrollTo({top,behavior:'instant'});
    updatePage(!smooth);
  }
  for (const link of [...shortcuts,$('.dive'),$('.wave-gate'),$('.skip')]) {
    link.addEventListener('click',event => {
      if (!enabled || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey || event.defaultPrevented) return;
      const target=link.classList.contains('skip') ? copy : document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      enterContent(target,!link.classList.contains('skip'));
    });
  }
  // The site search shortcut, Ctrl/Cmd+K, and keyboard tabbing must
  // work before the opening finishes, without focusing invisible content.
  copy.addEventListener('focusin',event => {
    if (!enabled || focusNext) return;
    const search=event.target.id==='searchInput';
    if (scene.progress<1 || scrollY<origin+range*(search ? .99 : .73)) {
      window.scrollTo({top:origin+range,behavior:'instant'});
      updatePage(true);
    }
  });
  function followFragment() {
    if (!enabled) return;
    const hash=location.hash;
    if (hash==='#explore' || hash==='#main') enterContent(copy,false);
    else if (hash==='#searchInput') enterContent($('#searchInput'),false);
    else if (hash==='#faq') {
      enterContent(copy,false);
      $('#faq').scrollIntoView({block:'start',behavior:'instant'});
    }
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
    else {updatePage();next();}
  });
  window.addEventListener('pagehide',() => {cancelAnimationFrame(frame);frame=0;});
  window.addEventListener('pageshow', () => {
    updatePage();
    if (active) next();
  });

  function fallback() {
    clearReturnBrake();
    clearTimeout(restTimer);
    clearTimeout(releaseTimer);
    releaseTimer=0;
    pointer=null;
    properties.clear();
    touching=false;
    inputUntil=destination=0;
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
    surface.removeAttribute('data-passed');
    mast.style.removeProperty('--gate-nav');
    mast.removeAttribute('data-through');
    journey.parentElement.removeAttribute('data-flying');
    journey.parentElement.removeAttribute('style');
    if (wasEnabled) window.scrollTo({top:offset,behavior:'instant'});
    viewH=0;
    scene.progress=scene.arrival=0;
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
      const {createSpace}=await import('/static/wave-space.js?v=a2');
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
        updatePage(true);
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
