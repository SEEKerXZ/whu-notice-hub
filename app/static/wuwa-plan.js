(() => {
  'use strict';
  const root=document.getElementById('tide-plan'),tide=window.Tide,M=window.TideMath;
  if(!root||!tide||!M)return;
  const get=id=>document.getElementById('tp-'+id);
  const put=(id,value)=>{if(get(id).textContent!==value)get(id).textContent=value};
  const fmt=n=>n.toLocaleString('zh-CN');
  const pool=get('pool'),custom=get('name'),save=get('save');
  const storage='wave:wuwa:plan:1',keys=['s','f','p','e','w','q'];
  const choices=new Map();
  for(const e of tide.events.filter(e=>e.chars&&e.phase!=='联动')){
    e.chars.forEach((c,i)=>choices.set(e.id+':'+i,{...c,id:e.id,start:e.start,end:e.end}));
  }
  const cn=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const fallback=()=>[...choices].find(([,c])=>c.end>=Date.now())?.[0]||'';
  const modes=['hero','weapon','both'];
  let mode='hero',expiry=0;
  function choose(which){
    mode=modes.includes(which)?which:'hero';
    for(const b of root.querySelectorAll('[data-budget]'))b.setAttribute('aria-pressed',String(b.dataset.budget===mode));
    for(const label of root.querySelectorAll('[data-scope]')){
      label.hidden=mode!=='both'&&label.dataset.scope!==mode;
      label.querySelector('input').disabled=label.hidden;
    }
  }
  function forget(){
    try{localStorage.removeItem(storage)}
    catch{put('msg','无法访问本机存储，请检查浏览器设置。')}
  }
  function remember(){
    if(!save.checked||keys.some(k=>!get(k).validity.valid))return;
    const record={pool:pool.value,mode,name:custom.value,values:keys.map(k=>Number(get(k).value)),
      g:get('g').checked,daily:get('daily').checked,login:get('login').checked};
    try{localStorage.setItem(storage,JSON.stringify(record))}
    catch{save.checked=false;put('msg','本机存储不可用，本次计算仍可正常使用。')}
  }
  function restore(){
    pool.value=fallback();
    try{
      const s=JSON.parse(localStorage.getItem(storage));
      if(!s||!Array.isArray(s.values)||![4,6].includes(s.values.length)||
        !s.values.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=Number(get(keys[i]).max)))return;
      const old=[...choices].find(([,c])=>c.name===s.name&&c.end===s.end);
      pool.value=choices.has(s.pool)?s.pool:old?old[0]:'';
      custom.value=typeof s.name==='string'?s.name.slice(0,24):'';
      s.values.forEach((n,i)=>{get(keys[i]).value=n});
      for(const k of ['g','daily','login'])get(k).checked=s[k]===true;
      save.checked=true;choose(s.mode);
    }catch{ /* All calculations work without local storage. */ }
  }
  function line(info,need){
    return Math.min(need,info.pulls)+' 抽 · '+(info.deficit?'还差 '+fmt(info.deficit)+' 星声':'已覆盖保底');
  }
  function draw(){
    clearTimeout(expiry);
    const c=choices.get(pool.value),t=Date.now(),end=c?.end,closed=!!c&&end<t;
    const titled=mode==='hero'?'限定角色':mode==='weapon'?'限定专武':'角色与专武';
    custom.closest('label').hidden=!!c;
    put('for',c?(mode==='hero'?c.name:mode==='weapon'?c.weapon:c.name+' ＋ '+c.weapon):custom.value.trim()||titled);
    put('until',c?cn.format(end)+(closed?' 已结束 · 仅供回顾':' 截止 · 北京时间'):'按保底上限计算');
    const {signs,claimed}=tide.progress();
    const days=c?M.periods(t,end,claimed):0;
    const gifts=c?M.attendance(tide.events,signs,t,end):{stars:0,tickets:0};
    get('income').hidden=!c||closed;
    get('today').checked=claimed;
    get('today-wrap').hidden=!get('daily').checked;
    put('daily-text','还可领 '+days+' 次 · 共 '+fmt(60*days)+' 星声');
    put('login-text',fmt(gifts.stars)+' 星声'+(mode==='weapon'?' · 浮金波纹不抵专武':' ＋ '+gifts.tickets+' 浮金波纹'));
    if(c&&!closed&&!document.hidden)expiry=setTimeout(draw,Math.max(1,Math.min(end+1,M.reset(M.day(t)+1))-t+40));
    const invalid=keys.find(k=>!get(k).disabled&&!get(k).validity.valid);
    put('msg','');
    get('when').hidden=true;
    if(invalid){
      put('msg',['p','q'].includes(invalid)?'已垫抽数应为 0 至 79 的整数。':'请输入 0 至 '+fmt(Number(get(invalid).max))+' 的整数。');
      for(const k of ['have','of','caps','left','future','breakdown'])put(k,'—');
      get('now').style.strokeDashoffset=get('soon').style.strokeDashoffset='100';
      return;
    }
    const [stars,flame,heroPity,other,forge,weaponPity]=keys.map(k=>Number(get(k).value));
    const daily=get('daily').checked?60*days:0;
    const sign=get('login').checked?gifts.stars:0;
    const bonus=get('login').checked&&mode!=='weapon'?gifts.tickets:0;
    const extra=closed?0:other+daily+sign;
    const target={mode,stars,flame,heroPity,forge,weaponPity,guarantee:get('g').checked};
    const result=M.budget({...target,extra,bonus});
    const {hero,weapon,need,now,future}=result;
    put('have',String(Math.min(need,now.pulls)));
    put('of','保底预算 '+need+' 抽');
    const pieces=[];
    if(hero)pieces.push('角色至多 '+hero+' 抽');
    if(weapon)pieces.push('专武至多 '+weapon+' 抽');
    put('caps',pieces.join(' · '));
    put('left',line(now,need));
    put('future',closed?'本期已结束':line(future,need));
    if(c&&!closed&&now.deficit&&(get('daily').checked||get('login').checked)){
      const ready=M.readyDay(target,tide.events,signs,t,end,{daily:get('daily').checked,claimed,login:get('login').checked});
      const remaining=M.periods(t,end);
      let note='';
      if(ready!==null){
        const d=new Date(ready*M.DAY);
        const date=ready===M.day(t)?'本游戏日':(d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日';
        note='预计'+(ready===M.day(t)?'':' ')+date+'可攒够'+(other?'（不含另计星声）':'');
      }else if(!future.deficit)note='计入另计星声后可攒够，到账日期待定';
      else if(remaining>1)note='余下 '+remaining+' 个游戏日，平均每天还需额外 '+fmt(Math.ceil(future.deficit/remaining))+' 星声';
      put('when',note);
      get('when').hidden=!note;
      get('when').toggleAttribute('data-gap',ready===null);
    }
    put('breakdown',closed?'卡池结束后不再计入预计收入。':
      '当前抵扣 '+fmt(now.used)+' 张对应票券。预计新增 '+fmt(extra)+' 星声'+(bonus?' 和 '+bonus+' 枚浮金波纹':'')+'。');
    for(const [id,p] of [['now',now],['soon',future]])get(id).style.strokeDashoffset=String(Math.max(0,100-100*p.pulls/need));
  }
  root.addEventListener('input',e=>{
    if(e.target===get('today'))tide.claim(e.target.checked);
    draw();if(e.target===save&&!save.checked)forget();else remember();
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-budget]');
    if(!b)return;
    choose(b.dataset.budget);draw();remember();
  });
  get('clear').addEventListener('click',()=>{
    pool.value=fallback();custom.value='';choose('hero');
    keys.forEach(k=>{get(k).value=''});
    for(const k of ['save','g','daily','login'])get(k).checked=false;
    draw();forget();
  });
  window.addEventListener('tide:target',ev=>{
    const e=ev.detail;
    const entry=[...choices].find(([,c])=>c.id===e?.id&&c.name===e.name&&c.end===e.end);
    if(!entry)return;
    pool.value=entry[0];choose('hero');draw();remember();
  });
  window.addEventListener('tide:view',e=>{if(e.detail.view==='plan')draw()});
  window.addEventListener('tide:state',draw);
  window.addEventListener('pageshow',draw);
  document.addEventListener('visibilitychange',draw);
  choose('hero');restore();draw();
})();
