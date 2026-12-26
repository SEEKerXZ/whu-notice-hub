window.WaveBench = function showBench(root,report,previous,challenge,done,onFinish=()=>{}){
  const $=selector=>root.querySelector(selector);
  const fmt=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const gaps=window.WaveEngine.gaps(report,challenge);
  const legend=['CPU','GPU'];
  const delta=i=>{
    if(!previous)return '首次记录';
    if(!!report.items[i].fixed!==!!previous.items[i].fixed)return '统计版本不同';
    const d=report.items[i].median-previous.items[i].median;
    return Math.abs(d)<.005?'与上次持平':'较上次 '+(d>0?'+':'−')+fmt(Math.abs(d));
  };
  const item=(p,i)=>`<div class="wb-device">
    <div class="wb-dial">
      <svg aria-hidden="true" viewBox="0 0 180 180" fill="none">
        <circle cx="90" cy="90" r="86" stroke="#aac8e5" stroke-width="3" pathLength="120" stroke-dasharray=".4 1.6"/>
        <circle cx="90" cy="90" r="75" stroke="#e4eef7" stroke-width="8"/>
        <circle class="wb-fill" cx="90" cy="90" r="75" stroke="currentColor" stroke-width="8" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" stroke-linecap="round" transform="rotate(-90 90 90)"/>
      </svg>
      <span>${legend[i]}</span><b>${fmt(p.median)}</b>
      <small${previous&&!!p.fixed===!!previous.items[i].fixed&&p.median<previous.items[i].median?' class="wb-loss"':''}>${delta(i)}</small>
    </div>
    <strong>${p.name}</strong>
    <a href="${p.source}" target="_blank" rel="noopener noreferrer">${p.fixed?'4.5.0':'跨版本'} · ${p.n.toLocaleString('en-US')} 次${p.n<10?'（样本少）':''} ↗</a>
  </div>`;
  root.innerHTML=`<header class="wb-title">Blender 渲染跑分</header>
    <p class="wb-lede">社区实测中位数 · CPU 和 GPU 分别测试</p>
    <div class="wb-pair">${report.items.map(item).join('')}</div>
    <div class="wb-kit">
      <strong>参考合计 ¥${report.price.toLocaleString('zh-CN')} · 电源 ${report.psu} W</strong>
      <p>${report.parts.join(' · ')}</p>
    </div>
    ${challenge?`<div class="wb-goal"><strong class="${gaps.length?'wb-loss':''}">${challenge.title} · ${gaps.length?'未达成':'挑战成功'}</strong><p>${report.advice}</p></div>`:''}
    <p class="wb-note">分数取自 <a href="https://opendata.blender.org/about/" target="_blank" rel="noopener noreferrer">Blender Open Data ↗</a>，越高表示渲染越快。${report.items[0].fixed?'CPU 采用 LessWork Lab 整理的 Blender 4.5.0 数据，跨版本比较需谨慎。':''}这是两款部件的公开记录，未对本机或这套整机执行测试。</p>
    <div class="wb-actions"><small role="status">展示成绩中</small><button type="button">跳过动画</button></div>`;
  const arcs=[...root.querySelectorAll('.wb-fill')];
  const button=$('button'),animations=[];
  let closed=false,complete=false;
  function stop(){for(const motion of animations){motion.onfinish=null;motion.cancel()}animations.length=0}
  function finish(){
    if(closed||complete)return;
    complete=true;
    stop();
    arcs.forEach(a=>a.setAttribute('stroke-dashoffset','0'));
    $('.wb-actions small').textContent='已记入「方案」';
    button.textContent='继续改装';
    onFinish(report);
  }
  function activate(){if(complete)done();else finish()}
  button.addEventListener('click',activate);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches || !arcs[0]?.animate)finish();
  else {
    // The browser owns the cubic sweep. Only update the report at the end.
    for(const [i,arc] of arcs.entries())animations.push(arc.animate(
      [{strokeDashoffset:'100'},{strokeDashoffset:'0'}],
      {duration:1264,delay:i*336,fill:'both',easing:'cubic-bezier(.333333,1,.666667,1)'}));
    animations[animations.length-1].onfinish=finish;
  }
  return ()=>{closed=true;stop();button.removeEventListener('click',activate)};
};
