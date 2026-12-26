(() => {
  'use strict';
  const box=document.getElementById('tide-play');
  if(!box||box.dataset.trInit)return;
  const el=k=>box.querySelector('#tr-'+k);
  const face=el('face'),action=el('action'),pause=el('pause'),restart=el('restart');
  const ctx=face.getContext('2d'),layer=document.createElement('canvas');
  if(!ctx){el('message').textContent='浏览器不支持画布，请更换浏览器。';action.disabled=true;return}
  box.dataset.trInit='1';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=2*Math.PI,rad=a=>a*tau-Math.PI/2;
  const day=()=>Math.floor((Date.now()+14400000)/86400000);
  const key='wave:wuwa:echo:1',mode=()=>still?'still':'spin';
  const colors=['#ff9d84','#82baff','#27eadb','#ffeb95'];
  const marks=['偏离','捕获','同步','完美'],points=[0,300,650,1000];
  let state='idle',shown=!box.hidden,still=reduce.matches,stamp=day();
  let needle=0,goals=[],hits=[],score=0,combo=0,longest=0,best=0;
  let frame=0,last=0,age=0,ready=0,flash=0,impact=0,press=null,mem={};
  function read(){
    try{const s=JSON.parse(localStorage.getItem(key));if(s?.day===stamp)mem=s}catch{}
    const n=mem.day===stamp?mem[mode()]:0;
    best=Number.isInteger(n)&&n>=0&&n<=12000?n:0;
  }
  function record(){
    read();
    if(score<=best||day()!==stamp)return;
    best=score;
    mem={...(mem.day===stamp?mem:{}),day:stamp,[mode()]:score};
    try{localStorage.setItem(key,JSON.stringify(mem))}catch{}
  }
  function ring(c,r,w,color,from=0,to=1){
    c.beginPath();c.arc(0,0,r,rad(from),rad(to));c.lineWidth=w;c.strokeStyle=color;c.stroke();
  }
  function label(c,t,y,size,color){
    c.fillStyle=color;c.font='600 '+size+'px system-ui,sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(t,0,y);
  }
  function resize(){
    const width=face.clientWidth;
    if(!shown||!width)return;
    const n=Math.round(width*Math.min(devicePixelRatio||1,2.5));
    if(layer.width===n&&layer.height===n)return;
    layer.width=layer.height=face.width=face.height=n;
    const c=layer.getContext('2d');
    for(const g of [c,ctx])g.setTransform(n/400,0,0,n/400,n/2,n/2);
    const sea=c.createRadialGradient(-56,-115,12,5,8,232);
    sea.addColorStop(0,'#196295');sea.addColorStop(.53,'#0b335f');sea.addColorStop(1,'#061833');
    c.fillStyle=sea;c.beginPath();c.arc(0,0,194,0,tau);c.fill();
    ring(c,194,3,'#9adfff');ring(c,198,1,'#68add488');
    ring(c,189,1,'#e0ffff47');ring(c,168,1,'#76e1ff55');
    ring(c,138,23,'#051b37');ring(c,151,1,'#4d98bb');
    ring(c,125,1,'#78ccdc66');ring(c,102,1,'#78ccdc44');
    for(let i=0;i<120;i++){
      c.save();c.rotate(i*tau/120);
      c.fillStyle=i%10?'#71cce590':'#eaffff';
      c.fillRect(-.8,-166,1.6,i%10?5:11);
      if(!(i%10)){
        c.translate(0,-178);c.rotate(-i*tau/120);
        label(c,String(i/10||12),0,11,'#bdeafc');
      }
      c.restore();
    }
    for(let i=-6;i<=6;i++){
      c.fillStyle='#99eeff12';c.fillRect(-70,i*6,140,.7);
      c.fillRect(i*10,-37,.7,74);
    }
    paint();
  }
  function paint(){
    if(!shown||!face.width||!goals.length)return;
    const c=ctx,done=state==='done',wait=state==='paused';
    c.clearRect(-200,-200,400,400);c.drawImage(layer,-200,-200,400,400);
    const a=goals[Math.min(11,hits.length)];
    const grade=hits[hits.length-1],color=colors[grade]||'#75eaff';
    c.lineCap='round';
    for(let i=0;i<12;i++)ring(c,112,5,colors[hits[i]]||'#9ccffa35',(i+.12)/12,(i+.88)/12);
    if(!done){
      c.lineCap='butt';c.shadowBlur=15;c.shadowColor='#00eada';
      ring(c,138,20,'#088f9d',a-.086,a+.086);
      ring(c,138,20,'#16dcca',a-.052,a+.052);
      ring(c,138,20,'#fff0a6',a-.027,a+.027);
      ring(c,138,26,'#fff',a-.002,a+.002);
      c.shadowBlur=0;
      if(!still)for(let i=1;i<=18;i++){
        c.globalAlpha=.65-i*.035;
        ring(c,138,5,'#7adcff',needle-i/160,needle-(i-1)/160);
      }
      c.save();c.globalAlpha=1;c.rotate(needle*tau);
      c.shadowBlur=9;c.shadowColor='#49eaff';c.fillStyle='white';
      c.beginPath();c.moveTo(0,-161);c.lineTo(6,-141);c.lineTo(0,-116);c.lineTo(-6,-141);c.fill();
      c.fillStyle='#006d95';c.beginPath();c.arc(0,-138,2.8,0,tau);c.fill();c.restore();
    }else ring(c,138,2,color);
    c.globalAlpha=1;
    const t=still?0:age/350;
    for(let i=0;i<6;i++){
      c.beginPath();
      for(let x=-91;x<=91;x+=2){
        const amp=(1-x*x/8281)*(20+13*flash);
        const y=amp*(Math.sin(x*.094-t+i*.44)+.36*Math.sin(x*.15+t*1.6+i*.3));
        c.lineTo(x,y);
      }
      c.strokeStyle=flash?color:i===0?'#efffff':'#45deff';
      c.lineWidth=i===0?2:1.2;c.globalAlpha=i===0 ? .94 : .42-i*.044;c.stroke();
    }
    c.globalAlpha=1;
    if(flash&&!still){
      c.save();c.rotate(impact*tau);c.translate(0,-138);
      for(let i=0;i<18;i++){
        c.rotate(2.4);c.fillStyle=color;c.globalAlpha=flash;
        c.fillRect((1-flash)*(26+i%5*6),-1.2,4,2.4);
      }
      c.restore();
    }
    const caption=done?score+' 分':wait?'已暂停':state==='idle'?'回声校准':flash?marks[grade]:still?'调节光针':'捕捉回声';
    label(c,caption,-56,23,flash?color:'#f0fcff');
    label(c,done?'最高连击 '+longest:still?'目标 '+(Math.round(a*12)||12)+' 点':'第 '+(hits.length+1)+' / 12 道',56,14,'#a4eafb');
  }
  const toggle=el('mode');
  let quiet=reduce.matches;
  function ui(grade,message){
    const live=state==='running',wait=state==='paused';
    action.disabled=false;
    action.textContent=live?'校准':wait?'继续校准':state==='done'?'再来一局':'开始校准';
    pause.textContent=wait?'继续':'暂停';pause.disabled=!(live||wait);
    restart.disabled=state==='idle';
    face.setAttribute('aria-label',still&&live?'点按表盘或用左右键调针，按空格校准':'校准表盘，点按或按空格校准');
    toggle.checked=still;
    toggle.disabled=live||wait||reduce.matches;
    el('score').textContent=score;el('step').textContent=hits.length+' / 12';
    el('combo').textContent=combo;el('best').textContent=best;
    el('grade').textContent=grade;el('message').textContent=message;
    paint();
  }
  function tick(now){
    frame=0;
    if(state!=='running'||still||!shown||document.hidden)return;
    const dt=Math.min(50,Math.max(0,now-last));
    last=now;age+=dt;
    flash=Math.max(0,flash-dt/410);
    needle=(needle+dt/(3190-hits.length*85))%1;
    paint();frame=requestAnimationFrame(tick);
  }
  function stop(){cancelAnimationFrame(frame);frame=0;press=null}
  function hint(){
    const toClock=n=>Math.round(n*12)%12||12;
    return still?'点表盘或按左右键调针，再按校准。光针 '+toClock(needle)+' 点，目标 '+toClock(goals[hits.length])+' 点。':
      '光针进入青色弧时点按，金色中心得分最高。错过可等下一圈。';
  }
  function fitBoard(){
    // A scroll to the mode switch or keyboard focus can leave the target behind the sticky tabs.
    if(!shown||!face.clientWidth||window.visualViewport?.scale>1)return;
    const dock=document.querySelector('#tide .tw-dock');
    const top=dock?(parseFloat(getComputedStyle(dock).top)||0)+dock.offsetHeight+12:12;
    const bottom=Math.min(innerHeight,window.visualViewport?.height||innerHeight)-10;
    const dial=face.getBoundingClientRect(),button=action.getBoundingClientRect();
    const count=el('step').getBoundingClientRect(),sub=pause.getBoundingClientRect();
    let start=Math.min(dial.top,button.top),end=Math.max(dial.bottom,button.bottom);
    if(count.top<start&&end-count.top<=bottom-top)start=count.top;
    if(sub.bottom>end&&sub.bottom-start<=bottom-top)end=sub.bottom;
    if(start>=top&&end<=bottom)return;
    // The dial itself is a play button if the screen is too short to show both.
    const shift=end-start>bottom-top?dial.top-top:start<top?start-top:end-bottom;
    window.scrollBy({top:shift,behavior:'instant'});
  }
  function run(){
    stop();state='running';
    ui(still?'静态校准':'校准中',hint());
    fitBoard();
    last=performance.now();ready=last+160;
    if(!still)frame=requestAnimationFrame(tick);
  }
  function init(start){
    stop();stamp=day();still=quiet||reduce.matches;read();
    let seed=Math.imul(stamp,2654435761),p=0;
    goals=Array.from({length:12},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      p=(p+3+(seed>>>30))%12;
      return p/12;
    });
    hits=[];age=score=combo=longest=needle=flash=ready=0;
    if(start)run();
    else{state='idle';ui(still?'静态校准':'准备就绪',hint())}
  }
  function freeze(){
    if(state!=='running')return;
    stop();state='paused';flash=0;
    ui('已暂停','进度已保留，继续时从原位置出发。');
  }
  function submit(value){
    if(!shown||document.hidden||(state!=='paused'&&performance.now()<ready))return;
    if(state==='paused'){run();return}
    if(state!=='running'){init(true);return}
    ready=performance.now()+160;
    const diff=(value-goals[hits.length]+1.5)%1-.5;
    const d=Math.abs(diff),g=d<=.027?3:d<=.052?2:d<=.086?1:0;
    hits.push(g);score+=points[g];combo=g?combo+1:0;
    longest=Math.max(longest,combo);impact=value;flash=still?0:1;
    if(hits.length===12){
      state='done';stop();flash=0;record();
      const rank=score>=10500?'S':score>=8000?'A':score>=5000?'B':'C';
      const perfect=hits.filter(n=>n===3).length,total=hits.filter(Boolean).length;
      ui('评级 '+rank,'最后一击'+marks[g]+' · 命中 '+total+' 道 · 完美 '+perfect+' 道 · 最高连击 '+longest);
    }else{
      const off=g===3?'正中靶心':(diff<0?'稍早 ':'稍晚 ')+Math.round(d*360)+'°';
      ui(marks[g]+' +'+points[g],still?hint():off+' · '+(g?'继续保持':'连击归零，下一道继续'));
    }
  }
  function adjust(p){
    needle=(Math.round(p*12)+12)%12/12;paint();
    el('message').textContent=hint();
  }
  // Capture the visible position on first contact. A cancelled swipe never scores.
  for(const b of [action,face]){
    b.addEventListener('pointerdown',e=>{
      if(e.isPrimary&&e.button===0)press={b,needle};
    });
    b.addEventListener('pointercancel',()=>{press=null});
    b.addEventListener('click',e=>{
      const value=e.detail&&press?.b===b?press.needle:needle;press=null;
      if(still&&b===face&&state==='running'&&e.detail){
        const r=face.getBoundingClientRect();
        adjust(Math.atan2(e.clientX-r.left-r.width/2,r.top+r.height/2-e.clientY)/tau);
      }else submit(value);
    });
  }
  toggle.addEventListener('change',()=>{quiet=toggle.checked;init(false)});
  pause.addEventListener('click',()=>{
    if(state==='paused'){run();action.focus({preventScroll:true})}else freeze();
  });
  restart.addEventListener('click',()=>{init(true);action.focus({preventScroll:true})});
  window.addEventListener('keydown',e=>{
    if(!shown||document.hidden||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey)return;
    const onTab=e.target?.matches?.('a[data-tab="play"]');
    if(e.target!==document.body&&!box.contains(e.target)&&!onTab)return;
    if(onTab&&e.key===' '){e.preventDefault();if(!e.repeat){action.focus({preventScroll:true});submit(needle)}return}
    if(e.key==='Escape'){freeze();return}
    if(still&&state==='running'&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();adjust(needle+(e.key==='ArrowLeft'?-1:1)/12);return;
    }
    if(![' ','Enter'].includes(e.key)||![action,face,document.body,box].includes(e.target))return;
    e.preventDefault();if(!e.repeat)submit(needle);
  });
  window.addEventListener('tide:view',e=>{
    shown=e.detail.view==='play';
    if(!shown){freeze();return}
    if(state==='idle'||state==='done'&&stamp!==day())init(false);
    resize();paint();
  });
  function visibility(){
    if(document.hidden)freeze();
    else if(shown){if(state==='idle'||state==='done'&&stamp!==day())init(false);resize();paint()}
  }
  window.addEventListener('blur',freeze);
  window.addEventListener('pagehide',freeze);
  window.addEventListener('pageshow',visibility);
  document.addEventListener('visibilitychange',visibility);
  reduce.addEventListener('change',()=>{
    quiet=reduce.matches;
    if(state==='idle'||state==='done')init(false);
    else if(reduce.matches){
      still=true;read();freeze();adjust(needle);ui('已暂停','已切换到静态校准，继续后可用左右键调针。');
    }
  });
  if('IntersectionObserver'in window)new IntersectionObserver(([entry])=>{
    if(!shown||state!=='running'||entry.isIntersecting)return;
    const rect=face.getBoundingClientRect();
    if(rect.bottom<=0||rect.top>=innerHeight)freeze();
  }).observe(face);
  if('ResizeObserver'in window)new ResizeObserver(resize).observe(face);
  else window.addEventListener('resize',resize);
  init(false);resize();
})();
