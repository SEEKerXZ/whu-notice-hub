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
    const pin=Math.min(0,scrollY-origin-range)+'px';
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
    prop('pin',pin);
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
    if (crossing && !settledAt && scene.progress===(crossing>0?1:0)) settledAt=performance.now();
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
    if (!busy && now-prev<(desktop.matches?32:42)) {next();return;}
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
  // Filter a whole gesture at each edge. One huge wheel delta has the
  // same weight as one notch, and a falling trackpad tail cannot build up.
  function returnResistance() {
    let last=-Infinity, direction=0, started=0, total=0, steady=0;
    let previous=0, peak=0, falling=0, prior=0;
    function reset() { direction=0; last=-Infinity; }
    function push(dir,px,now) {
      const gap=now-last;
      if (dir!==direction || gap>190) {
        // Carry at most one notch from each distinct pull. Otherwise slower
        // mechanical wheels can miss the higher return threshold forever.
        prior=dir===direction && gap<1250 && total>=32 && px>=8
          ? Math.min(210,prior+Math.min(90,total)) : 0;
        direction=dir;
        started=now;
        total=steady=previous=peak=falling=0;
      }
      last=now;
      const step=Math.min(90,px);
      total+=step;
      peak=Math.max(peak,px);
      falling=px<previous?falling+1:px>previous?0:falling;
      steady=px<6 || px<previous*.94 || px<peak*.78 || falling>=3 ? 0 : steady+step;
      previous=px;
      if (prior>=60 && prior+total>=(dir>0?160:240) && steady>=32) return true;
      return now-started>=(dir>0?195:255) && total>=(dir>0?360:420) && steady>=150;
    }
    return {push,reset};
  }
  const brake=returnResistance();
  let stopY=0, protectUntil=0, blocked=0, crossing=0, settledAt=0;
  let touch=null, touchReadyUntil=0, touchDir=0;
  let nextRecoil=0, recoil=null;
  const ignore='dialog,.search-pop,.mobile-nav,.dropdown,textarea,select,[contenteditable="true"]';
  function releaseStop() {
    blocked=protectUntil=0;
    recoil?.cancel();
    recoil=null;
  }
  function clearReturnBrake(e) {
    // A touch pointerdown precedes touchstart. Keep the previous swipe
    // until we have enough information to distinguish a repeat from a tap.
    if (e?.pointerType==='touch') return;
    releaseStop();
    brake.reset();
    crossing=touchReadyUntil=touchDir=settledAt=nextRecoil=0;
    touch=null;
  }
  function locked(now) {
    if (crossing && settledAt && !touching && now-settledAt>=240) crossing=0;
    return crossing!==0;
  }
  function cross(dir) {
    clearReturnBrake();
    clearTimeout(restTimer);
    crossing=dir;
    inputUntil=0;
    window.scrollTo({top:origin+(dir>0?range:0),behavior:'instant'});
    updatePage();
  }
  function cushion(pixels) {
    const node=blocked>0?surface:copy;
    if (recoil?.playState==='running' || !node.animate) return;
    const pull=-blocked*(4+8*(1-Math.exp(-pixels/100)));
    recoil=node.animate([
      {translate:'0 0',easing:'cubic-bezier(.22,.65,.35,1)'},
      {translate:'0 '+pull+'px',offset:.26,easing:'cubic-bezier(.2,.65,.25,1)'},
      {translate:'0 0'}
    ],{duration:320});
  }
  // Keep normal reading, zooming and panning native. A swipe that began
  // inside the article list can only reach its top, never cross both pages.
  function startPull(e) {
    if (!enabled) return;
    focusNext=false;
    clearTimeout(restTimer);
    const now=performance.now(), busy=locked(now);
    touching=e.touches.length===1;
    touch=null;
    inputUntil=0;
    brake.reset();
    releaseStop();
    if (!touching || busy || window.visualViewport?.scale>1.01 || e.target.closest?.(ignore)) {
      touchReadyUntil=0;
      return;
    }
    const p=e.touches[0], edge=origin+range;
    const dir=scrollY<=origin+4 && scene.progress<.15 ? 1 :
      scrollY>=edge-4 && scene.progress>.85 ? -1 : 0;
    if (!dir) return;
    blocked=dir;
    stopY=dir>0?origin:edge;
    protectUntil=now+1200;
    touch={x:p.clientX,y:p.clientY,dir,atEdge:dir>0 || scrollY<=edge+4,
      repeat:dir===touchDir && now<touchReadyUntil,travel:0};
    touchReadyUntil=0;
  }
  function movePull(e) {
    if (!touch || e.touches.length!==1) return;
    const p=e.touches[0], dx=Math.abs(p.clientX-touch.x);
    const dy=(touch.y-p.clientY)*touch.dir;
    if (Math.max(Math.abs(dy),dx)<3) return;
    if (dy<=dx) {touch.travel=0;return;}
    touch.travel=dy;
    const now=performance.now();
    protectUntil=now+1200;
    if (!touch.atEdge) return;
    const threshold=touch.repeat?86:Math.max(150,Math.min(215,viewH*.22));
    if (dy>=threshold) {cross(touch.dir);return;}
    if (dy>=36 && now>=nextRecoil) {cushion(dy);nextRecoil=now+340;}
  }
  function endPull(e) {
    touching=e.touches.length>0;
    const now=performance.now();
    if (touch && touch.atEdge && e.type==='touchend' && touch.travel>=64) {
      touchDir=touch.dir;
      touchReadyUntil=now+1250;
    }
    if (blocked) protectUntil=now+1450;
    touch=null;
    if (!touching) settleScroll();
  }
  function onWheel(event) {
    const mode=event.deltaMode;
    if (!enabled || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || Math.abs(event.deltaX)>=Math.abs(event.deltaY) ||
        event.target.closest?.(ignore) || window.visualViewport?.scale>1.01) return;
    focusNext=false;
    touchReadyUntil=0;
    const now=performance.now();
    if (locked(now)) {
      if (event.cancelable) event.preventDefault();
      return;
    }
    if (blocked && protectUntil>now) holdAtBoundary();
    const dir=Math.sign(event.deltaY), edge=origin+range;
    const gap=dir>0?origin-scrollY:scrollY-edge;
    const pixels=Math.abs(event.deltaY)*(mode===1?20:mode===2?viewH:1);
    if (gap < -4 || (dir>0?scene.progress>.15:scene.progress<.85)) {
      releaseStop();
      brake.reset();
      return;
    }
    blocked=dir;
    stopY=dir>0?origin:edge;
    protectUntil=now+290;
    if (gap>pixels+1) {brake.reset();return;}
    if (event.cancelable) event.preventDefault();
    if (gap>1) window.scrollTo({top:stopY,behavior:'instant'});
    const remaining=Math.max(0,pixels-Math.max(gap,0));
    if (brake.push(dir,remaining,now)) {cross(dir);return;}
    if (now>=nextRecoil) cushion(remaining);
    nextRecoil=now+190;
  }
  // Some browsers make later momentum samples non-cancelable.
  function holdAtBoundary() {
    const now=performance.now();
    const pin=locked(now);
    const target=pin?origin+(crossing>0?range:0):stopY;
    if (pin ? Math.abs(scrollY-target)>.75 :
        blocked && (touch || now<protectUntil) && blocked*(scrollY-target)>.75) {
      const excess=Math.abs(scrollY-target);
      window.scrollTo({top:target,behavior:'instant'});
      if (!pin && now>=nextRecoil) cushion(excess);
      nextRecoil=now+190;
    }
  }
  function settleScroll() {
    clearTimeout(restTimer);
    if (touching || destination<=0 || destination>=1 || !enabled || window.visualViewport?.scale>1.01) return;
    // Settle a partial native gesture or scrollbar movement at an endpoint.
    restTimer=setTimeout(()=>{
      if (!enabled || touching || destination<=0 || destination>=1 || document.hidden) return;
      const enter=blocked ? (goingIn?destination>=.32:destination>.68)
        : (goingIn?destination>Math.min(.052,32/range):destination>.92);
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
      // Do not charge any time spent on a settled page to the first frame.
      if(!frame && movement-prev>80)prev=movement;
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
    if (!crossing && !touch && performance.now()>=protectUntil) clearReturnBrake();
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
      clearReturnBrake();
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
      const {createSpace}=await import('/static/wave-space.js?v=a3');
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
