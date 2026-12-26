(() => {
  'use strict';
  const M=window.TideMath, panel=document.getElementById('tw-power');
  if(!panel||!M)return;
  const get=id=>document.getElementById('pw-'+id);
  const fmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const key='wave:wuwa:plate:1', form=get('form'), input=get('input'), stock=get('stock');
  const buttons=panel.querySelectorAll('[data-use]');
  let data=null,previous=null,timer=0,editing=false,visible=!panel.closest('.tide-view').hidden;
  function note(message){get('status').textContent=message}
  function read(){
    try{
      const s=JSON.parse(localStorage.getItem(key));
      data=M.validPlate(s)?s:null;
    }catch{note('本机存储不可用，可在本次访问中估算。')}
  }
  function write(next,notice,allowUndo=true){
    previous=allowUndo?data:null;
    data=next;editing=false;
    note(notice);
    try{if(data)localStorage.setItem(key,JSON.stringify(data));else localStorage.removeItem(key)}
    catch{note('本机存储不可用，修改仅在本页生效。')}
    draw();
  }
  function time(ms){
    const minutes=Math.max(0,Math.ceil(ms/60000));
    const h=Math.floor(minutes/60),m=minutes%60;
    return (h?h+' 小时':'')+(m?' '+m+' 分':'')||'即将';
  }
  function draw(){
    clearTimeout(timer);
    const t=Date.now();
    const p=data?M.plate(data,t):null;
    get('recorded').hidden=!p||editing;
    form.hidden=!!p&&!editing;
    get('clear').hidden=!p||editing;
    get('cancel').hidden=!editing;
    get('undo').hidden=!previous||editing;
    get('value').textContent=p?p.value:'—';
    get('arc').style.strokeDashoffset=String(p?Math.max(0,240-p.value):240);
    get('extra').style.strokeDashoffset=String(p?480-p.bank:480);
    get('at').hidden=!p;
    if(!p){
      get('until').textContent='下次上线，会回满吗？';
      get('bank').textContent='录入一次，自动估算波片和结晶单质。';
      return;
    }
    const full=p.value>=240;
    get('until').textContent=full?(p.bank===480?'波片与单质均已满':'波片已满，正在储存单质'):'约 '+fmt.format(p.cap)+' 回满';
    get('bank').textContent='单质 '+p.bank+' / 480'+(full?(p.bank<480?' · 约 '+fmt.format(p.full)+' 存满':''):' · 还有 '+time(p.cap-t));
    get('at').textContent=(data.at>t+60000?'设备时间有变化，请重新录入':'估算 · '+fmt.format(data.saved||data.at)+' 更新');
    buttons.forEach(b=>{b.disabled=+b.dataset.use>p.value||p.value-Number(b.dataset.use)>99999});
    const h=get('hours').value;
    const future=M.plate(data,h==='reset'?M.reset(M.day(t)+1):t+Number(h)*3600000);
    get('future').textContent=future.value+' 波片 · '+future.bank+' 单质';
    // Recompute from a timestamp, never from the number of callbacks received.
    if(visible&&!document.hidden){
      const step=full?720000:360000;
      const next=full&&p.bank>=480?60000:Math.max(1,p.at+step-t);
      timer=setTimeout(draw,Math.min(next,60000-t%60000)+40);
    }
  }
  function edit(){
    if(!data)return;
    const p=M.plate(data,Date.now());
    input.value=p.value;stock.value=p.bank;
    editing=true;note('');draw();input.focus();
  }
  form.addEventListener('submit',ev=>{
    ev.preventDefault();
    const t=Date.now();
    const s={value:input.valueAsNumber,bank:stock.value===''?0:stock.valueAsNumber,at:t,saved:t};
    if(!M.validPlate(s)){note('请填写整数，单质最多 480。');return}
    write(s,'已按当前时间更新。');
    get('edit').focus({preventScroll:true});
  });
  get('edit').addEventListener('click',edit);
  get('cancel').addEventListener('click',()=>{editing=false;draw();get('edit').focus({preventScroll:true})});
  get('hours').addEventListener('change',draw);
  buttons.forEach(b=>b.addEventListener('click',()=>{
    if(!data)return;
    const n=Number(b.dataset.use),t=Date.now(),s=M.adjust(data,t,-n);
    if(s)write({...s,saved:t},(n>0?'已记录消耗 ':'已记录补充 ')+Math.abs(n)+' 波片。');
  }));
  get('undo').addEventListener('click',()=>{if(previous)write(previous,'已撤销上次操作。',false)});
  get('clear').addEventListener('click',()=>{form.reset();write(null,'已清除，仍可撤销。');input.focus({preventScroll:true})});
  window.addEventListener('storage',e=>{
    if(e.key===key||e.key===null){
      previous=null;editing=false;read();note('另一页面修改了波片记录。');draw();
    }
  });
  window.addEventListener('tide:view',e=>{visible=e.detail.view==='today';draw()});
  window.addEventListener('pageshow',draw);
  document.addEventListener('visibilitychange',draw);
  read();draw();
})();
