// All enhancements are reversible. On compact or touch-first displays the
// original HTML, SVG and native browser navigation remain in control.
const desktop = matchMedia(document.getElementById('desktopGlass').media);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const opaque = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)');
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const px = n => n + 'px';
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const variable = (el, key, value) => el.style.setProperty('--' + key, value);
let live;

function activate() {
  const ctrl = new AbortController();
  const { signal } = ctrl;
  const on = (node, name, callback, options = {}) =>
    node.addEventListener(name, callback, { ...options, signal });
  const dispose = fn => signal.addEventListener('abort', fn, { once:true });
  const head = $('.masthead');
  const scroll = () => {
    head.classList.toggle('scrolled', scrollY > 6);
    const tap = $('.glass-tap');
    if (tap) tap.remove();
  };
  on(window, 'scroll', scroll, {passive:true});
  scroll();
  dispose(() => head.classList.remove('scrolled'));

  function slider(group, type) {
    const nav = type === 'nav', tabs = type === 'tabs';
    const links = $$(nav ? ':scope > a, :scope > details > summary' : tabs ? '.tab' : '.shortcut', group);
    const sheet = tabs ? $('.tab-indicator', group) : document.createElement('span');
    if (!sheet || !links.length) return;
    if (!tabs) {
      sheet.className = 'glass-slider';
      sheet.setAttribute('aria-hidden','true');
      group.append(sheet);
    }
    const selected = () => links.find(el => nav
      ? (el.hasAttribute('aria-current') || el.parentElement.hasAttribute('data-current'))
      : (tabs && el.classList.contains('active')));
    let last, trackingFrame=0, resizeFrame=0, shineFrame=0, shineTarget=null, pointerX=0;
    function follow(el, force = false) {
      if (signal.aborted || (last === el && !force)) return;
      last = el;
      if (!el) {
        sheet.classList.remove('visible');
        group.classList.remove('moving-tabs');
        return;
      }
      const container = group.getBoundingClientRect();
      const target = el.getBoundingClientRect();
      const extra = nav ? (innerWidth < 960 ? 8 : 13) : tabs ? 0 : -3;
      const height = nav ? 39 : tabs ? 3 : target.height + 8;
      const x = target.left - container.left - group.clientLeft - extra;
      const y = target.top - container.top - group.clientTop + (tabs ? target.height - 3 : (target.height - height) / 2);
      variable(sheet, 'gx', px(x));
      variable(sheet, 'gy', px(y));
      // Keep the navigation and underline layout boxes fixed while gliding.
      // Dock cells have the same width, so render them directly at native size.
      const width = target.width + 2 * extra;
      const track = nav || tabs ? 88 : width;
      variable(sheet, 'gw', px(track));
      variable(sheet, 'gs', track > 0 ? width / track : 1);
      variable(sheet, 'gh', px(height));
      if (tabs) group.classList.add('moving-tabs');
      else {
        if (!sheet.classList.contains('visible')) {
          sheet.classList.remove('tracking');
          cancelAnimationFrame(trackingFrame);
          trackingFrame=requestAnimationFrame(()=>{
            trackingFrame=requestAnimationFrame(()=>{
              if(!signal.aborted)sheet.classList.add('tracking');
            });
          });
        }
        sheet.classList.add('visible');
        if (!force) {
          sheet.classList.add('glint');
          sheet.classList.toggle('glint-alt');
        }
      }
    }
    const reset = () => follow(selected());
    for (const el of links) {
      on(el, 'pointerenter', () => follow(el));
      on(el, 'focus', () => follow(el));
      on(el, 'pointermove', event => {
        pointerX=event.clientX;
        shineTarget=el;
        if(!shineFrame)shineFrame=requestAnimationFrame(()=>{
          shineFrame=0;
          if(signal.aborted || shineTarget!==last)return;
          const r=shineTarget.getBoundingClientRect();
          if(r.width)variable(sheet,'shine',clamp((pointerX-r.left)/r.width,0,1)*100+'%');
        });
      }, {passive:true});
    }
    on(group, 'pointerleave', reset);
    on(group, 'focusout', event => { if (!group.contains(event.relatedTarget)) reset(); });
    on(group, 'click', () => { if (tabs) requestAnimationFrame(reset); });
    on(window, 'pageshow', reset);
    const watcher = new ResizeObserver(() => {
      // During a window resize, keep the highlight fixed to the target text.
      follow(last || selected(),true);
      sheet.style.transition = 'none';
      cancelAnimationFrame(resizeFrame);
      resizeFrame=requestAnimationFrame(()=>{
        if(!signal.aborted)sheet.style.removeProperty('transition');
      });
    });
    watcher.observe(group);
    links.forEach(el => watcher.observe(el));
    group.classList.add('glass-ready');
    reset();
    dispose(() => {
      watcher.disconnect();
      cancelAnimationFrame(trackingFrame);
      cancelAnimationFrame(resizeFrame);
      cancelAnimationFrame(shineFrame);
      group.classList.remove('glass-ready','moving-tabs');
      if (!tabs) sheet.remove();
      else sheet.removeAttribute('style');
    });
  }
  slider($('.desktop-nav'), 'nav');
  $$('.shortcuts').forEach(group => slider(group, 'dock'));
  $$('.tabs').forEach(group => slider(group, 'tabs'));

  const reflective = '.shortcuts,.aa-search,.search,.submit,.tile,.chapters .chapter,.month,.btn,.rtab,.scale-toggle';
  $$(reflective).forEach(el => {
    let frame = 0, x = 0, y = 0;
    on(el, 'pointermove', e => {
      x=e.clientX;y=e.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (signal.aborted) return;
        const rect = el.getBoundingClientRect();
        variable(el,'spot-x',px(x - rect.left));
        variable(el,'spot-y',px(y - rect.top));
      });
    },{passive:true});
    dispose(() => {
      cancelAnimationFrame(frame);
      ['--spot-x','--spot-y'].forEach(key => el.style.removeProperty(key));
    });
  });

  function layer(name, lifetime) {
    const el = document.createElement('div');
    el.className = name;
    el.setAttribute('aria-hidden','true');
    document.body.append(el);
    setTimeout(() => el.remove(), lifetime);
    return el;
  }
  const plain = e => !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
  on(document,'pointerdown', e => {
    if (!plain(e) || e.pointerType === 'touch') return;
    const el = e.target.closest('.shortcut,.chapter,.month,.tile,.tab,.rtab,.btn,.icon-btn,.desktop-nav>a,.nav-group summary,.submit,.scale-toggle,.faq-item summary,.filters summary,.volume-nav>a,.explore-wave,.intro-choice');
    if (!el || el.closest('dialog')) return;
    const box = el.getBoundingClientRect();
    const radius=el.closest('.desktop-nav')?'35px':getComputedStyle(el).borderRadius;
    el.classList.add('ink-hit');
    setTimeout(() => el.classList.remove('ink-hit'),450);
    const tap = layer('glass-tap',560);
    Object.assign(tap.style,{left:px(box.x),top:px(box.y),width:px(box.width),height:px(box.height)});
    const x = e.clientX - box.x, y = e.clientY - box.y;
    variable(tap,'cx',px(x));
    variable(tap,'cy',px(y));
    variable(tap,'size',px(2 * Math.hypot(Math.max(box.width-x,x),Math.max(box.height-y,y))));
    variable(tap,'round',radius);
  }, {passive:true});

  function volumeSelected() {
    $$('.volume-nav a').forEach(a => {
      if (a.hash && a.hash === location.hash) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  on(window,'hashchange',volumeSelected);
  volumeSelected();
  function removeTransient() {
    $$('.ink-hit').forEach(el => el.classList.remove('ink-hit'));
    $$('.glass-flood,.glass-tap').forEach(el => el.remove());
  }
  function spread(x,y,path) {
    removeTransient();
    const wash = layer('glass-flood',920);
    variable(wash,'ox',px(x));
    variable(wash,'oy',px(y));
    variable(wash,'range',px(Math.hypot(Math.max(innerWidth-x,x),Math.max(innerHeight-y,y))+5));
    try {
      sessionStorage.setItem('wave:spread', JSON.stringify({path, time:Date.now(), x:x/innerWidth, y:y/innerHeight}));
    } catch {}
  }
  // Never capture a link, fetch it twice or delay the network request. The
  // outgoing material spreads as the browser loads the actual destination.
  on(document,'click', e => {
    if (!plain(e) || e.pointerType === 'touch') return;
    const link = e.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self') ||
        link.origin !== location.origin || link.id === 'openSearch' ||
        (link.pathname === location.pathname && link.search === location.search)) return;
    const r = link.getBoundingClientRect();
    spread(e.detail ? e.clientX : r.left+r.width/2, e.detail ? e.clientY : r.top+r.height/2, link.pathname);
  });
  on(document,'submit', e => {
    const form = e.target;
    if (e.defaultPrevented || form.method !== 'get' || (form.target && form.target !== '_self')) return;
    const url = new URL(form.action,location.href);
    if (url.origin !== location.origin) return;
    const box = (e.submitter || form).getBoundingClientRect();
    spread(box.left + box.width/2, box.top + box.height/2, url.pathname);
  });
  on(window,'resize',removeTransient,{passive:true});
  on(window,'pagehide',removeTransient);
  on(window,'pageshow',removeTransient);
  dispose(removeTransient);
  const art = $('img.wave-art');
  if (art) glassWave(art,on,dispose);
  return ctrl;
}

function syncDesktop() {
  const run = desktop.matches && !reduced.matches && !opaque.matches;
  if (run && !live) live = activate();
  if (!run && live) { live.abort(); live = null; }
}

// Draw the same family of cubics as wave-lines.svg. Only the portion that
// crosses the lens needs to be sampled: the rest stays a vector path.
function glassWave(image, on, dispose) {
  const stage = image.closest('.welcome');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx || !stage) return;
  const unit = clamp(window.devicePixelRatio || 1, 1.5, 2);
  canvas.width = Math.round(640 * unit);
  canvas.height = Math.round(320 * unit);
  canvas.className = 'wave-art glass-canvas';
  canvas.setAttribute('aria-hidden','true');
  ctx.setTransform(canvas.width / 640, 0, 0, canvas.height / 320, 0, 0);
  const ink = ctx.createLinearGradient(0,0,640,0);
  for (const [offset, color] of [[0,'#fff0'],[.09,'#bbbbbb90'],[.24,'#515155'],[.4,'#848488'],
    [.61,'#171719'],[.77,'#4d4d52'],[.93,'#aeaeafb8'],[1,'#fff0']]) ink.addColorStop(offset,color);
  let x = 405, y = 145, vx = 0, vy = 0, tx = x, ty = y;
  let over = false, held = false, pressure = 0, elapsed = 0;
  let rx, ry;

  // Only subdivide sections of the cubic under the glass lens.
  // Outside it the native cubic is exact and needs no JS point sampling.
  function segment(ax,ay,bx,by,cx,cy,dx,dy,n=80) {
    const ux=Math.max(0,x-Math.max(ax,bx,cx,dx),Math.min(ax,bx,cx,dx)-x)/rx;
    const uy=Math.max(0,y-Math.max(ay,by,cy,dy),Math.min(ay,by,cy,dy)-y)/ry;
    if(ux*ux+uy*uy>=1) {
      ctx.bezierCurveTo(bx,by,cx,cy,dx,dy);
      return;
    }
    if(n>10) {
      const ex=(ax+bx)*.5,ey=(ay+by)*.5,fx=(bx+cx)*.5,fy=(by+cy)*.5,
        gx=(cx+dx)*.5,gy=(cy+dy)*.5,hx=(ex+fx)*.5,hy=(ey+fy)*.5,
        jx=(fx+gx)*.5,jy=(fy+gy)*.5,mx=(hx+jx)*.5,my=(hy+jy)*.5;
      segment(ax,ay,ex,ey,hx,hy,mx,my,n/2);
      segment(mx,my,jx,jy,gx,gy,dx,dy,n/2);
      return;
    }
    for (let i = 1; i <= n; i++) {
      const u = i / n, v = 1-u, a = v*v*v, b = 3*v*v*u, c = 3*v*u*u, d = u*u*u;
      const sx = a*ax + b*bx + c*cx + d*dx, sy = a*ay + b*by + c*cy + d*dy;
      const cx0 = (sx-x)/rx, cy0 = (sy-y)/ry, r = cx0*cx0 + cy0*cy0;
      if (r >= 1) ctx.lineTo(sx,sy);
      else {
        const r2 = r*r, r4 = r2*r2;
        const bend = .24*(1-r) + .12*(1-r4*r4);
        ctx.lineTo(sx + (sx-x)*bend, sy + (sy-y)*bend);
      }
    }
  }
  function surface(t) {
    const rise = 12*Math.sin(t*.78) + .11*(y-145);
    const fall = 10*Math.cos(t*.86);
    const shift = Math.sin(t*.63)*9 + (x-405)*.055;
    ctx.strokeStyle = ink;
    ctx.lineWidth = .94;
    ctx.lineJoin = 'round';
    for (let i = 0; i <= 70; i++) {
      const s = i/70, mix = 1-2*s;
      const p = 180+54*s, q = 341-8*s+shift, z = 487-25*s;
      const h = 112+155*s+fall*mix, j = 220-124*s+rise*mix, k = 40+161*s+fall*mix;
      ctx.globalAlpha = .32+.61*Math.pow(1-s,1.2);
      ctx.beginPath();
      ctx.moveTo(1,203-34*s);
      segment(1,203-34*s,82,192-23*s,84+65*s,h+7*s,p,h);
      segment(p,h,257+30*s,h,255+44*s+shift,j,q,j);
      segment(q,j,418-23*s+shift,j,414-5*s,k,z,k);
      segment(z,k,563-24*s,k,551,158+37*s,639,144+37*s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function rim() {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx/78,ry/78);
    const glow = ctx.createRadialGradient(0,0,44,0,0,78);
    for (const [stop,color] of [[0,'#ffffff09'],[.69,'#ebf3ff17'],[.89,'#7184a125'],
      [.96,'#ffffffdd'],[1,'#bdcade63']]) glow.addColorStop(stop,color);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0,0,78,0,2*Math.PI);
    ctx.fill();
    const line = ctx.createLinearGradient(-53,-60,47,72);
    for (const [stop,color] of [[0,'#fff'],[.22,'#a5b2c7a0'],[.48,'#fff9'],[.8,'#fff'],[1,'#67799677']]) {
      line.addColorStop(stop,color);
    }
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.stroke();
    const lift = (x-405)*.065;
    const shine = ctx.createRadialGradient(-24-lift,-68,0,-24-lift,-68,68);
    shine.addColorStop(0,'#fffd');
    shine.addColorStop(1,'#fff0');
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.ellipse(-17,-37,58,35,-.42,0,2*Math.PI);
    ctx.fill();
    ctx.lineCap = 'round';
    for (const [r,a,b,w,alpha] of [[74,3.36,4.53,3,.98],[70,3.76,4.25,1.3,.83],
      [76,.34,1.32,2.3,.95],[72,.5,1.03,1,.72],[77,5.44,5.86,1.7,.92]]) {
      ctx.strokeStyle = '#fff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(0,0,r,a+lift*.012,b+lift*.012);
      ctx.stroke();
    }
    ctx.restore();
  }
  function draw() {
    rx = 78 + Math.min(6,Math.abs(vx)*.009) + pressure*8;
    ry = 78 + Math.min(4,Math.abs(vy)*.007) - pressure*6;
    ctx.clearRect(0,0,640,320);
    ctx.save();
    ctx.shadowColor = '#22365338';
    ctx.shadowBlur = 16*unit;
    ctx.shadowOffsetY = (7-3*pressure)*unit;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
    surface(elapsed);
    rim();
  }

  // The scaled portal may intersect the viewport behind the full-screen
  // opening. Intersection alone cannot tell whether the lens is visible.
  const copy = stage.closest('.home-content');
  const hidden = () => copy && (copy.hasAttribute('data-covered') ||
    (document.documentElement.classList.contains('home-opening') && !copy.hasAttribute('data-settled')));
  let frame = 0, prev = 0, until = 0, pointer, visible = false, disposed = false;
  function tick(now) {
    frame = 0;
    if (disposed || !visible || document.hidden || hidden()) return;
    if (pointer) {
      const e = pointer;
      pointer = null;
      const box = canvas.getBoundingClientRect();
      const u = (e.clientX-box.left)*640/box.width, v = (e.clientY-box.top)*320/box.height;
      over = u > 12 && u < 638 && v > 0 && v < 320 && !e.target.closest('.welcome-copy');
      if (over) {
        tx = clamp(u,100,540);
        ty = clamp(v,97,223);
      }
    }
    const active = Math.abs(vx)+Math.abs(vy) > 38 ||
      (over && Math.abs(x-tx)+Math.abs(y-ty) > .2) || Math.abs(pressure-Number(held)) > .01;
    if (!active && now >= until) return;
    frame = requestAnimationFrame(tick);
    if (!active && now-prev<32) return;
    const dt = Math.min((now-prev)*.001,.05);
    prev = now;
    elapsed += dt;
    if (!over) {
      tx = 405 + 25*Math.sin(elapsed*.57);
      ty = 145 + 10*Math.sin(elapsed*.83);
    }
    // Substeps give the lens the same damping on 60 Hz and 120 Hz panels.
    const steps = Math.ceil(dt*120);
    for (let i = 0; i < steps; i++) {
      const h = dt/steps;
      vx += (315*(tx-x)-27*vx)*h;
      vy += (315*(ty-y)-27*vy)*h;
      x += vx*h;
      y += vy*h;
      pressure += (Number(held)-pressure)*h*14;
    }
    draw();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = null;
    held = over = false;
  }
  function run() {
    if (disposed || !visible || document.hidden || hidden()) { stop(); return; }
    until = performance.now() + 2200;
    if (!frame) {
      prev = performance.now() - 17;
      frame = requestAnimationFrame(tick);
    }
  }
  draw();
  image.after(canvas);
  image.hidden = true;
  on(stage,'pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer = e;
    run();
  }, {passive:true});
  const leave = () => {pointer = null; over = held = false; run();};
  on(stage,'pointerleave',leave);
  on(stage,'pointerdown', e => {held = over && e.button === 0; run();});
  on(window,'pointerup', () => {if (held) {held = false; run();}});
  on(window,'pointercancel',leave);
  on(window,'blur',leave);
  on(document,'visibilitychange',run);
  on(window,'pagehide',stop);
  on(window,'pageshow',run);
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    run();
  });
  observer.observe(canvas);
  const cover = new MutationObserver(run);
  if (copy) {
    cover.observe(copy,{attributes:true,attributeFilter:['data-covered','data-settled']});
    cover.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  }
  dispose(() => {
    cover.disconnect();
    disposed = true;
    stop();
    observer.disconnect();
    image.hidden = false;
    canvas.remove();
  });
}

function ready() {
  [desktop,reduced,opaque].forEach(m => m.addEventListener('change',syncDesktop));
  syncDesktop();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',ready,{once:true});
else ready();
