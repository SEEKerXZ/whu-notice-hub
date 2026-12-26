(function studio(){
'use strict';
function art(key,tier=1,accent) {
  const tint=accent||['#a9bccf','#54e1eb','#5eaaff','#bd93ff'][tier],ink=tier?'#162943':'#57728b',body=tier?'#324e6e':'#8199ae';
  const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const fan=(x,y,r)=>`<g transform="translate(${x},${y}) scale(${r/16})"><circle r="16" fill="#091e35" stroke="${tint}" stroke-width="2"/>${series(9,i=>`<path transform="rotate(${i*40})" d="M0 0Q-1-10 7-12L1-14Q-7-8 0 0" fill="#8ba6c2"/>`)}<circle r="4.2" fill="${tint}"/></g>`;
  const plate=`<path d="m4 31 24-15 47 16-25 17Z" fill="${body}"/>`;
  const chip=`<path d="m9 26 29-17 32 13v6L41 49 9 34Z" fill="${ink}"/><path d="m9 26 29-17 32 13-29 20Z" fill="${tint}"/><path d="m15 25 23-13 26 11v4L41 42 15 30Z" fill="#7294b0"/><path d="m15 25 23-13 26 11-23 15Z" fill="#e4f1fb"/><path d="m22 25 16-10 18 8-15 11Z" fill="#b3cde3"/><path d="m16 32 23 11m4 0 22-14" stroke="#efc85b" stroke-width="2" stroke-dasharray="1 2"/><path d="m34 24 2 4 5-4 2 4 3-5" stroke="#2c5e95" stroke-width="1.8" fill="none"/>`;
  const bodyArt={
    board:plate+'<path d="M6 27L32 11L73 23L47 40Z" fill="#243857" stroke="'+tint+'"/><path d="M22 25L35 17L47 21L34 29Z" fill="#d1e6fa"/><path d="M50 22L65 26M46 25L61 29M23 30L37 34" stroke="'+tint+'" stroke-width="3"/>',
    cpu:chip,
    ram:series(2,i=>`<g transform="translate(${1+7*i} ${6+13*i}) skewY(12)"><path d="M5 0h56v19H5z" fill="${ink}"/><path d="M5 0h56v3H5z" fill="${tint}"/>${series(7,j=>`<rect x="${7+7.6*j}" y="5" width="6" height="10" fill="${body}"/>`)}<path d="M7 19h50" stroke="#f4c166" stroke-dasharray="1.5 1" stroke-width="3"/></g>`),
    ssd:`<g transform="translate(5 28) rotate(-19)"><rect width="68" height="22" rx="3" fill="#16505d"/><path d="M1 2v18" stroke="#ffc861" stroke-width="6" stroke-dasharray="1.5 .7"/>${series(3,i=>`<rect x="${8+i*17}" y="3" width="15" height="16" fill="${ink}"/>`)}<circle cx="64" cy="11" r="2" fill="white"/><path d="M27 9h27m-27 4h18" stroke="${tint}" stroke-width="2"/></g>`,
    gpu:`<g transform="translate(3 3) skewY(9)"><path d="M3 10 11 1H73v31l-8 7H3Z" fill="${body}"/><path d="M5 6h60v33H5Z" fill="${ink}"/><path d="M6 3h60" stroke="${tint}" stroke-width="3"/><path d="M3 4v40" stroke="#aab9c6" stroke-width="5"/><path d="M16 40h37" stroke="#e2b454" stroke-width="3"/>${fan(20,22,13)}${fan(50,22,13)}</g>`,
    cooler:`<path d="M14 14 31 3l32 7v32L48 54l-34-7Z" fill="${body}"/><path d="m14 14 34 7 15-11-32-7Z" fill="#b4cbda"/>${series(9,i=>`<path d="m48 ${22+i*3.5} 15-11" stroke="#a9c2d9" stroke-width="1.3"/>`)}<g transform="translate(31 33) skewY(10)">${fan(0,0,16)}</g>`,
    psu:`<path d="M8 20 36 4 69 15v24L43 55 8 42Z" fill="${ink}"/><path d="m8 20 35 12 26-17-33-11Z" fill="${body}"/><path d="m43 32 26-17v24L43 55Z" fill="#0c1b31"/><g transform="translate(38 18) scale(1 .54)">${fan(0,0,16)}</g><path d="m14 28 23 8v5l-23-8Z" fill="${tint}"/>${series(6,i=>`<path d="m47 ${33+i*2.7} 18-11" stroke="#58728d" stroke-width="1"/>`)}`
  };
  return `<svg class="pc-art" viewBox="0 0 78 58" aria-hidden="true" stroke-linejoin="round">${bodyArt[key]||plate}</svg>`;
}
const root=document.getElementById('buildLab');
const $=selector=>root.querySelector(selector);
const act=name=>$(`[data-act="${name}"]`);
const E=window.WaveEngine;
const {slots,labels,parts,presets,challenges,inspect,bench}=E;
const cost=n=>'¥'+n.toLocaleString('zh-CN');
const dlg=$('#pcDialog'), content=$('#pcContent'), stage=$('.pc-stage');
const records=[], passed=new Set(), undo=[];
const slotNames={cpu:'处理器',ram:'内存',ssd:'固态盘',gpu:'显卡',cooler:'散热器',psu:'电源'};
let build={board:E.board},key='cpu',picked=parts.cpu[0],goal=null,cleanup,notice,touch=null,skipClick=false;
const scene=window.WaveScene($('#pcCanvas'),slot=>{
  if(slot===key&&picked!==build[key])install();
  else selectSlot(slot);
});

const lookup=new Map(E.all.map(p=>[p.id,p]));
$('#libCount').textContent='配件库  '+E.all.length+' 款 · '+new Set(E.all.map(p=>p.brand)).size+' 品牌  ›';
$('#pcSlots').innerHTML=slots.map(k=>`<button data-slot="${k}"></button>`).join('');
function say(line){
  clearTimeout(notice);
  $('#pcMessage').textContent=line;
  notice=setTimeout(()=>{$('#pcMessage').textContent=''},2100);
}
function moveTo(el){
  const box=el.getBoundingClientRect();
  if(box.top<52||box.bottom>innerHeight)el.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function plan(k){
  const group=parts[k].filter(p=>E.fits(p,build));
  if(k==='cooler'&&build.cpu?.power>=125)return group.find(p=>p.radiator===360)||group[0];
  return group[0]||parts[k][0];
}
function selectSlot(k,fix=false){
  key=k;
  picked=(!fix&&build[k])||plan(k);
  render();
}
function project(){
  const mounted=build[key]===picked,swapBoard=key==='board';
  scene.update(swapBoard?{...build,board:picked}:build,key,mounted||swapBoard?null:picked,false);
  const hint=$('#pcTip'),ok=E.fits(picked,build);
  const slow=key==='ssd'&&picked.gen>build.board.gen;
  hint.classList.toggle('warn',!ok||slow);
  hint.textContent=(key==='gpu'?picked.device:picked.full)+' · '+(!ok?mismatch(picked):slow?'此主板将按 PCIe '+build.board.gen+'.0 运行':picked.tip);
  const confirm=act('install');
  confirm.disabled=mounted;
  confirm.textContent=mounted?'✓ 已装入 · 可选择其他型号':(build[key]?'换成 ':'装入 ')+picked.short+'  ↓';
  $('#pcMotion').textContent=swapBoard?'正在预览主板 · 拖动旋转':mounted?'拖动旋转 · 点击零件查看':(matchMedia('(pointer:fine) and (min-width:801px)').matches?'拖动旋转 · 可将配件拖到高亮处':'拖动旋转 · 点高亮位置装入');
  root.querySelectorAll('[data-id]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===picked.id)));
}
let order=[],offset=0;
function mixBrands(list){
  const groups=new Map();
  for(const p of list){
    if(!groups.has(p.brand))groups.set(p.brand,[]);
    groups.get(p.brand).push(p);
  }
  const result=[];
  while(result.length<list.length)for(const queue of groups.values())if(queue.length)result.push(queue.shift());
  return result;
}
function arrange(){
  const options=parts[key].filter(p=>p!==picked);
  const fit=mixBrands(options.filter(p=>E.fits(p,build)));
  const other=mixBrands(options.filter(p=>!E.fits(p,build)));
  // Start with the preview, then highlight other manufacturers on the same platform.
  const first=[picked];
  for(const p of fit)if(first.length<3&&!first.some(q=>q.brand===p.brand))first.push(p);
  if(key==='cpu'&&!build.cpu&&E.fits(picked,build)&&other.length)first.push(fit[0],other.shift());
  return [...new Set([...first,...fit,...other])];
}
function nextBatch(){
  offset=offset+3>=order.length?0:offset+3;
  picked=order[offset];
  render(true);
  const count=Math.ceil(order.length/3);
  act('cycle').title=`第 ${1+offset/3} 组，共 ${count} 组，点击预览下一组`;
}
function render(keepBatch=false){
  const current=inspect(build);
  const {missing,price,required,issues,ready}=current;
  const count=slots.length-missing.length;
  $('.pc-progress').classList.toggle('is-ready',ready);
  $('#pcCount').textContent=ready?'装配完成  6 / 6':'已装 '+count+' / 6';
  $('#pcTitle').textContent=labels[key];
  act('remove').hidden=key==='board'||!build[key];
  $('#pcInfo span').textContent='全部 '+parts[key].length+' 款 ›';
  $('#pcBoardTitle').textContent=build.board.full+' · '+build.board.socket;
  $('#pcBoard').setAttribute('aria-pressed',String(key==='board'));
  $('#pcBase').textContent=cost(build.board.price);
  for(const b of root.querySelectorAll('#pcSlots [data-slot]')){
    const k=b.dataset.slot;
    const icon=String(build[k]?.id||'empty');
    if(b.dataset.icon!==icon){
      b.innerHTML=art(k,build[k]?.tier||0,build[k]?.tint)+slotNames[k];
      b.dataset.icon=icon;
    }
    b.dataset.filled=String(!!build[k]);
    b.setAttribute('aria-pressed',String(k===key));
    b.setAttribute('aria-label',labels[k]+'，'+(build[k]?.short||'待装'));
    b.title=labels[k]+' · '+(build[k]?.short||'待装');
    b.classList.toggle('fault',issues.some(v=>v.key===k));
  }
  if(!keepBatch){order=arrange();offset=0;act('cycle').title='预览下一批配件'}
  const featured=[0,1,2].map(i=>order[(offset+i)%order.length]);
  $('#pcChoices').innerHTML=featured.map(p=>`<button class="pc-item" data-id="${p.id}" aria-label="${p.full}，${p.spec}，${cost(p.price)}" title="${p.key==='gpu'?p.device:p.full} · ${p.tip}">${art(key,p.tier,p.tint)}<span><b>${p.brand} ${p.name}</b><small>${p.spec}</small></span><strong>${cost(p.price)}</strong>${build[key]===p?'<span class="pc-mark">已装</span>':!E.fits(p,build)?`<span class="pc-mark swap">${{cpu:"需换主板",board:"需换处理器",gpu:"需换电源",psu:"功率不足"}[key]}</span>`:''}</button>`).join('');
  $('#pcCost').textContent=cost(price);
  $('#pcPower').textContent=required?required+' W':'待选显卡';
  $('#pcMode').textContent=goal?.title||'自由装机';
  $('#pcGoal').hidden=!goal;
  if(goal){
    const remaining=goal.budget-price;
    $('#pcGoal').innerHTML=`<b>${passed.has(goal)?'已通关 · ':''}预算 ${cost(goal.budget)} · ${goal.desc}</b><em class="${remaining<0?'over':''}">${remaining<0?'超出':'剩余'} ${cost(Math.abs(remaining))}</em>`;
  }
  act('undo').disabled=!undo.length;
  act('clear').disabled=!count&&build.board===E.board;
  act('run').classList.toggle('armed',ready);
  const warnings=$('#pcWarning');
  warnings.hidden=!issues.length;
  const fixes=issues.map(issue=>issue.key==='board'&&key==='cpu'?{key:'cpu',message:build.board.short+' 使用 '+build.board.socket+' 插槽，点击选择匹配的处理器。'}:issue);
  warnings.innerHTML=fixes.map(issue=>`<button data-fix="${issue.key}">${issue.message}</button>`).join('');
  project();
}
function save(next){
  undo.push({build,key});
  if(undo.length>30)undo.shift();
  build={...next};
}
function install(){
  if(picked===build[key])return;
  const name=picked.short;
  const swap=!!build[key];
  save({...build,[key]:picked});
  const current=inspect(build);
  const next=current.missing[0];
  let correction=current.issues[0]?.key;
  if(correction==='board'&&key==='board')correction='cpu';
  selectSlot(correction||next||key,!!correction);
  if(current.ready){
    say('装配完成，可以查看跑分了');
    moveTo($('.pc-bottom'));
  }else if(current.issues.length){
    say('已预选匹配的'+labels[correction]+'，点下方按钮确认换装');
    moveTo($('#pcWarning'));
  }else if(swap)say('已换装 '+name);
}
function hide(){
  if(cleanup)cleanup();
  dlg.classList.remove('pc-boot','pc-wide');
  stage.classList.remove('pc-lit');
  cleanup=null;
  if(dlg.open)dlg.close();
  content.replaceChildren();
  project();
}
function open(title,body){
  content.className='pc-modal';
  content.innerHTML=`<h2>${title}</h2>`+body;
  dlg.setAttribute('aria-label',title);
  dlg.showModal();
  dlg.scrollTop=0;
}
function kitLine(b){return ['board',...slots].map(k=>b[k].short).join(' · ')}
function mismatch(p){
  return {cpu:'需换 '+p.socket+' 主板',board:'需换 '+p.socket+' 处理器',psu:'显卡建议 '+build.gpu?.required+' W 以上',gpu:'需换 '+p.required+' W 或更高功率电源'}[p.key];
}
function library(initial){
  let category=initial;
  dlg.classList.add('pc-wide');
  open('配件库',`<div class="pc-searchbar">
    <input id="pcSearch" type="search" placeholder="搜索型号、品牌或规格" autocomplete="off" aria-label="搜索配件">
    <select id="pcBrand" aria-label="筛选品牌"></select>
    <select id="pcSort" aria-label="排序"><option value="pick">精选</option><option value="low">价格从低到高</option><option value="high">价格从高到低</option><option value="date">最近报价</option><option value="bench">渲染分数优先</option></select>
    </div><div id="pcCategories"></div>
    <div class="pc-filterline"><label><input type="checkbox" id="pcFit"> 只看匹配</label><span id="pcFound" role="status"></span></div>
    <div id="pcShelf"></div>`);
  const search=$('#pcSearch'),brand=$('#pcBrand'),sort=$('#pcSort'),fit=$('#pcFit'),shelf=$('#pcShelf');
  // Cards are valid for the lifetime of this dialog. Filtering moves
  // existing nodes and only parses markup for models not seen yet.
  const cards=new Map(), batch=document.createElement('template');
  let inputFrame=0;
  function refresh(){
    cancelAnimationFrame(inputFrame);
    inputFrame=0;
    if(!shelf.isConnected)return;
    const set=category?parts[category]:E.all;
    const words=search.value.toLowerCase().trim().split(/\s+/).map(s=>s.replace(/[-_]/g,''));
    const ps=set.filter(p=>(!brand.value||p.brand===brand.value)&&(!fit.checked||E.fits(p,build))&&words.every(word=>p.search.includes(word)));
    const sorter={low:(a,b)=>a.price-b.price,high:(a,b)=>b.price-a.price,date:(a,b)=>b.when.localeCompare(a.when),bench:(a,b)=>(b.median||0)-(a.median||0)}[sort.value];
    if(sorter)ps.sort(sorter);
    $('#pcFound').textContent=ps.length+' 款 · 人民币历史参考价';
    const fresh=ps.filter(p=>!cards.has(String(p.id)));
    if(fresh.length){
      batch.innerHTML=fresh.map(p=>`<button data-choose="${p.id}" aria-pressed="${picked===p}" class="pc-card">
      <span class="pc-brand"><i style="background:${p.tint}"></i>${p.brand} · ${labels[p.key]}${build[p.key]===p?' · 已装':''}</span><strong>${cost(p.price)}</strong>
      <b>${p.name}</b><small>${p.spec}</small>
      <small>${p.date}${p.median?' · Blender '+(p.fixed?'4.5.0':'跨版本')+' '+p.median+(p.n<10?'（样本少）':''):''}</small>
      ${!E.fits(p,build)?`<em>${mismatch(p)}</em>`:''}</button>`).join('');
      for(const el of batch.content.children)cards.set(el.dataset.choose,el);
    }
    if(ps.length)shelf.replaceChildren(...ps.map(p=>cards.get(String(p.id))));
    else shelf.innerHTML='<p>没有匹配的型号。试试切换到「全部」或减少筛选条件。</p>';
    shelf.scrollTop=0;
  }
  function filter(k){
    category=k;
    $('#pcCategories').innerHTML=['',...Object.keys(parts)].map(v=>`<button data-filter="${v}" aria-pressed="${v===k}">${labels[v]||'全部'} <small>${v?parts[v].length:E.all.length}</small></button>`).join('');
    const brands=[...new Set((k?parts[k]:E.all).map(p=>p.brand))];
    brand.innerHTML='<option value="">全部品牌</option>'+brands.map(b=>`<option>${b}</option>`).join('');
    sort.querySelector('[value="bench"]').disabled=!['cpu','gpu'].includes(k);
    if(sort.value==='bench'&&!['cpu','gpu'].includes(k))sort.value='pick';
    refresh();
  }
  $('#pcCategories').onclick=e=>{const b=e.target.closest('[data-filter]');if(b)filter(b.dataset.filter)};
  search.oninput=()=>{
    if(!inputFrame)inputFrame=requestAnimationFrame(refresh);
  };
  brand.onchange=sort.onchange=fit.onchange=refresh;
  filter(category);
  if(matchMedia('(pointer:fine)').matches)search.focus({preventScroll:true});
}
function sources(){
  const link=(href,text)=>`<a href="${href}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`;
  const list=[...new Set([picked,build.board,...slots.map(k=>build[k]).filter(Boolean)])];
  const row=p=>`<div class="pc-entry"><b>${p.full} · ${p===picked&&p!==build[p.key]?'预览':'已装'}</b><span>${p.spec} · ${cost(p.price)} · ${p.date}</span><div>${p.url!==p.offer?link(p.url,'规格')+'　':''}${link(p.offer,p.url===p.offer?'型号与价格':'价格')}${p.source?'　'+link(p.source,(p.fixed?'Blender 4.5.0':'Blender 跨版本')+' · '+p.n+' 次'+(p.n<10?'（样本少）':'')):''}</div></div>`;
  open('数据与来源',`<p>在配件库点选型号可预览，确认装入后生效。跑分后「方案」会保留最近六次记录，刷新即清空。</p>
   <h3>当前预览和已装配件</h3>${list.map(row).join('')}
   <h3>人民币参考价 · 2026 年 12 月核对</h3><p>各件按不同日期的历史价取整相加，含主板。美区建议价或缺货标价按${link('https://www.chinamoney.com.cn/chinese/ccprnoticecontent/index.html?searchDate=2026-12-25','2026-12-25 人民币汇率中间价')}折算，1 美元为 6.7004 元。合计仅作参考，未另计运税、机箱和系统。</p>
   <h3>渲染跑分</h3><p>展示 ${link('https://opendata.blender.org/about/','Blender Open Data')} 设备页跨版本中位数，部分 CPU 采用 ${link('https://lessworklab.com/cpu-ladder/','LessWork Lab 整理的 4.5.0 单版本数据')}。两项独立，数值越高渲染越快。版本和样本量会影响结果，挑战采用所列参考值，未在本机测试。</p>
   <h3>装配范围</h3><p>3D 模型演示通用 ATX 布局。检查 CPU 插槽与显卡参考电源功率。实机还需核对 BIOS、内存支持、散热扣具、空间、整机功耗和供电接口。</p>`);
}
function showKits(){
  const kits=presets.map(({title,build:b},i)=>`<button data-kit="${i}"><b>${title}　${cost(inspect(b).price)}</b><small>${kitLine(b)}</small></button>`).join('');
  const old=records.map(({report,build:b},i)=>`<button data-history="${i}"><b>CPU ${report.cpu} · GPU ${report.gpu}　${cost(report.price)}</b><small>${kitLine(b)}</small></button>`).join('');
  open('整机方案',`<p>选一套直接装好，再换件对比。可用「撤销」回到上一步。</p>${kits}${old?'<h3>本次跑分记录 · 点击恢复</h3>'+old:''}`);
}
function showGoals(){
  open('玩法选择',`<p>切换玩法保留当前配件。同时满足预算、两项渲染分数和容量目标即可通关。</p>
    <button data-level="-1" aria-pressed="${!goal}"><b>自由装机</b><small>不设预算，试试能拿多少分。</small></button>`+
    challenges.map((v,i)=>`<button data-level="${i}" aria-pressed="${goal===v}"><b>${passed.has(v)?'✓ ':''}${v.title}　${cost(v.budget)}</b><small>${v.desc}</small></button>`).join(''));
}
function run(){
  const check=inspect(build);
  if(!check.ready){
    let fix=check.issues[0]?.key;
    if(fix==='board'&&key==='cpu')fix='cpu';
    if(fix){
      selectSlot(fix,true);
      say('已选好可用的'+labels[fix]+'，确认换装后再试');
    }else{
      const first=check.missing[0];
      if(key!==first)selectSlot(first);
      say('还缺 '+check.missing.length+' 件，先装'+labels[first]);
    }
    moveTo($('.pc-shop'));
    return;
  }
  const report=bench(build);
  if(goal){
    const success=E.gaps(report,goal).length===0;
    const next=challenges[challenges.indexOf(goal)+1];
    if(success){
      report.advice='目标达成，还剩 '+cost(goal.budget-check.price)+'。'+(next?'在玩法菜单选择「'+next.title+'」，试试下一关。':'最高难度已完成！可以切回自由装机，挑战更高分。');
    }else{
      report.advice=E.gaps(report,goal).join(' · ')+'。';
    }
  }
  clearTimeout(notice);
  $('#pcMessage').textContent='';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!reduce){
    const box=stage.getBoundingClientRect();
    if(box.top<58||box.bottom>innerHeight-65)stage.scrollIntoView({block:'center',behavior:'instant'});
    scene.update(build,null,null,true);
    stage.classList.add('pc-lit');
    dlg.classList.add('pc-boot');
    dlg.setAttribute('aria-label','模拟开机');
    content.className='pc-post';
    content.innerHTML='<span role="status">供电正常 · 风扇启动</span><button>跳过点亮</button>';
    dlg.showModal();
    const timer=setTimeout(startBench,1650);
    content.querySelector('button').addEventListener('click',startBench,{once:true});
    cleanup=()=>clearTimeout(timer);
  }else startBench();
  function startBench(){
    if(cleanup)cleanup();
    cleanup=null;
    dlg.classList.remove('pc-boot');
    stage.classList.remove('pc-lit');
    content.className='wb-bench';
    dlg.setAttribute('aria-label','Blender 实测参考');
    if(!dlg.open)dlg.showModal();
    dlg.scrollTop=0;
    act('close').focus({preventScroll:true});
    cleanup=window.WaveBench(content,report,records[0]?.report,goal,hide,()=>{
      records.unshift({report,build});
      if(records.length>6)records.pop();
      if(goal&&E.gaps(report,goal).length===0){
        passed.add(goal);
        render();
      }
      scene.update(build,key,null,false);
    });
  }
}
dlg.addEventListener('cancel',e=>{e.preventDefault();hide()});
dlg.addEventListener('click',e=>{
  if(e.target!==dlg)return;
  const a=dlg.getBoundingClientRect();
  if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)hide();
});
root.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(!btn||btn.disabled||!root.contains(btn))return;
  const {act:a,view,slot,id,choose,level,kit,history,fix}=btn.dataset;
  if(view)return scene.control(view);
  if(a==='cycle')return nextBatch();
  if(slot==='board')return library('board');
  if(slot)return selectSlot(slot);
  if(a==='library'||a==='all')return library(a==='all'?'':key);
  if(choose){
    const p=lookup.get(choose);
    hide();key=p.key;picked=p;render();moveTo($('.pc-shop'));return;
  }
  if(id){
    if(skipClick){skipClick=false;return}
    picked=lookup.get(id);
    project();
    return;
  }
  if(level!==undefined){goal=challenges[Number(level)]||null;hide();render();return}
  if(kit!==undefined||history!==undefined){
    const next=kit!==undefined?presets[Number(kit)]:records[Number(history)];
    hide();save(next.build);selectSlot('gpu');scene.control('reset');say('整机已装好，可换件或查看跑分');return;
  }
  if(fix){selectSlot(fix,true);moveTo($('.pc-shop'));return}
  if(a==='install')install();
  if(a==='run')run();
  if(a==='close')hide();
  if(a==='kits')showKits();
  if(a==='mode')showGoals();
  if(a==='undo'&&undo.length){
    const state=undo.pop();
    build=state.build;
    selectSlot(state.key);say('已撤销上一步');
  }
  if(a==='remove'&&build[key]){
    const next={...build},part=next[key];
    delete next[key];save(next);selectSlot(key);say('已拆下 '+part.short);
  }
  if(a==='clear'){
    save({board:E.board});scene.control('reset');selectSlot('cpu');say('已清空，可撤销');
  }
  if(a==='help')sources();
});
// A drag is optional. Preserve vertical page scrolling on touch devices.
const choices=$('#pcChoices');
choices.addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-id]');
  skipClick=false;
  if(!b||key==='board'||e.button!==0||e.pointerType==='touch'||touch)return;
  touch={id:e.pointerId,b,x:e.clientX,y:e.clientY,part:lookup.get(b.dataset.id)};
  b.setPointerCapture(e.pointerId);
});
let dragFrame=0;
function placeGhost(){
  dragFrame=0;
  if(!touch?.icon)return;
  const {px,py,icon}=touch;
  const ok=scene.hit(px,py)===key, match=ok?'yes':'no';
  icon.style.transform='translate3d('+px+'px,'+py+'px,0) translate(-50%,-73%)';
  if(stage.dataset.match!==match){
    stage.dataset.match=match;
    $('#pcMotion').textContent=ok?'松开装入 '+picked.short:'拖到对应的高亮位置';
  }
}
choices.addEventListener('pointermove',e=>{
  if(!touch||touch.id!==e.pointerId)return;
  if(!touch.icon){
    if(Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<6)return;
    picked=touch.part;project();
    touch.icon=touch.b.querySelector('svg').cloneNode(true);
    touch.icon.setAttribute('class','pc-ghost');
    root.append(touch.icon);
  }
  touch.px=e.clientX;touch.py=e.clientY;
  if(!dragFrame)dragFrame=requestAnimationFrame(placeGhost);
});
function drop(e){
  if(!touch||touch.id!==e.pointerId)return;
  const t=touch;
  if(dragFrame){cancelAnimationFrame(dragFrame);dragFrame=0;}
  touch=null;
  if(!t.icon)return;
  t.icon.remove();
  delete stage.dataset.match;
  skipClick=true;
  setTimeout(()=>{skipClick=false},0);
  if(e.type==='pointerup'&&scene.hit(e.clientX,e.clientY)===key&&build[key]!==picked)install();
  else project();
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])choices.addEventListener(event,drop);
render();
})();
