(() => {
  'use strict';
  const root = document.getElementById('tide-plan');
  if (!root) return;
  const get = k => root.querySelector('#tp-' + k);
  const fmt = n => n.toLocaleString('zh-CN');
  const put = (k, text) => { get(k).textContent = text; };
  const fields = ['s', 'f', 'p', 'e'];
  const name = get('name'), save = get('save'), guaranteed = get('g');
  const storage = 'wave:wuwa:plan:1';
  const validEnd = n => Number.isSafeInteger(n) && n > 0 && n < 8640000000000000 ? n : 0;
  const cn = new Intl.DateTimeFormat('zh-CN', {
    timeZone:'Asia/Shanghai', year:'numeric', month:'long', day:'numeric',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  });
  let end = 0, expiry;
  function target(label, until) {
    name.value = typeof label === 'string' ? label.slice(0,24) : '';
    end = validEnd(until);
    schedule();
  }
  function schedule() {
    clearTimeout(expiry);
    if (end > Date.now()) expiry = setTimeout(() => {
      draw();
      schedule();
    }, Math.min(2147483000, end - Date.now() + 50));
  }
  function solve(stars, tickets, pity, extra, guaranteed) {
    const budget = (guaranteed ? 80 : 160) - pity;
    const credit = stars + tickets * 160;
    function state(amount) {
      return {pulls:Math.floor(amount / 160), deficit:Math.max(0, budget * 160 - amount)};
    }
    return {budget, next:80 - pity, now:state(credit), future:state(credit + extra)};
  }
  function line({pulls,deficit}) {
    return fmt(pulls) + ' 抽 · ' + (deficit ? '还差 ' + fmt(deficit) + ' 星声' : '已覆盖保底');
  }
  function draw(write=false) {
    const bad = fields.find(k => !get(k).validity.valid);
    const closed = end && end <= Date.now();
    put('for', name.value.trim() || '当期 UP 角色');
    put('until', end ? cn.format(end) + (closed ? ' 已结束 · 仅供回顾' : ' 截止 · 北京时间') : '按最坏情况计算');
    put('msg', '');
    if (bad) {
      put('msg', bad === 'p' ? '已垫抽数应为 0 至 79 的整数。' : '请输入 0 至 ' + fmt(+get(bad).max) + ' 的整数。');
      for (const k of ['have','of','caps','left','future']) put(k,'—');
      for (const k of ['now','soon']) get(k).style.strokeDashoffset = '100';
      return;
    }
    const values = fields.map(k => Number(get(k).value));
    const {budget,next,now,future} = solve(...values, guaranteed.checked);
    put('have',fmt(now.pulls));
    get('have').classList.toggle('tp-long', now.pulls >= 10000);
    put('of','保底预算 ' + budget + ' 抽');
    put('caps','距下一五星至多 ' + next + ' 抽 · ' + (guaranteed.checked ? '必为当期 UP' : '50% 为当期 UP'));
    put('left',line(now));
    put('future',closed ? '本期已结束' : line(future));
    const dash = a => String(Math.max(0, 100 - 100 * a.pulls / budget));
    get('now').style.strokeDashoffset = dash(now);
    get('soon').style.strokeDashoffset = dash(closed ? now : future);
    if (write && save.checked) {
      try {
        localStorage.setItem(storage, JSON.stringify({name:name.value,end,values,g:guaranteed.checked}));
      } catch {
        save.checked=false;
        put('msg','本机存储不可用，本次计算仍可正常使用。');
      }
    }
  }
  function forget() {
    try { localStorage.removeItem(storage); }
    catch { put('msg','无法访问本机存储，请检查浏览器设置。'); }
  }
  try {
    const state = JSON.parse(localStorage.getItem(storage));
    if (state && Array.isArray(state.values) && state.values.length === 4 &&
        state.values.every((n,i) => Number.isSafeInteger(n) && n >= 0 && n <= Number(get(fields[i]).max))) {
      target(state.name,state.end);
      fields.forEach((k,i) => {get(k).value = state.values[i];});
      guaranteed.checked = state.g === true;
      save.checked = true;
    }
  } catch { /* Storage is optional. */ }
  root.addEventListener('input', e => {
    if (e.target === name) { end=0; schedule(); }
    draw(true);
    if (e.target === save && !save.checked) forget();
  });
  get('clear').addEventListener('click', () => {
    target('',0);
    for (const k of fields) get(k).value = '';
    guaranteed.checked = save.checked = false;
    draw();
    forget();
  });
  window.addEventListener('tide:target', e => {
    if (!e.detail || typeof e.detail.name !== 'string') return;
    target(e.detail.name,e.detail.end);
    draw(true);
  });
  window.addEventListener('pageshow', () => draw());
  draw();
})();
