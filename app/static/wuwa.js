(() => {
  'use strict';
  const root = document.getElementById('tide');
  if (!root) return;
  const $ = id => document.getElementById('tw-' + id);
  const data = JSON.parse(document.getElementById('tide-data').textContent);
  const events = data.events, pools = events.filter(e => e.chars), dialog = $('dialog');
  const labels = {banner:'唤取',event:'活动',reward:'福利',story:'剧情',challenge:'挑战'};
  const byId = id => events.find(e => e.id === id);
  const esc = s => String(s ?? '').replace(/[&"'<>]/g, c => ({'&':'&amp;','"':'&quot;',"'":'&#39;','<':'&lt;','>':'&gt;'}[c]));
  const external = (href,text) => '<a class="tw-link" rel="noopener noreferrer" target="_blank" href="'+esc(href)+'">'+esc(text)+' ↗</a>';
  const DAY = 86400000, ZONE = 28800000, RESET = 14400000;
  const now = () => Date.now(), cn = t => new Date(t + ZONE).toISOString();
  const md = t => cn(t).slice(5,10).replace('-','.'), hm = t => cn(t).slice(11,16);
  const at = t => md(t)+' '+hm(t);
  const day = () => Math.floor((now() + ZONE - RESET) / DAY);
  const monday = () => day() - (day()+3)%7;
  const status = e => now() < e.start ? 'next' : e.end != null && e.end < now() ? 'past' : e.permanent ? 'always' : 'live';
  const until = e => e.end == null ? e.permanent ? '永久开放' : e.limit || '截止待定' : at(e.end)+' 截止';
  const start = e => e.afterUpdate ? md(e.start)+' 更新后' : e.dateOnly ? md(e.start) : at(e.start);
  const range = e => start(e)+' — '+until(e);
  const phase = e => ({next:'即将开始',past:'已结束',always:'常驻',live:'进行中'})[status(e)];
  const eta = ms => {
    let n = Math.max(0,Math.ceil(ms/60000)), d = Math.floor(n/1440), h = Math.floor(n/60)%24;
    return (d?d+' 天 ':'')+(d||h?h+' 小时 ':'')+(n%60)+' 分';
  };
  const countdown = e => status(e)==='next' ? '距开启 '+eta(e.start-now()) :
    status(e)==='past' ? '已结束' : e.end ? '剩余 '+eta(e.end+1-now()) : until(e);
  const key = 'wave:wuwa:'+data.version+':tasks:1';
  let state = {}, current = '', filter='live', snapshot='', detailId='', charIndex=0;
  function loadState() {
    try { state = JSON.parse(localStorage.getItem(key) || '{}') || {}; }
    catch { unavailable(); }
    if (!state || typeof state!=='object'||Array.isArray(state)) state={};
    for (const k of ['kept','done','hidden','login']) if (!Array.isArray(state[k])) state[k]=[];
    if (state.day !== day()) {state.daily=[];state.day=day()}
    if (state.week !== monday()) {state.weekly=[];state.week=monday()}
    for (const k of ['daily','weekly']) if(!Array.isArray(state[k]))state[k]=[];
  }
  function unavailable() {
    $('storage').textContent='浏览器存储不可用，本页操作仅在本次访问中有效。';
  }
  function save() {
    try {localStorage.setItem(key,JSON.stringify(state))} catch {unavailable()}
  }
  function toggle(k,id) {
    state[k]=state[k].includes(id)?state[k].filter(v=>v!==id):state[k].concat(id);
    save();
  }
  const manual = [
    ['active','daily','领取活跃度奖励','活跃度达到 100 · 60 星声'],
    ['plates','daily','安排结晶波片','检查剩余波片与培养材料'],
    ['raid','weekly','战歌重奏','每周 3 次奖励机会 · 周一刷新']
  ];
  function tasks() {
    const a=manual.slice();
    const login=events.find(e=>e.days&&status(e)==='live');
    if(login && (state.login.length<login.days || state.login.includes(day())))
      a.splice(1,0,[login.id,'login',login.title+'签到','已记录 '+state.login.length+' / '+login.days+' 天']);
    return a;
  }
  function checks() {
    const rows=tasks().filter(x=>!state.hidden.includes(x[0]));
    let done=0;
    $('tasks').innerHTML=rows.map(([id,k,title,help])=>{
      const on=state[k].includes(k==='login'?day():id);
      done+=Number(on);
      return '<label class="tw-task"><input type="checkbox" data-task="'+id+'" '+(on?'checked':'')+'><span><b>'+esc(title)+'</b><small>'+esc(help)+'</small></span><em>'+(k==='weekly'?'本周':'今日')+'</em></label>';
    }).join('') || '<p class="tw-empty">可在管理待办中选回要跟踪的项目。</p>';
    $('score').textContent=done+' / '+rows.length+(done===rows.length&&done?' · 已完成':'');
    $('done').style.transform='scaleX('+(rows.length?done/rows.length:0)+')';
    $('reset').textContent='距每日刷新 '+eta((day()+1)*DAY+RESET-ZONE-now());
  }
  function star(e) {
    const saved=state.kept.includes(e.id);
    return '<button type="button" class="tw-star" data-star="'+e.id+'" aria-label="'+(saved?'取消收藏':'收藏')+esc(e.title)+'" aria-pressed="'+saved+'"><svg viewBox="0 0 24 24" fill="'+(saved?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.82 5.85 6.43.94-4.7 4.57 1.14 6.46L12 17.77l-5.69 3.05 1.14-6.46-4.7-4.57 6.43-.94z"/></svg></button>';
  }
  function pictures(e,complete=false) {
    return e.chars.map((c,i)=>'<button class="tw-char tw-'+c.tone+'" type="button" data-detail="'+e.id+'" data-index="'+i+'" aria-label="查看'+esc(c.name)+'与'+esc(c.weapon)+'">'+
      '<span class="tw-picture"><span class="tw-missing">图片未加载</span><img alt="'+esc(c.name)+'" referrerpolicy="no-referrer" loading="lazy" decoding="async" src="'+esc(c.thumb)+'" '+(c.art===c.thumb?'class="tw-poster"':'data-fallback="'+esc(c.art)+'"')+'></span>'+
      '<b>'+esc(c.name)+'</b>'+(complete?'<span class="tw-weapon">武器 · '+esc(c.weapon)+'</span><em>'+esc(c.tag)+'</em>':'')+'</button>').join('');
  }
  function highlights() {
    const live=pools.find(e=>status(e)==='live') || pools.find(e=>status(e)==='next') || pools.at(-1);
    if(!live)return;
    $('phase').textContent=status(live)==='past' ? '本期唤取已结束 · 查看版本档案' :
      live.phase+'唤取 · '+countdown(live);
    $('feature-name').textContent=live.phase+'唤取';
    if ($('preview').dataset.id!==live.id) {
      $('preview').innerHTML=pictures(live);$('preview').dataset.id=live.id;
    }
    $('feature-meta').innerHTML='<span>'+until(live)+'</span><button type="button" data-detail="'+live.id+'">查看详情 ›</button>';
  }
  function showPools() {
    $('pools').innerHTML=pools.map(e=>'<section class="tw-panel tw-pool"><div class="tw-summary">'+
      '<div class="tw-line"><span class="tw-tag" data-state="'+status(e)+'">'+phase(e)+'</span>'+star(e)+'</div>'+
      '<h3>'+esc(e.title)+'</h3><p>'+start(e)+'<br>'+until(e)+'</p>'+
      '<b class="tw-clock" data-clock="'+e.id+'">'+countdown(e)+'</b>'+
      '<button type="button" class="tw-link" data-detail="'+e.id+'">唤取详情 ›</button></div>'+
      '<div class="tw-portraits">'+pictures(e,true)+'</div></section>').join('');
  }
  const picked = e => state.kept.includes(e.id);
  const checked = e => state.done.includes(e.id);
  const deadline = e => e.end ?? Infinity;
  function agenda() {
    const urgent=events.filter(e=>status(e)==='live'&&!checked(e)&&e.end&&e.end-now()<DAY);
    $('urgent').textContent=urgent.length?urgent.length+' 项将在 24 小时内截止':'未来 24 小时没有待办活动截止';
    const rows=events.filter(e=>filter==='keep'?picked(e):status(e)===filter).sort((a,b)=>
      (filter==='keep' ? (status(a)==='past')-(status(b)==='past') : 0) ||
      checked(a)-checked(b) || picked(b)-picked(a) ||
      (filter==='next'?a.start-b.start:filter==='past'?b.end-a.end:deadline(a)-deadline(b)));
    root.querySelectorAll('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===filter)));
    $('list').innerHTML=rows.map(e=>'<article class="tw-row" data-kind="'+e.kind+'" data-done="'+checked(e)+'">'+
      '<button class="tw-open" type="button" data-detail="'+e.id+'"><span class="tw-kind">'+(checked(e)?'已完成':labels[e.kind])+'</span>'+
      '<strong>'+esc(e.title)+'</strong><small>'+esc(e.subtitle)+'</small>'+
      '<span class="tw-time '+(urgent.includes(e)?'tw-soon':'')+'">'+(status(e)==='next'?at(e.start)+' 开启':status(e)==='past'?'已结束 · '+md(e.end):until(e))+'</span></button>'+
      star(e)+'</article>').join('') || '<p class="tw-empty">'+(filter==='keep'?'点击活动或卡池旁的星标，收藏后会出现在这里。':'暂无符合条件的活动。')+'</p>';
  }
  function modal(markup,mode) {
    dialog.dataset.mode=mode;
    $('detail').innerHTML=markup;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function openDetail(id,index=0) {
    const e=byId(id);if(!e)return;
    detailId=id;
    const c=e.chars?.[index];
    charIndex=c?index:0;
    const right='<div class="tw-details"><div class="tw-line"><span class="tw-tag" data-state="'+status(e)+'">'+labels[e.kind]+' · '+phase(e)+'</span>'+star(e)+'</div>'+
      '<h2 id="tw-d-title">'+esc(c?c.name:e.title)+'</h2>'+
      (c?'<p class="tw-sub">'+esc(c.type)+' · '+esc(c.tag)+'</p><div class="tw-switch">'+e.chars.map((x,i)=>
        '<button type="button" data-detail="'+id+'" data-index="'+i+'" aria-pressed="'+(index===i)+'">'+esc(x.name)+'</button>').join('')+'</div>'+
        '<dl><div><dt>角色唤取</dt><dd>'+esc(c.pool)+'</dd></div><div><dt>同期武器</dt><dd>'+esc(c.weapon)+'</dd></div></dl>'
        :'<p class="tw-sub">'+esc(e.subtitle)+'</p>')+
      '<div class="tw-period"><strong class="tw-clock" data-clock="'+id+'">'+countdown(e)+'</strong><p>'+range(e)+' · 国服</p></div>'+
      '<p class="tw-description">'+esc(e.info)+'</p>'+
      (e.code?'<div class="tw-code"><code>'+esc(e.code)+'</code><button type="button" data-copy="'+e.code+'">复制兑换码</button></div>':'')+
      '<div class="tw-actions">'+
      (c&&e.phase!=='联动'&&status(e)!=='past'?'<button type="button" class="tw-cta" data-target="'+id+'" data-index="'+index+'">规划抽取</button>':'')+
      (!c&&['live','always'].includes(status(e))?'<button type="button" class="tw-cta" data-finish="'+id+'">'+(checked(e)?'撤销完成':'标记完成')+'</button>':'')+
      (e.end?'<a class="tw-light" href="/wuwa/calendar.ics?event='+id+'">导出日历</a>':'')+
      '</div><p class="tw-sources">'+external(c?.name==='丽贝卡'?data.sources.rebecca:e.source,'官方公告')+
      (e.url?external(e.url,'参与活动'):'')+(c?external(c.credit,'图片来源'):'')+'</p></div>';
    modal((c?'<a class="tw-art tw-'+c.tone+'" href="'+esc(c.art)+'" target="_blank" rel="noopener noreferrer" aria-label="打开'+esc(c.name)+'原图"><span class="tw-placeholder">打开原图 ↗</span><img src="'+esc(c.art)+'" alt="'+esc(c.name)+'角色图" referrerpolicy="no-referrer" '+(c.thumb!==c.art?'data-fallback="'+esc(c.thumb)+'"':'')+'></a>':'')+right,c?'character':'event');
  }
  function manage() {
    detailId='';
    modal('<div class="tw-details"><h2 id="tw-d-title">管理待办</h2><p class="tw-description">勾选要显示的事项。每日 04:00 和每周一 04:00 按国服时间刷新，签到进度只记录你勾选过的日期。</p>'+
      tasks().map(([id,k,title])=>'<label class="tw-task"><input type="checkbox" data-show="'+id+'" '+(state.hidden.includes(id)?'':'checked')+'><b>'+esc(title)+'</b></label>').join('')+
      '<div class="tw-actions"><button type="button" data-close class="tw-cta">完成</button></div></div>','manage');
  }
  function exportsDialog() {
    detailId='';
    const all=events.filter(e=>e.end), fav=all.filter(picked);
    modal('<div class="tw-details"><h2 id="tw-d-title">导出日历</h2><p class="tw-description">下载 .ics 文件，可导入系统日历。导出国服时间明确的日程，不添加自动提醒。</p>'+
      '<p class="tw-description">只标明更新后开启或仅有日期的活动，会在截止前 15 分钟标记。常驻和截止时间待定的项目不导出。</p>'+
      '<div class="tw-actions"><a class="tw-cta" href="/wuwa/calendar.ics">全部 '+all.length+' 项</a>'+
      (fav.length?'<a class="tw-light" href="/wuwa/calendar.ics?event='+fav.map(e=>e.id).join(',')+'">收藏 '+fav.length+' 项</a>':'')+
      '</div></div>','export');
  }
  function cover(scene=false) {
    detailId='';
    const title=scene?'版本场景':data.version+' · '+data.name;
    const src=scene?data.landscape:data.cover;
    const big=scene?data.landscape:data.alternate;
    modal('<h2 class="tw-sr" id="tw-d-title">'+esc(title)+'</h2><a class="tw-large" href="'+esc(big)+'" target="_blank" rel="noopener noreferrer"><span class="tw-placeholder">查看原图 ↗</span><img alt="'+esc(title)+'" src="'+esc(src)+'" '+(scene?'':'data-fallback="'+esc(data.alternate)+'"')+' referrerpolicy="no-referrer"></a>'+
      '<div class="tw-gallery"><div class="tw-switch"><button type="button" data-pic="cover" aria-pressed="'+!scene+'">版本海报</button>'+
      '<button type="button" data-pic="scene" aria-pressed="'+scene+'">版本场景</button></div>'+external(scene?data.sources.official:data.sources.art,'官方来源')+'</div>','cover');
  }
  function switchView(view,jump=false) {
    if(!['today','banners','calendar','plan','archive'].includes(view))view='today';
    current=view;
    root.querySelectorAll('.tide-view').forEach(b=>b.hidden=b.id!=='tide-'+current);
    root.querySelectorAll('[data-tab]').forEach(b=>{
      if(b.dataset.tab===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    });
    if(view==='banners'&&!$('pools').children.length)showPools();
    if(view==='today'){checks();highlights();agenda()}
    window.dispatchEvent(new CustomEvent('tide:view',{detail:{view}}));
    if (jump) {
      const dock=root.querySelector('.tw-dock');
      const top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top'))||64;
      const hero=root.querySelector('.tw-hero');
      const y=hero.getBoundingClientRect().bottom+parseFloat(getComputedStyle(dock).marginTop);
      window.scrollBy({top:y-top-(matchMedia('(max-width:760px)').matches?5:8),behavior:'instant'});
    }
  }
  function go(view) {
    if(location.hash!=='#'+view)history.pushState(null,'','#'+view);
    switchView(view,true);
  }
  function focusOn(q) {root.querySelector(q)?.focus({preventScroll:true})}
  function photoError(img) {
    if(!(img instanceof HTMLImageElement))return;
    if(img.dataset.fallback) {
      const url=img.dataset.fallback;
      delete img.dataset.fallback;
      img.src=url;
    } else {img.hidden=true;img.parentElement?.classList.add('tw-failed')}
  }
  root.addEventListener('error',e=>photoError(e.target),true);
  root.querySelectorAll('img').forEach(img=>{if(img.complete&&!img.naturalWidth)photoError(img)});
  root.addEventListener('click',async ev=>{
    const b=ev.target.closest('button,a');
    if(!b||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
    const d=b.dataset;
    if(b.matches('a[href^="#"]')){ev.preventDefault();go(b.hash.slice(1));return}
    if(d.export!==undefined){ev.preventDefault();exportsDialog()}
    if(d.cover!==undefined){ev.preventDefault();cover()}
    if(d.pic){cover(d.pic==='scene');focusOn('#tw-dialog [data-pic="'+d.pic+'"]')}
    if(d.close!==undefined)dialog.close();
    if(d.manage!==undefined)manage();
    if(d.group){filter=d.group;agenda()}
    if(d.detail){
      const inside=dialog.open;
      openDetail(d.detail,+d.index||0);
      if(inside)focusOn('#tw-dialog .tw-switch [aria-pressed="true"]');
    }
    if(d.star){
      toggle('kept',d.star);
      const section=b.closest('section.tide-view')?.id;
      root.querySelectorAll('[data-star="'+d.star+'"]').forEach(el=>el.outerHTML=star(byId(d.star)));
      agenda();
      if(dialog.open)focusOn('#tw-dialog .tw-star');
      else if(section)focusOn('#'+section+' [data-star="'+d.star+'"]');
    }
    if(d.finish){
      toggle('done',d.finish);dialog.close();agenda();
      focusOn('#tw-list [data-detail="'+d.finish+'"]');
    }
    if(d.target){
      const e=byId(d.target);
      dialog.close();
      go('plan');
      window.dispatchEvent(new CustomEvent('tide:target',{detail:{name:e.chars[+d.index].name,end:e.end}}));
    }
    if(d.copy){
      try {await navigator.clipboard.writeText(d.copy);b.textContent='已复制'}
      catch {const range=document.createRange();range.selectNodeContents(b.previousElementSibling);
        const sel=getSelection();sel.removeAllRanges();sel.addRange(range);b.textContent='请手动复制'}
    }
  });
  root.addEventListener('change',ev=>{
    const d=ev.target.dataset;
    if(d.task){
      const task=tasks().find(x=>x[0]===d.task);
      if(!task)return;
      const k=task[1];toggle(k,k==='login'?day():d.task);checks();
      focusOn('[data-task="'+d.task+'"]');
    }
    if(d.show){toggle('hidden',d.show);checks()}
  });
  $('search').addEventListener('input',ev=>{
    let matches=0;
    const normalize=s=>s.toLowerCase().replace(/[\s・·。]/g,'');
    const term=normalize(ev.target.value);
    root.querySelectorAll('.tw-history a').forEach(row=>{
      row.hidden=!normalize(row.textContent).includes(term);if(!row.hidden)matches++;
    });
    $('none').hidden=!!matches;
  });
  dialog.addEventListener('click',e=>{if(e.target===dialog&&dialog.open)dialog.close()});
  dialog.addEventListener('close',()=>{if(!dialog.open){detailId='';$('detail').replaceChildren()}});
  function refresh() {
    const d=new Date(now()+ZONE);
    $('date').textContent=(d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日 · 周'+'日一二三四五六'[d.getUTCDay()];
    const sig=events.map(status).join('|')+'/'+day()+'/'+events.filter(e=>e.end&&e.end-now()<DAY).length;
    if(sig!==snapshot){
      if(state.day!==day()||state.week!==monday()) {
        state.day=day();state.daily=[];
        if(state.week!==monday()){state.week=monday();state.weekly=[]}
      }
      if(snapshot) {
        checks();agenda();
        if($('pools').children.length)showPools();
        if(dialog.open && detailId)openDetail(detailId,charIndex);
      }
      snapshot=sig;
    }
    highlights();
    $('reset').textContent='距每日刷新 '+eta((day()+1)*DAY+RESET-ZONE-now());
    root.querySelectorAll('[data-clock]').forEach(n=>n.textContent=countdown(byId(n.dataset.clock)));
  }
  let timer=0;
  function tick(){
    clearTimeout(timer);
    if(!document.hidden){refresh();timer=setTimeout(tick,60010-now()%60000)}
  }
  window.Tide={events,now,open:openDetail};
  window.addEventListener('storage',event=>{
    if(event.key===key||event.key===null){loadState();checks();agenda();if($('pools').children.length)showPools()}
  });
  window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();switchView(location.hash.slice(1),true)});
  document.addEventListener('visibilitychange',tick);
  window.addEventListener('pageshow',tick);
  loadState();
  switchView(location.hash.slice(1),!!location.hash);
  tick();
  root.classList.add('tw-ready');
})();
