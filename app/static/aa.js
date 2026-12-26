(() => {
  const table = document.getElementById('totalBoard');
  if (!table) return;
  const tools = document.querySelector('.aa-tools');
  const input = tools.querySelector('input');
  const buttons = [...tools.querySelectorAll('[data-region-filter]')];
  const count = document.getElementById('aaCount');
  const empty = document.querySelector('.aa-empty');
  const compact = text => text.toLowerCase().replace(/[\s.\-_,]+/g,'');
  const aliases = {
    'google':'谷歌', 'openai':'ChatGPT', 'tencent':'腾讯 混元 Hunyuan',
    'alibaba':'阿里 通义 千问', 'z.ai':'智谱', 'kimi':'月之暗面',
    'inclusionai':'蚂蚁', 'stepfun':'阶跃星辰', 'xiaomi':'小米', 'deepseek':'深度求索',
    'minimax':'稀宇', 'spacexai':'xAI'
  };
  const rows = [...table.tBodies[0].rows].map(row => {
    const provider = row.querySelector('.aa-setting').textContent.split(' · ')[0].toLowerCase();
    return {row, key:compact(row.querySelector('th').textContent + ' ' + (aliases[provider] || ''))};
  });
  let region = 'all';
  function refresh() {
    const parts = input.value.trim().split(/\s+/).map(compact);
    let found = 0;
    for (const {row,key} of rows) {
      row.hidden = !(region === 'all' || region === row.dataset.region) || !parts.every(part => key.includes(part));
      if (!row.hidden) found++;
    }
    for (const button of buttons) {
      const match = button.dataset.regionFilter === region;
      button.classList.toggle('active',match);
      button.setAttribute('aria-pressed',String(match));
    }
    empty.hidden = found > 0;
    count.textContent = (found === rows.length ? '收录 ' : '显示 ') + found + ' 款模型';
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    region = button.dataset.regionFilter;
    refresh();
  }));
  input.addEventListener('input',refresh);
  empty.querySelector('button').addEventListener('click', () => {
    region = 'all';
    input.value = '';
    refresh();
    input.focus();
  });
  const zoom = document.querySelector('[data-scale-toggle]');
  if (zoom) {
    const ceiling = Number(table.dataset.ceiling);
    zoom.hidden = false;
    zoom.addEventListener('click', () => {
      const enabled = zoom.getAttribute('aria-pressed') !== 'true';
      const start = enabled ? Number(zoom.dataset.scaleToggle) : 0;
      zoom.setAttribute('aria-pressed',String(enabled));
      zoom.textContent = enabled ? '从 0 开始' : '放大分差';
      table.querySelector('[data-origin]').textContent = start;
      table.querySelectorAll('[data-score]').forEach(bar => {
        const ratio=(Number(bar.dataset.score)-start)/(ceiling-start);
        bar.style.setProperty('--ratio',String(Math.max(0,Math.min(1,ratio))));
      });
    });
  }
  tools.hidden = false;
  refresh();
  window.addEventListener('pageshow',refresh);
})();
