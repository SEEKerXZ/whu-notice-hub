(function runAI() {
  'use strict';
  const root=document.getElementById('aiLab');
  if(!root) return;
  const $=s=>root.querySelector(s);
  const vocab=['下雨','降温','了','，','出门','记得','带','伞','外套','帽子','水','。','！','～','…'];
  const vectors=[[1.5,-.2,.2],[-.2,1.5,.2],[.01,.03,.12],[-.10,-.13,-.16],[.22,.22,.24],[.08,.08,.38],[.01,.01,1.6],[.9,.1,.6],[.1,1,.7],[.15,.7,.5],[.35,.4,.6]];
  const names=['分词','向量','注意力','预测','续写'];
  const titles=['一句话，拆成几块？','把词元变成一串数','哪些词元更值得关注？','下一个词元，选谁？','新词元又成了输入'];
  const tips=['点选下方词元，查看它在这个小词表里的编号。','切换词元，看三个维度的数值如何变化。','选择一个位置，观察它对自己和前文分配的注意力。','拖动温度滑块，比较四个候选的概率。','本轮抽到的词元会追加在句尾，成为下一轮的上下文。'];
  let weather=0, step=0, selected=0, temperature=1, output=[];
  const prefix=()=>[weather,2,3,4,5,6];
  const context=()=>prefix().concat(output.slice(0,1));
  const words=ids=>ids.map(id=>vocab[id]).join('');
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  function softmax(xs,temp=1) {
    const m=Math.max(...xs);
    const p=xs.map(x=>Math.exp((x-m)/temp));
    const sum=p.reduce((x,y)=>x+y,0);
    return p.map(x=>x/sum);
  }
  function attention(index) {
    const rows=context().slice(0,index+1).map(id=>vectors[id]);
    const z=rows[index][2], query=[1.9*z,1.9*z,.8*z];
    const weights=softmax(rows.map(row=>dot(row,query)/Math.sqrt(3)));
    const value=[0,1,2].map(k=>dot(weights,rows.map(row=>row[k])));
    return {weights,value};
  }
  function distribution() {
    const c=attention(context().length-1).value;
    const heads=output.length===0
      ? [[2.8,0,.2],[0,2.8,.2],[.2,1.2,.6],[.4,.1,.8]]
      : [[.9,.9,3],[1.5,1.2,.4],[.7,.9,.2],[.3,.1,-.4]];
    const logits=heads.map(row=>dot(row,c));
    return softmax(logits,temperature).map((p,i)=>({id:i+(output.length?11:7),p,score:logits[i]}));
  }
  function sample() {
    const pool=distribution();
    let r=Math.random();
    output.push((pool.find(o=>(r-=o.p)<0)||pool[pool.length-1]).id);
  }
  const percent=p=>(p*100).toFixed(1)+'%';
  const arrow='<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
  root.innerHTML=`<div class="al-top">
    <h1><span>AI</span> 如何接着写？</h1>
    <div class="al-switch" role="group" aria-label="选择示例">
      <button type="button" data-case="0">下雨</button><button type="button" data-case="1">降温</button>
    </div>
  </div>
  <p class="al-lead">换个天气，看看相同的后半句会引出什么答案。</p>
  <section class="al-box" aria-label="语言模型互动演示">
    <div class="al-prompt"><small id="alRound"></small><p id="alText"></p></div>
    <nav class="al-steps" aria-label="生成步骤">${names.map((n,i)=>`<button type="button" data-go="${i}"><b>0${i+1}</b>${n}</button>`).join('')}</nav>
    <div class="al-stage">
      <h2 id="alTitle" aria-live="polite"></h2>
      <p id="alTip"></p>
      <div id="alViz"></div>
    </div>
    <div class="al-footer">
      <button type="button" data-action="reset">重置</button>
      <button type="button" data-action="back">上一步</button>
      <button type="button" data-action="next"></button>
    </div>
  </section>
  <details class="al-details"><summary>教学模型 · 这些数字是怎么算的？</summary>
    <p>这里用手工词表、三维向量和单头注意力模拟解码。第一轮只在四个物品中选，第二轮只选标点。这是为了方便比较而设置的限制，结果不代表任何真实模型。</p>
    <p>取所选位置向量的第三个数 z，构造查询向量 [1.9z, 1.9z, 0.8z]。前文和当前位置的向量兼作键和值。把查询和各键的点积除以 √3，用 softmax 归一化，得到注意力权重。再按权重加总各个值向量。</p>
    <p>预测时取最后一个位置的加权结果，与四个固定输出向量分别做点积，得到分数。分数除以温度后再经 softmax，变成总和为 1 的概率。显示值经过四舍五入。</p>
    <p>真实语言模型通常有更大的词表、更高的维度和许多层，还涉及位置信息、多头注意力、前馈网络与残差连接。注意力权重只说明这一步如何混合信息，不能单独解释整个预测。</p>
  </details>
  <p class="al-caption">交互教学示意 · 本页在浏览器内计算，不调用在线模型。</p>`;
  function tokens(weights) {
    return `<div class="al-grid" role="group" aria-label="选择词元">${context().map((id,i)=>`
      <button type="button" data-pos="${i}" aria-pressed="${i===selected}" class="${step===2&&i>selected?'al-later':''}">
        ${vocab[id]}<small>${step===2 ? (i>selected?'遮蔽':percent(weights[i])) : '#'+String(id).padStart(2,'0')}</small>
      </button>`).join('')}</div>`;
  }
  function lines(weights) {
    const ids=context();
    const x=i=>(i+.5)/ids.length*1000;
    const start=500;
    return `<svg class="al-lines" aria-hidden="true" viewBox="0 0 1000 74" preserveAspectRatio="none" fill="none">${ids.map((id,i)=>{
      const w=weights?(weights[i]||0):.12;
      return `<path d="M${start} 0 C${start} 34 ${x(i)} 29 ${x(i)} 74" vector-effect="non-scaling-stroke" stroke="currentColor" opacity="${w ? .38+.62*w : 0}" stroke-width="${1+10*w}"/>`;
    }).join('')}</svg>`;
  }
  function explain(id,value) {
    if(step===0)return `「${vocab[id]}」对应编号 <strong>${id}</strong>。词元可以是词、字，也可以是标点。`;
    if(step===1)return `从向量表中取出「${vocab[id]}」对应的这一行。编号只用来查表，大小不表示词义远近。`;
    return `「${vocab[id]}」在这个位置得到 <strong>[${value.map(n=>n.toFixed(2)).join(', ')}]</strong>。越粗的线，权重越大。预测时使用最后一个位置。`;
  }
  // Keep the same controls, SVG and bars while selecting a different
  // token. This preserves keyboard focus and lets transitions continue.
  function selectToken(next) {
    if(selected===next || step>2)return;
    selected=next;
    const id=context()[selected];
    const {weights,value}=step===2?attention(selected):{};
    root.querySelectorAll('[data-pos]').forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===selected));
      if(step===2) {
        b.classList.toggle('al-later',i>selected);
        b.querySelector('small').textContent=i>selected?'遮蔽':percent(weights[i]);
      }
    });
    if(step===1)root.querySelectorAll('.al-vec .al-row').forEach((row,i)=>{
      const v=vectors[id][i];
      row.querySelector('i').style.transform='scaleX('+(v*.28)+')';
      row.querySelector('b').textContent=(v>0?'+':'')+v.toFixed(2);
    });
    if(step===2)root.querySelectorAll('.al-merge path').forEach((p,i)=>{
      const w=weights[i]||0;
      p.setAttribute('opacity',String(w ? .38+.62*w : 0));
      p.setAttribute('stroke-width',String(1+10*w));
    });
    $('#alViz .al-note').innerHTML=explain(id,value);
  }
  function board() {
    const id=context()[selected];
    if(step===0) return `<div class="al-node">分词器</div>${lines()}${tokens()}
      <p class="al-note">${explain(id)}</p>`;
    if(step===1) return `${tokens()}<div class="al-vec">${vectors[id].map((v,i)=>`
      <div class="al-row"><span>维度 ${i+1}</span>
      <div class="al-bar al-axis"><i style="transform:scaleX(${v*.28})"></i></div>
      <b>${v>0?'+':''}${v.toFixed(2)}</b></div>`).join('')}</div>
      <p class="al-note">${explain(id)}</p>`;
    if(step===2) {
      const {weights,value}=attention(selected);
      return `${tokens(weights)}<div class="al-merge">${lines(weights)}</div>
        <div class="al-node">加权汇总</div>
        <p class="al-note">${explain(id,value)}</p>`;
    }
    if(step===3) return `<div class="al-tem"><label for="alTemp">温度</label><input id="alTemp" type="range" min=".2" max="2" step=".1" value="${temperature}"><output for="alTemp"></output></div>
      <div class="al-probs">${distribution().map(o=>`<div class="al-row"><span>${vocab[o.id]}</span><div class="al-bar"><i></i></div><b></b></div>`).join('')}</div>
      <p class="al-note">温度越低，概率越集中。按概率抽取时，排名第一的词元也可能落选。</p>`;
    const done=output.length===2;
    return `<div class="al-answer"><small>本轮抽到</small><strong>${vocab[output[output.length-1]]}</strong>
      <p>${done?'句子已完成':'下一轮的输入'}</p><div>${words(prefix())}<em>${words(output)}</em></div></div>
      <p class="al-note">${done?'这个演示生成两个词元后结束。真实模型还可以继续生成，直到遇到停止标记或长度限制。':'把已生成的词元接回原句，再预测下一个词元。重复这个过程，就是自回归。'}</p>`;
  }
  function syncBars() {
    const pool=distribution();
    const max=Math.max(...pool.map(o=>o.p));
    $('.al-tem output').textContent=temperature.toFixed(1);
    root.querySelectorAll('.al-probs .al-row').forEach((row,i)=>{
      const o=pool[i];
      row.querySelector('b').textContent=percent(o.p);
      row.querySelector('i').style.transform='scaleX('+o.p+')';
      row.classList.toggle('al-max',o.p===max);
      row.title='原始分数 '+o.score.toFixed(3);
    });
  }
  let barFrame=0;
  function draw() {
    if(barFrame){cancelAnimationFrame(barFrame);barFrame=0;}
    root.style.setProperty('--count',context().length);
    root.querySelectorAll('[data-case]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.case===weather)));
    root.querySelectorAll('[data-go]').forEach(b=>{
      if(+b.dataset.go===step) b.setAttribute('aria-current','step');
      else b.removeAttribute('aria-current');
    });
    const completed=output.length===2;
    const round=step===4?output.length:output.length+1;
    $('#alRound').textContent='第 '+round+' 轮 · '+(step===4?'生成结果':'当前输入');
    $('#alText').innerHTML=`<span>${vocab[weather]}</span>${words(prefix().slice(1))}<em>${words(output)}</em>${completed?'':'<i aria-hidden="true"></i>'}`;
    $('#alTitle').textContent=titles[step];
    $('#alTip').textContent=completed?'读一读最终的句子，或返回上一步重新采样。':tips[step];
    $('#alViz').innerHTML=board();
    if(step===3) syncBars();
    $('[data-action=back]').disabled=step===0;
    const label=['查看向量','观察注意力','查看预测','抽取一个词元',completed?'重新体验':'预测下一个'][step];
    $('[data-action=next]').innerHTML=label+arrow;
  }
  function go(next) {
    if(next===step) return;
    if(step===4) output.pop();
    step=next;
    if(step===4) sample();
    if(step===2) selected=context().length-1;
    draw();
  }
  function start() {
    output=[];step=selected=0;temperature=1;
    draw();
  }
  root.addEventListener('input',e=>{
    if(e.target.id!=='alTemp') return;
    temperature=+e.target.value;
    if(!barFrame)barFrame=requestAnimationFrame(()=>{barFrame=0;if(step===3)syncBars()});
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b || !root.contains(b)) return;
    const d=b.dataset;
    if('case' in d) {
      if(weather===+d.case) return;
      weather=+d.case;
      output=[];
      selected=step===2?context().length-1:0;
      if(step===4) sample();
      draw();
    } else if('pos' in d) {
      selectToken(+d.pos);
    } else if('go' in d) go(+d.go);
    else if(d.action==='reset') start();
    else if(d.action==='back') go(step-1);
    else if(d.action==='next') {
      if(step!==4) go(step+1);
      else if(output.length===2) start();
      else {
        step=2;selected=context().length-1;draw();
      }
    }
  });
  start();
})();
