(() => {
  'use strict';
  const all = (selector, node = document) => [...node.querySelectorAll(selector)];
  const menus = all('.nav-group, .mobile-nav');
  function closeMenus(except) {
    menus.forEach(menu => { if (menu !== except) menu.open = false; });
  }
  menus.forEach(menu => {
    menu.addEventListener('toggle', () => { if (menu.open) closeMenus(menu); });
  });
  document.addEventListener('click', e => {
    closeMenus(menus.find(menu => menu.contains(e.target)));
  });
  document.addEventListener('focusin', e => {
    closeMenus(menus.find(menu => menu.contains(e.target)));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const current = menus.find(menu => menu.open);
      if (current) current.querySelector('summary').focus();
      closeMenus();
    }
  });

  const recentKey = 'wave_recent_searches';
  function recent() {
    try {
      const entries = JSON.parse(localStorage.getItem(recentKey) || '[]');
      return Array.isArray(entries) ? entries.filter(q => typeof q === 'string' && q.trim()).slice(0, 5) : [];
    } catch { return []; }
  }
  function populate(form) {
    const holder = (form.closest('dialog') || form).querySelector('[data-recent]');
    if (!holder) return;
    holder.replaceChildren();
    const entries = recent();
    if (!entries.length) return;
    const label = document.createElement('div');
    label.className = 'sp-title';
    label.textContent = '最近搜索';
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.textContent = '清除';
    clear.onclick = () => {
      try { localStorage.removeItem(recentKey); } catch {}
      holder.replaceChildren();
      form.elements.q.focus();
    };
    label.append(clear);
    holder.append(label);
    entries.forEach(text => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.onclick = () => { form.elements.q.value = text; form.requestSubmit(); };
      holder.append(button);
    });
  }
  all('form.search').forEach(form => {
    const input = form.elements.q;
    const popup = form.querySelector('.search-pop');
    form.addEventListener('submit', () => {
      const q = input.value.trim();
      if (!q) return;
      const values = [q, ...recent().filter(x => x !== q)].slice(0, 5);
      try { localStorage.setItem(recentKey, JSON.stringify(values)); } catch {}
    });
    if (!popup) return;
    function setOpen(open) {
      if (open && popup.hidden) populate(form);
      popup.hidden = !open;
      input.setAttribute('aria-expanded', String(open));
    }
    ['input', 'focus', 'click'].forEach(name => input.addEventListener(name, () => setOpen(!input.value)));
    form.addEventListener('keydown', e => {
      if (e.key === 'Escape') { input.focus(); setOpen(false); }
    });
    document.addEventListener('click', e => { if (!form.contains(e.target) && !e.target.closest('#openSearch')) setOpen(false); });
    document.addEventListener('focusin', e => { if (!form.contains(e.target)) setOpen(false); });
  });
  function showSearch() {
    closeMenus();
    const input = document.querySelector('#searchInput');
    if (input) {
      input.scrollIntoView({ block: 'center' });
      input.focus({ preventScroll: true });
    } else {
      const dialog = document.querySelector('#quickSearch');
      populate(dialog.querySelector('.search'));
      dialog.showModal();
    }
  }
  document.querySelector('#openSearch').addEventListener('click', e => {
    e.preventDefault();
    showSearch();
  });
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k' || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    showSearch();
  });
  all('[data-dialog]').forEach(button => {
    button.addEventListener('click', () => document.getElementById(button.dataset.dialog).showModal());
  });
  all('dialog').forEach(dialog => {
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
  });

  all('[data-tabs][data-target]').forEach(tabs => {
    const panel = document.querySelector(tabs.dataset.target);
    if (!panel) return;
    const buttons = all('[data-filter]', tabs);
    buttons.forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
      btn.addEventListener('click', () => {
        buttons.forEach(other => {
          other.classList.toggle('active', other === btn);
          other.setAttribute('aria-pressed', String(other === btn));
        });
        [...panel.children].forEach(child => {
          child.style.display = btn.dataset.filter === 'all' || child.dataset.tag === btn.dataset.filter ? '' : 'none';
        });
      });
    });
  });
  all('.region-tabs').forEach(group => {
    const buttons = all('button', group);
    buttons.forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
      btn.addEventListener('click', () => buttons.forEach(other => other.setAttribute('aria-pressed', String(other === btn))));
    });
  });
  const filters = document.getElementById('noticeFilters');
  if (filters) {
    const compact = matchMedia('(max-width: 800px)');
    const sizeFilters = () => { filters.open = !compact.matches || location.hash === '#filter-keyword'; };
    sizeFilters();
    compact.addEventListener('change', sizeFilters);
  }
  all('.term[data-tip]').forEach(term => {
    term.tabIndex = 0;
    term.title = term.dataset.tip;
  });
})();
