(() => {
  'use strict';
  const root = document.getElementById('tide-calendar'), tide = window.Tide;
  if (!root || !tide) return;
  const q = s => root.querySelector(s);
  const box = q('.tc-viewport'), prev = q('.tc-prev'), next = q('.tc-next');
  const favorites=q('#tc-favorites');
  const labels = {all:'全部',banner:'唤取',event:'活动',reward:'福利',story:'剧情',challenge:'挑战'};
  const DAY = 86400000, ZONE = 8 * 3600000, MIN = 60000;
  const day = t => Math.floor((t+ZONE)/DAY);
  const date = n => new Date(n*DAY);
  const iso = n => date(n).toISOString().slice(0,10);
  const md = n => iso(n).slice(5).replace('-','.');
  const week = n => '日一二三四五六'[date(n).getUTCDay()];
  const time = t => new Date(t+ZONE).toISOString().slice(11,16);
  const month = d => date(d).getUTCFullYear()*12+date(d).getUTCMonth();
  const first = m => Date.UTC(Math.floor(m/12),m%12,1)/DAY;
  const cap = (n,min,max) => Math.max(min,Math.min(max,n));
  const rows = tide.events.filter(x => x && Number.isFinite(x.start)).map(x => ({
    entry:x, id:x.id, kind:Object.hasOwn(labels,x.kind)?x.kind:'event', title:x.title,
    from:day(x.start), to:Number.isFinite(x.end)?day(x.end):Infinity,
    start:x.start, end:Number.isFinite(x.end)?x.end:null, permanent:!!x.permanent, limit:x.limit
  })).filter(x => x.end===null || x.end>=x.start).sort((a,b) => a.start-b.start || a.to-b.to);
  let today = day(tide.now());
  const begin = rows.length ? Math.min(...rows.map(x=>x.from)) : today;
  const finish = rows.length ? Math.max(...rows.map(x=>Number.isFinite(x.to)?x.to:x.from)) : today+6;
  let chosen = cap(today,begin,finish), full = true, kind = 'all', lo, hi, side, unit, seenWidth=0;
  let displayed=[], days=[], pointerIndex=-1, marker, marked=null, offsetFrame=0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function el(tag, cls, txt) {
    const node=document.createElement(tag);
    node.className='tc-'+cls;
    if (txt!==undefined) node.textContent=txt;
    if (tag==='button') node.type='button';
    return node;
  }
  function colored(node,k){node.dataset.tc=k;return node;}
  for(const [k,label] of Object.entries(labels)){
    const b=colored(el('button','filter'),k);
    b.dataset.filter=k;
    if(k!=='all')b.append(el('i','dot'));
    b.append(label);
    q('.tc-filters').append(b);
  }
  function stamp(x) {
    return x.end===null ? (x.permanent?'永久开放':x.limit||'截止待定') : md(x.to)+' '+time(x.end)+' 截止';
  }
  function controls() {
    const now=month(chosen);
    const left=box.scrollLeft, max=box.scrollWidth-box.clientWidth;
    const start=full ? left<=1 : now<=month(Math.min(today,begin));
    const end=full ? left>=max-1 : now>=month(Math.max(today,finish));
    if(prev.disabled!==start)prev.disabled=start;
    if(next.disabled!==end)next.disabled=end;
  }
  function center(n,animate) {
    const left=(n-lo+.5)*unit-(box.clientWidth-side)*.5;
    box.scrollTo({left:Math.max(0,left),behavior:animate&&!calm.matches?'smooth':'instant'});
  }
  function mark() {
    const current=days[chosen-lo];
    if(marked!==current){
      if(marked){marked.tabIndex=-1;marked.setAttribute('aria-pressed','false')}
      if(current){current.tabIndex=0;current.setAttribute('aria-pressed','true')}
      marked=current;
    }
    marker.style.setProperty('--tc-index',chosen-lo);
    const active=displayed.filter(x=>x.from<=chosen&&x.to>=chosen)
      .sort((a,b)=>(a.to===chosen?0:a.from===chosen?1:2)-(b.to===chosen?0:b.from===chosen?1:2) || a.to-b.to);
    const heading=(chosen===today?'今天 · ':'')+(date(chosen).getUTCMonth()+1)+' 月 '+date(chosen).getUTCDate()+' 日　周'+week(chosen);
    q('.tc-summary').replaceChildren(el('h3','date',heading),el('span','count',active.length+' 项'));
    const agenda=q('.tc-agenda');
    agenda.replaceChildren();
    if (!active.length) agenda.append(el('p','empty','这一天没有符合筛选的日程。'));
    for (const x of active) {
      const b=colored(el('button','card'),x.kind);
      b.dataset.event=x.id;
      const status=x.to===chosen?time(x.end)+' 截止':x.from===chosen?
        (x.entry.afterUpdate?'更新后开启':x.entry.dateOnly?'当日开启':time(x.start)+' 开启'):stamp(x);
      b.append(el('span','badge',labels[x.kind]),el('strong','name',x.title),el('span','status',status),el('span','more','›'));
      if (x.to===chosen) b.classList.add('tc-ending');
      agenda.append(b);
    }
  }
  function draw() {
    const m=month(chosen);
    lo=full ? begin : first(m);
    hi=full ? finish : first(m+1)-1;
    const n=hi-lo+1;
    seenWidth=box.clientWidth;
    side=parseFloat(getComputedStyle(box).getPropertyValue('--tc-side'))||160;
    unit=Math.max(42,Math.ceil((seenWidth-side)/n));
    box.style.setProperty('--tc-unit',unit+'px');
    box.style.setProperty('--tc-n',n);
    q('.tc-range').textContent=full ? iso(lo).replaceAll('-','.')+' – '+iso(hi).replaceAll('-','.') : Math.floor(m/12)+' 年 '+(m%12+1)+' 月';
    prev.setAttribute('aria-label',full?'向前浏览':'上个月');
    next.setAttribute('aria-label',full?'向后浏览':'下个月');
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='full')===full)));
    root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===kind)));
    displayed=rows.filter(x=>(!favorites.checked||tide.picked(x.entry))&&(kind==='all'||x.kind===kind)&&x.from<=hi&&x.to>=lo);
    const grid=el('div','grid'), dates=el('div','dates');
    dates.setAttribute('role','group');
    dates.setAttribute('aria-label','日期');
    dates.append(el('span','corner',displayed.length+' 项日程'));
    days=[];pointerIndex=-1;marked=null;
    for(let d=lo;d<=hi;d++){
      const b=el('button','day');
      b.dataset.day=d;
      b.tabIndex=-1;
      b.setAttribute('aria-pressed','false');
      b.setAttribute('aria-label',iso(d)+' 周'+week(d));
      if (d===today) b.setAttribute('aria-current','date');
      const dt=date(d);
      if (dt.getUTCDay()%6===0) b.classList.add('tc-weekend');
      b.append(el('span','dow',d===today?'今':week(d)),el('b','number',dt.getUTCDate()===1?(dt.getUTCMonth()+1)+'/1':dt.getUTCDate()));
      days.push(b);dates.append(b);
    }
    marker=el('div','focus');
    grid.append(dates,marker);
    if (lo<=today&&today<=hi) {
      const line=el('div','now');
      line.style.setProperty('--tc-index',today-lo);
      grid.append(line);
    }
    for(const x of displayed) {
      const row=colored(el('button','row'),x.kind);
      row.dataset.event=x.id;
      row.title=x.title+' · '+md(x.from)+' 起 · '+stamp(x);
      row.setAttribute('aria-label',row.title);
      const label=el('span','lane');
      label.append(el('i','dot'),el('span','name',x.title));
      const track=el('span','track'), bar=el('span','bar');
      const start=Math.max(0,(x.start+ZONE)/DAY-lo);
      const stop=x.end===null?n:Math.min(n,((Math.floor(x.end/MIN)+1)*MIN+ZONE)/DAY-lo);
      bar.style.left=start*unit+'px';
      bar.style.width=Math.max(5,(stop-start)*unit)+'px';
      if(stop-start>2.9) bar.append(el('span','ink',stamp(x)));
      if(x.end===null||x.to>hi)bar.classList.add('tc-continues');
      if(x.to<today)row.classList.add('tc-past');
      track.append(bar);row.append(label,track);grid.append(row);
    }
    if (!displayed.length) {
      const blank=el('p','empty',favorites.checked?'暂无匹配的收藏。点开活动，按星标收藏。':'这段时间暂无匹配的日程');
      blank.style.maxWidth=box.clientWidth+'px';grid.append(blank);
    }
    box.replaceChildren(grid);
    mark();decorate();center(chosen,false);controls();
  }
  function decorate(){
    const saved=new Map(rows.map(x=>[x.id,tide.picked(x.entry)]));
    for(const b of root.querySelectorAll('[data-event]')){
      const name=b.querySelector('.tc-name');
      if(name)name.classList.toggle('tc-saved',!!saved.get(b.dataset.event));
    }
  }
  function select(n,focus=false,move=false) {
    chosen=full?cap(n,begin,finish):cap(n,first(month(Math.min(today,begin))),first(month(Math.max(today,finish))+1)-1);
    if (chosen<lo||chosen>hi) draw();
    else {
      mark();decorate();
      const x=(chosen-lo)*unit-box.scrollLeft;
      if (move||x<0||x+unit>box.clientWidth-side) center(chosen,true);
    }
    if (focus) days[chosen-lo]?.focus({preventScroll:true});
    controls();
    window.dispatchEvent(new CustomEvent('tide:day',{detail:{date:iso(chosen)}}));
  }
  function step(dir) {
    if(full) {
      box.scrollBy({left:dir*Math.max(unit*2,box.clientWidth-side-unit),behavior:calm.matches?'instant':'smooth'});
    } else {
      const m=month(chosen)+dir;
      select(Math.min(first(m)+date(chosen).getUTCDate()-1,first(m+1)-1));
    }
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||!root.contains(b)||b.disabled)return;
    const d=b.dataset;
    if (d.event!==undefined) {
      const event=rows.find(x=>String(x.id)===d.event);
      if (event) tide.open(event.id);
    }
    else if (d.day!==undefined) select(+d.day);
    else if (d.mode) {
      full=d.mode==='full';
      if (full) chosen=cap(chosen,begin,finish);
      draw();
    } else if (d.filter) {
      kind=d.filter;draw();
    } else if (b===prev||b===next) step(b===prev?-1:1);
    else if (b.classList.contains('tc-today')) {
      today=day(tide.now());
      if(today<begin||today>finish)full=false;
      chosen=today;draw();select(today,false,true);
    }
  });
  box.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.target.dataset.day===undefined)return;
    const target={ArrowLeft:chosen-1,ArrowRight:chosen+1,ArrowUp:chosen-7,ArrowDown:chosen+7,Home:lo,End:hi}[e.key];
    if(target===undefined)return;
    e.preventDefault();select(target,true);
  });
  box.addEventListener('scroll',()=>{
    if(!offsetFrame) offsetFrame=requestAnimationFrame(()=>{offsetFrame=0;controls()});
  },{passive:true});
  // Panning is native for touch and trackpads. A mouse drag must not open an event.
  let pan=null, suppress=false, dragFrame=0, panTo=0;
  function applyPan(){dragFrame=0;box.scrollLeft=panTo}
  box.addEventListener('pointerdown',e=>{
    suppress=false;
    if(e.pointerType==='mouse' && e.button===0 && e.clientX<box.getBoundingClientRect().left+box.clientWidth)
      pan={id:e.pointerId,x:e.clientX,left:box.scrollLeft};
  });
  box.addEventListener('pointermove',e=>{
    if(!pan || pan.id!==e.pointerId || !(e.buttons&1))return;
    const diff=pan.x-e.clientX;
    if(!suppress && Math.abs(diff)<6)return;
    if(!suppress){box.setPointerCapture(e.pointerId);suppress=true}
    panTo=pan.left+diff;
    if(!dragFrame)dragFrame=requestAnimationFrame(applyPan);
  },{passive:true});
  for(const ev of ['pointerup','pointercancel','lostpointercapture']){
    window.addEventListener(ev,e=>{
      if(pan && pan.id===e.pointerId){
        if(dragFrame){cancelAnimationFrame(dragFrame);applyPan()}
        pan=null;setTimeout(()=>{suppress=false},0);
      }
    });
  }
  box.addEventListener('click',e=>{if(suppress&&e.detail)e.stopPropagation()},true);
  // A short impulse follows the pointer across the ruler. No idle animation.
  let hoverFrame=0, px=0;
  function ping(){
    hoverFrame=0;
    const x=px-box.getBoundingClientRect().left-side;
    const i=x>=0?Math.floor((box.scrollLeft+x)/unit):-1;
    if(i===pointerIndex)return;
    days[pointerIndex]?.classList.remove('tc-ping');
    pointerIndex=i;
    days[i]?.classList.add('tc-ping');
  }
  box.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||calm.matches||e.buttons)return;
    px=e.clientX;
    if(!hoverFrame)hoverFrame=requestAnimationFrame(ping);
  },{passive:true});
  box.addEventListener('pointerleave',()=>{
    cancelAnimationFrame(hoverFrame);hoverFrame=0;
    days[pointerIndex]?.classList.remove('tc-ping');pointerIndex=-1;
  });
  favorites.addEventListener('change',draw);
  let dirty=false;
  function sync(){
    if (!box.clientWidth) return;
    const now=day(tide.now());
    if (today!==now || box.clientWidth!==seenWidth || dirty) {
      dirty=false;
      if(chosen===today&&(!full||now<=finish&&now>=begin))chosen=now;
      today=now;draw();
    }
  }
  const modal=document.getElementById('tw-dialog');
  function refreshSaved(){
    if(!box.clientWidth){dirty=true;return}
    if(!favorites.checked){decorate();return}
    const old=displayed.map(x=>x.id).join();
    const updated=rows.filter(x=>tide.picked(x.entry)&&(kind==='all'||x.kind===kind)&&x.from<=hi&&x.to>=lo).map(x=>x.id).join();
    if(old===updated)return;
    const focus=root.contains(document.activeElement);
    draw();
    if(focus)favorites.focus({preventScroll:true});
  }
  window.addEventListener('tide:state',()=>{if(!modal.open)refreshSaved()});
  modal.addEventListener('close',refreshSaved);
  window.addEventListener('tide:view',e=>{if(e.detail?.view==='calendar') requestAnimationFrame(sync)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) sync()});
  window.addEventListener('pageshow',sync);
  if('ResizeObserver' in window) new ResizeObserver(sync).observe(box);
  else window.addEventListener('resize',sync,{passive:true});
  function midnight(){
    const now=tide.now();
    setTimeout(()=>{sync();midnight()},(day(now)+1)*DAY-ZONE-now+500);
  }
  sync();midnight();
})();
