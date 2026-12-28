/* Выбор остаётся в браузере. Тарифы берём только из каталога. */
(() => {
  'use strict';
  if (window.ZSKIRentalReady) return;
  const phrase = 'Документ, удостоверяющий личность, или 15 000 ₽ наличными';
  const cashPerSet = 15000;
  const idsExpected = ['ski-set','ski','ski-boots','poles','sb-set','sb','sb-boots','kids-equipment','helmet','mask','gloves'];
  function valid(list) {
    return Array.isArray(list) && list.length===idsExpected.length && idsExpected.every(id=>list.filter(i=>i.id===id && typeof i.name==='string' && i.name && Number.isSafeInteger(i.price) && i.price>0).length===1);
  }
  function fromPriceRows() {
    return [...document.querySelectorAll('li[data-rental-item]')].map(row=>{
      const title=row.querySelector('.name'),price=row.querySelector('.price');
      if (!title || !price) return {};
      const raw=[...price.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('');
      const amount=raw.trim().replace(/ /g,' ').match(/^([0-9 ]+) ₽$/);
      return {id:row.dataset.rentalItem,name:[...title.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim(),price:amount?Number(amount[1].replace(/ /g,'')):NaN};
    });
  }
  const data = window.ZSKI;
  let items = data?.rental ? Object.values(data.rental).flatMap(group=>group.items) : [];
  if (!valid(items)) {
    items = fromPriceRows();
    if (!valid(items)) {
      try { items=JSON.parse(document.querySelector('#rental-tariffs-fallback')?.textContent || '[]'); } catch {items=[];}
    }
  }
  if (!valid(items)) {const message=document.querySelector('[data-calc-error]');if(message)message.hidden=false;return;}
  const phone = data?.phone || '+7 (991) 937-77-44';
  const $ = selector => document.querySelector(selector);
  const rub = n => n.toLocaleString('ru-RU') + '\u00a0₽';
  const daysLabel = n => n + (n === 1 ? ' день' : n < 5 ? ' дня' : ' дней');
  const validDays = n => Number.isInteger(n) && n >= 1 && n <= 14;
  // Store the latest draft in the current tab, not in repeated History API writes.
  // History keeps only an entry identifier. Each distinct visit has its own draft.
  const entryField = 'zskiRentalEntryV1';
  const savedEntry = history.state?.[entryField];
  let entry = typeof savedEntry === 'string' && /^[a-zA-Z0-9-]+$/.test(savedEntry)
    ? savedEntry : (globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  const slot = part => 'zski-rental-v1:' + entry + ':' + part;
  const recall = part => {
    try {
      if (savedEntry) return JSON.parse(sessionStorage.getItem(slot(part)) || 'null');
      // Migrate the preceding R5C history record once; never prefer it to the latest draft.
      return history.state?.[part] ?? null;
    } catch { return null; }
  };
  const remember = (part, value, url = location.href) => {
    try { sessionStorage.setItem(slot(part),JSON.stringify(value)); }
    catch { try { sessionStorage.removeItem(slot(part)); } catch {} }
    const target = new URL(url,location.href).href;
    // Do not call replaceState for every quantity/day/choice change.
    if (history.state?.[entryField] === entry && target === location.href) return;
    try {
      const state = {...history.state,[entryField]:entry};
      delete state.rental; delete state.selection;
      history.replaceState(state,'',target);
    } catch {}
  };
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const pair = (title, price) => {
    const row = el('li');
    row.append(el('span',title),el('b',rub(price)));
    return row;
  };
  function offer({type, level, days}) {
    if (!validDays(days)) return null;
    if (type === 'kids' && level === '') return ['kids-equipment'];
    if (!['ski','snowboard'].includes(type) || !['new','mid','pro'].includes(level)) return null;
    const ids = [type === 'ski' ? 'ski-set' : 'sb-set','helmet'];
    if (level === 'new') ids.push('mask');
    if (level !== 'pro') ids.push('gloves');
    return ids;
  }
  function quiz(root) {
    const result = $('.quiz-result');
    const long = $('#long-stay');
    const links = document.querySelectorAll('a[href="prices.html#calc"]');
    function updateLinks(href) {links.forEach(link => {link.href = href;});}
    let answer = {};
    function step(n, focus = true) {
      root.querySelectorAll('.quiz-step').forEach(s => s.hidden = Number(s.dataset.step) !== n);
      result.hidden = n !== 4;
      $('.quiz-progress i').style.width = (n - 1) * 100 / 3 + '%';
      if (focus) {
        const target = n === 4 ? $('.res-title') : root.querySelector('.quiz-step:not([hidden]) button');
        if (n === 4) target.tabIndex = -1;
        target.focus({preventScroll:true});
        const rect = root.getBoundingClientRect();
        if (rect.top < 80 || rect.bottom > innerHeight - 80) root.scrollIntoView({block:'start'});
      }
    }
    function build(focus = true) {
      const ids = offer(answer);
      if (!ids) return step(1,focus);
      const list = $('.res-list'), child = answer.type === 'kids';
      const selected = ids.map(id => items.find(i => i.id === id));
      const perDay = selected.reduce((n,i) => n + i.price,0);
      const cost = perDay * answer.days;
      $('.res-title').textContent = selected[0].name + (child ? '' : ' и защита');
      list.replaceChildren(...selected.map(i => pair(i.name,i.price)));
      if(!child) list.append(el('li','Шлем, маска и перчатки — платные аксессуары. Их можно убрать в калькуляторе.', 'tip'));
      if(!child) list.append(el('li',phrase,'tip'));
      const total = $('.res-total');
      total.replaceChildren(el('small',rub(perDay)+' в день · '+daysLabel(answer.days)),el('div',rub(cost)));

      // Фрагмент не уходит на сервер. Цены из ссылки не принимаем.
      updateLinks('prices.html#calc=' + [answer.type,answer.level,answer.days].join(','));
      remember('selection',answer);
      step(4,focus);
    }
    root.addEventListener('click',event => {
      if (event.target.closest('.quiz-again')) {
        answer = {}; updateLinks('prices.html#calc'); long.value = '3'; remember('selection', null); step(1); return;
      }
      const b = event.target.closest('button[data-k]');
      if (!b || b.closest('.quiz-step').hidden) return;
      const value = b.dataset.v;
      if (b.dataset.k === 'type') {
        answer = {type:value,level:''}; step(value === 'kids' ? 3 : 2);
      } else if (b.dataset.k === 'level') {
        answer.level = value; step(3);
      } else {
        answer.days = Number(value === 'custom' ? long.value : value); build();
      }
    });
    const savedSelection = recall('selection');
    if (savedSelection && offer(savedSelection)) {
      answer = savedSelection; build(false);
    } else step(1,false);
  }

  function calculator(root) {
    const range = $('#days'), list = $('.calc-items'), lines = $('[data-lines]');
    const budget = $('.budget'), mobile = $('[data-mobile-total]');
    const copy = $('[data-copy]'), status = $('[data-copy-result]'), fallback = root.querySelector('textarea');
    const qty = Object.fromEntries(items.map(i => [i.id,0]));
    const outputs = new Map();
    const preset = /^#calc=(ski|snowboard|kids),(new|mid|pro|),([1-9]|1[0-4])$/.exec(location.hash);
    const choice = preset && {type:preset[1],level:preset[2],days:Number(preset[3])};
    const ids = choice && offer(choice);
    let days = 1, description = '', depositMode = '';
    const depositChoices = $('[data-deposit-options]'), depositDetail = $('[data-deposit-detail]');
    const saved = recall('rental');
    const restored = saved && validDays(saved.days);
    if (restored) {
      days = saved.days;
      depositMode = ['document','cash'].includes(saved.depositMode) ? saved.depositMode : '';
      for (const i of items) {
        const n = saved.qty?.[i.id];
        if (Number.isInteger(n) && n >= 0 && n <= 10) qty[i.id] = n;
      }
    } else if (ids) {
      days = choice.days;
      for (const id of ids) qty[id] = 1;
    }
    const share = el('button','Поделиться','btn btn-ghost btn-sm');
    share.type = 'button';
    if (navigator.share) copy.after(share);
    share.addEventListener('click', async () => {
      try { await navigator.share({text:description}); }
      catch (e) { if (e.name !== 'AbortError') status.textContent='Скопируйте расчёт для отправки.'; }
    });
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(description);
        status.textContent = 'Расчёт скопирован. Его можно вставить в сообщение.';
      } catch {
        fallback.hidden = false; fallback.value = description;
        fallback.focus(); fallback.select(); status.textContent = 'Скопируйте выделенный текст.';
      }
    });
    for (const item of items) {
      const row = el('div',undefined,'calc-item'), label = el('div'), controls = el('div',undefined,'qty');
      row.dataset.id = item.id;
      label.append(el('div',item.name,'name'),el('div',rub(item.price)+' / день','note muted'));

      const output = el('output'); outputs.set(item.id, output);
      const change = delta => {
        const b = el('button',delta > 0 ? '+' : '−');
        b.type = 'button'; b.dataset.d = delta;
        b.setAttribute('aria-label',(delta > 0 ? 'Добавить: ' : 'Убрать: ') + item.name);
        b.addEventListener('click',() => {
          qty[item.id] = Math.min(10,Math.max(0,qty[item.id]+delta)); update();
        });
        return b;
      };
      controls.append(change(-1),output,change(1)); row.append(label,controls); list.append(row);
    }
    function update(){
      const summary = [], basket = [];
      let sum = 0;
      for (const i of items) {
        const n = qty[i.id], output = outputs.get(i.id);
        output.value = String(n);
        output.previousElementSibling.disabled = !n;
        output.nextElementSibling.disabled = n === 10;
        if (!n) continue;
        const price = days * n * i.price;
        sum += price; basket.push(pair(i.name+' × '+n,price));
        summary.push(i.name+' × '+n+' — '+rub(price));
      }
      lines.replaceChildren(...basket);
      if(!sum) lines.append(el('li','Добавьте снаряжение для расчёта.'));
      $('[data-total]').textContent = rub(sum);
      range.value = days;
      range.setAttribute('aria-valuetext',daysLabel(days));
      $('[data-days]').textContent = daysLabel(days);
      const sets = qty['ski-set'] + qty['sb-set'];
      budget.hidden = !sets;
      depositChoices.hidden = !sets;
      if (!sets) depositMode='';
      for (const radio of depositChoices.querySelectorAll('input')) radio.checked = radio.value === depositMode;
      depositDetail.textContent = depositMode==='cash' && sets ? 'Денежный залог за комплекты — '+rub(sets * cashPerSet)+' ('+sets+' × '+rub(cashPerSet)+')' : '';
      if (sum) {
        summary.push('Прокат — '+rub(sum));
        if (sets && depositMode==='document') summary.push('Способ залога: документ.');
        if (sets && depositMode==='cash') summary.push('Способ залога: наличные. '+depositDetail.textContent);
      }
      mobile.href = sum ? '#summary' : '#calc';
      mobile.textContent = sum ? 'Прокат '+rub(sum) : 'Рассчитать';
      description = ['ZSKI · '+daysLabel(days),...summary,'Расчёт предварительный. Наличие и условия — '+phone].join('\n');
      copy.disabled = share.disabled = !sum;
      fallback.hidden = true; fallback.value='';status.textContent = '';
      remember('rental',{qty,days,depositMode},location.hash.startsWith('#calc=') ? '#calc' : location.href);
    }
    depositChoices.addEventListener('change',event=>{if (['document','cash'].includes(event.target.value)) {depositMode=event.target.value;update();}});
    range.addEventListener('input',() => {days = Number(range.value);update();});
    $('[data-reset]').addEventListener('click', () => {
      for(const i of items) qty[i.id]=0;
      days=1;depositMode='';update();$('#calc').scrollIntoView();
    });
    // Use the same history entry for both calculator anchors.
    for (const link of [mobile,document.querySelector('[data-edit]')]) {
      link.addEventListener('click',event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        remember('rental',{qty,days,depositMode},link.hash);
        $(link.hash).scrollIntoView();
      });
    }
    root.hidden=false; update();
    if (ids && !restored) {
      const target = matchMedia('(max-width:959px)').matches ? '#summary' : '#calc';
      remember('rental',{qty,days,depositMode},target);
      requestAnimationFrame(() => $(target).scrollIntoView({behavior:'instant'}));
    }
    window.addEventListener('pageshow',()=>{range.value=days;});
  }
  if ($('[data-quiz]')) quiz($('[data-quiz]'));
  if ($('[data-calc]')) calculator($('[data-calc]'));
  window.ZSKIRentalReady = true;
})();
