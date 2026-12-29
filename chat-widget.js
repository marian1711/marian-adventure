/* Marian Adventure Tours: website chat assistant (Ukrainian / English only)
   Talks to /api/chat (Netlify Function). If the AI is not set up or fails,
   it answers common questions from the built-in FAQ below. */
(function () {
  'use strict';
  if (window.__matChat) return;
  window.__matChat = true;

  var API = '/api/chat';
  var STORE = 'matChatHistory';
  var PHONE = '+1 (825) 989-1322';
  var EMAIL = 'marianadventuretours@gmail.com';
  var WA = 'https://wa.me/18259891322';
  var TG = 'https://t.me/+18259891322';

  function lang() { return document.body.classList.contains('ua-mode') ? 'ua' : 'en'; }

  var T = {
    en: {
      title: 'Marian Adventure Tours', sub: 'Assistant · usually replies instantly',
      hello: 'Hi! I can help with our Canadian Rockies tours: prices, pickup cities, what is included and how to book. What would you like to know?',
      ph: 'Type your question…', send: 'Send', open: 'Ask a question', close: 'Close',
      chips: ['Tour prices', 'Pickup cities', 'How to book', 'Private tour'],
      note: 'AI assistant, answers may contain mistakes. To book, message us:',
      typing: 'Typing…', busy: 'Too many messages. Please wait a few minutes or message us on WhatsApp.',
      fail: 'Sorry, I could not answer right now. Please message us on WhatsApp or Telegram at ' + PHONE + ' or email ' + EMAIL + '.',
      refused: 'Sorry, I can\'t help with that here. For anything about our tours, write to us at ' + PHONE + ' (WhatsApp/Telegram) or ' + EMAIL + '.',
      clear: 'New chat'
    },
    ua: {
      title: 'Marian Adventure Tours', sub: 'Помічник · відповідає одразу',
      hello: 'Вітаю! Допоможу з турами Канадськими Скелястими горами: ціни, міста забору, що включено і як забронювати. Що вас цікавить?',
      ph: 'Напишіть запитання…', send: 'Надіслати', open: 'Поставити запитання', close: 'Закрити',
      chips: ['Ціни на тури', 'Звідки забір', 'Як забронювати', 'Приватний тур'],
      note: 'ШІ-помічник, можливі неточності. Для бронювання пишіть нам:',
      typing: 'Пише…', busy: 'Забагато повідомлень. Зачекайте кілька хвилин або напишіть нам у WhatsApp.',
      fail: 'Вибачте, зараз не вдалося відповісти. Напишіть нам у WhatsApp чи Telegram ' + PHONE + ' або на ' + EMAIL + '.',
      refused: 'Вибачте, з цим я тут не допоможу. З питань турів пишіть нам ' + PHONE + ' (WhatsApp/Telegram) або на ' + EMAIL + '.',
      clear: 'Новий чат'
    }
  };

  /* ---------- Built-in FAQ (used only when the AI is unavailable) ---------- */
  var FAQ = [
    { k: ['cancel', 'refund', 'скасув', 'поверн', 'відмін'],
      en: 'Free cancellation up to 72 hours (3 days) before the tour, with a full refund. Later cancellations and no-shows are not refunded. If we cancel because of weather or a road closure, you get a full refund or a new date. Full terms: marianadventuretours.com/terms.html',
      ua: 'Безкоштовне скасування не пізніше ніж за 72 години (3 дні) до туру, з поверненням усіх коштів. Пізніше скасування й неявка без повернення коштів. Якщо тур скасовуємо ми через погоду чи закриту дорогу, ви отримуєте повне повернення коштів або нову дату. Усі умови: marianadventuretours.com/terms.html' },
    { k: ['child', 'kid', 'діт', 'дитин', 'car seat', 'booster', 'автокрісл', 'бустер'],
      en: 'Children under 14 get 10% off on group tours. Children under 12 need their own car seat or booster; we do not provide them.',
      ua: 'Діти до 14 років мають знижку 10% на групових турах. Дітям до 12 років потрібне власне автокрісло чи бустер, ми їх не надаємо.' },
    { k: ['price', 'cost', 'how much', 'ціна', 'ціни', 'вартість', 'скільки', 'коштує'],
      en: 'Prices per person (CAD):\nMoraine Lake & Lake Louise Day Tour: Banff 129, Canmore 149, Calgary 159.\nWaterton Lakes Day Tour: Calgary 159.\nJasper Wilderness: private tour, price on request.\nPrivate tour: from 999 for the whole van (up to 14 guests).',
      ua: 'Ціни з особи (CAD):\nMoraine Lake & Lake Louise Day Tour: Банф 129, Кенмор 149, Калгарі 159.\nWaterton Lakes Day Tour: Калгарі 159.\nJasper Wilderness: приватний тур, ціна за запитом.\nПриватний тур: від 999 за весь ван (до 14 гостей).' },
    { k: ['pickup', 'pick up', 'from where', 'hotel', 'забір', 'забирає', 'звідки', 'готел', 'відправлен'],
      en: 'We pick up in Calgary, Canmore and Banff, including hotel pickup. Moraine Lake & Lake Louise Day Tour leaves from all three. Waterton tours and the private Jasper tour leave from Calgary.',
      ua: 'Забираємо в Калгарі, Кенморі та Банфі, зокрема з готелю. Moraine Lake & Lake Louise Day Tour — з усіх трьох міст. Тур у Вотертон і приватний тур у Джаспер — з Калгарі.' },
    { k: ['book', 'reserv', 'брон', 'замов'],
      en: 'To book, fill in the form on the tour page and send it via WhatsApp, Telegram or email, or write to us directly at ' + PHONE + '. We confirm every booking personally.',
      ua: 'Щоб забронювати, заповніть форму на сторінці туру і надішліть її через WhatsApp, Telegram чи email, або напишіть нам напряму ' + PHONE + '. Кожне бронювання ми підтверджуємо особисто.' },
    { k: ['private', 'family', 'приват', 'сімей', 'родин', 'індивідуал'],
      en: 'Private family tours: your dates, route and pace, any day of the week. From 999 CAD for the whole van (up to 14 guests). Ask for a quote on the Private Tours page or by WhatsApp.',
      ua: 'Приватні сімейні тури: ваші дати, маршрут і темп, у будь-який день. Від 999 CAD за весь ван (до 14 гостей). Запит вартості — на сторінці «Приватні тури» або у WhatsApp.' },
    { k: ['moraine', 'морейн', 'date', 'when', '2027', 'season', 'дата', 'дати', 'коли', 'сезон', 'winter', 'зим'],
      en: 'Moraine Lake Road is closed until June 1, 2027. Moraine Lake & Lake Louise Day Tour runs every day from June 1 to October 11, 2027, and you can book it online on our Book page. Other 2027 dates are not published yet: subscribe on our website to get a 15% early-booking discount. Winter tours (Abraham Lake and more) are coming soon.',
      ua: 'Дорога до озера Морейн закрита до 1 червня 2027 року. Moraine Lake & Lake Louise Day Tour їде щодня з 1 червня до 11 жовтня 2027, його можна забронювати онлайн на сторінці бронювання. Інші дати на 2027 рік ще не опубліковані: підпишіться на сайті й отримайте знижку 15% на раннє бронювання. Незабаром — зимові тури (озеро Абрахам та інші).' },
    { k: ['include', 'включ', 'входить', 'park pass', 'вхід', 'meal', 'їжа', 'харчуван'],
      en: 'All tours include transport in a Mercedes Sprinter, a local guide, water, Starlink WiFi and hotel pickup. Meals are not included. The national park pass is included only on Moraine Lake & Lake Louise Day Tour.',
      ua: 'У всіх турах: транспорт Mercedes Sprinter, місцевий гід, вода, Starlink WiFi і забір з готелю. Харчування не включено. Вхід у національний парк включено лише в Moraine Lake & Lake Louise Day Tour.' }
  ];
  function faqAnswer(q) {
    var s = q.toLowerCase();
    for (var i = 0; i < FAQ.length; i++) {
      for (var j = 0; j < FAQ[i].k.length; j++) {
        if (s.indexOf(FAQ[i].k[j]) !== -1) return FAQ[i][lang()];
      }
    }
    return T[lang()].fail;
  }

  /* ---------- Styles ---------- */
  var css = '' +
    '#matChatBtn{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:180;width:58px;height:58px;border-radius:50%;border:0;cursor:pointer;background:linear-gradient(135deg,#c9a84c,#e8c96a);color:#111f16;box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:26px;display:flex;align-items:center;justify-content:center;transition:transform .2s}' +
    '#matChatBtn:hover{transform:scale(1.06)}' +
    '#matChat{position:fixed;right:18px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:181;width:370px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 110px);background:#f4efe6;border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.4);display:none;flex-direction:column;overflow:hidden;font-family:\'Jost\',system-ui,sans-serif;color:#111f16}' +
    '#matChat.open{display:flex}' +
    '#matChat .mc-head{background:linear-gradient(135deg,#111f16,#182c1e);color:#f4efe6;padding:14px 16px;display:flex;align-items:center;gap:10px}' +
    '#matChat .mc-head b{display:block;font-family:\'Cormorant Garamond\',serif;font-size:1.15rem;color:#e8c96a;font-weight:600}' +
    '#matChat .mc-head small{opacity:.75;font-size:.75rem}' +
    '#matChat .mc-head .mc-x,#matChat .mc-head .mc-new{margin-left:auto;background:none;border:0;color:#f4efe6;font-size:20px;cursor:pointer;padding:4px 6px}' +
    '#matChat .mc-head .mc-new{margin-left:auto;font-size:.72rem;border:1px solid rgba(244,239,230,.35);border-radius:12px;padding:4px 9px}' +
    '#matChat .mc-head .mc-new+.mc-x{margin-left:4px}' +
    '#matChat .mc-body{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:9px}' +
    '#matChat .mc-msg{max-width:86%;padding:9px 12px;border-radius:14px;font-size:.92rem;line-height:1.45;white-space:pre-wrap;word-wrap:break-word}' +
    '#matChat .mc-bot{background:#fff;align-self:flex-start;border-bottom-left-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,.08)}' +
    '#matChat .mc-user{background:#182c1e;color:#f4efe6;align-self:flex-end;border-bottom-right-radius:4px}' +
    '#matChat .mc-msg a{color:#8a6d1f;text-decoration:underline}' +
    '#matChat .mc-user a{color:#e8c96a}' +
    '#matChat .mc-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px}' +
    '#matChat .mc-chips button{background:#fff;border:1px solid #c9a84c;color:#111f16;border-radius:16px;padding:5px 11px;font-size:.8rem;cursor:pointer;font-family:inherit}' +
    '#matChat .mc-chips button:hover{background:#e8c96a}' +
    '#matChat form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid rgba(17,31,22,.12);background:#fff}' +
    '#matChat input{flex:1;border:1px solid rgba(17,31,22,.2);border-radius:20px;padding:9px 14px;font-size:16px;font-family:inherit;outline:none;min-width:0}' +
    '#matChat input:focus{border-color:#c9a84c}' +
    '#matChat form button{background:#c9a84c;border:0;border-radius:20px;padding:0 14px;font-weight:600;cursor:pointer;color:#111f16;font-family:inherit}' +
    '#matChat form button:disabled{opacity:.5;cursor:default}' +
    '#matChat .mc-note{font-size:.7rem;color:#555;padding:6px 14px 10px;background:#fff;line-height:1.4}' +
    '#matChat .mc-note a{color:#182c1e;font-weight:600;margin-right:8px}' +
    '@media(max-width:520px){#matChat{right:0;left:0;bottom:0;width:100%;max-width:100%;height:85vh;max-height:85vh;border-radius:18px 18px 0 0}}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- Markup ---------- */
  var btn = document.createElement('button');
  btn.id = 'matChatBtn';
  btn.type = 'button';
  btn.textContent = '💬';

  var box = document.createElement('div');
  box.id = 'matChat';
  box.setAttribute('role', 'dialog');
  box.innerHTML =
    '<div class="mc-head"><div><b class="mc-t"></b><small class="mc-s"></small></div>' +
    '<button type="button" class="mc-new"></button><button type="button" class="mc-x">✕</button></div>' +
    '<div class="mc-body" aria-live="polite"></div>' +
    '<div class="mc-chips"></div>' +
    '<form><input type="text" maxlength="800" autocomplete="off"><button type="submit"></button></form>' +
    '<div class="mc-note"><span class="mc-n"></span><br>' +
    '<a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a>' +
    '<a href="' + TG + '" target="_blank" rel="noopener">Telegram</a>' +
    '<a href="mailto:' + EMAIL + '">Email</a></div>';

  document.body.appendChild(btn);
  document.body.appendChild(box);

  var body = box.querySelector('.mc-body');
  var chips = box.querySelector('.mc-chips');
  var form = box.querySelector('form');
  var input = box.querySelector('input');
  var sendBtn = form.querySelector('button');
  var busy = false;

  var history = [];
  try { history = JSON.parse(sessionStorage.getItem(STORE) || '[]') || []; } catch (e) { history = []; }
  function save() { try { sessionStorage.setItem(STORE, JSON.stringify(history.slice(-20))); } catch (e) {} }

  /* Turn plain text into safe text with clickable links. */
  function fill(el, text) {
    el.textContent = '';
    var re = /(https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+\.[\w.]+)/g;
    var last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
      var raw = m[0].replace(/[.,!?]+$/, '');
      var a = document.createElement('a');
      a.textContent = raw;
      if (raw.indexOf('@') !== -1 && raw.indexOf('http') !== 0) { a.href = 'mailto:' + raw; }
      else { a.href = raw; a.target = '_blank'; a.rel = 'noopener'; }
      el.appendChild(a);
      last = m.index + raw.length;
      re.lastIndex = last;
    }
    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
  }

  function bubble(role, text) {
    var d = document.createElement('div');
    d.className = 'mc-msg ' + (role === 'user' ? 'mc-user' : 'mc-bot');
    fill(d, text);
    body.appendChild(d);
    body.scrollTop = body.scrollHeight;
    return d;
  }

  function render() {
    var t = T[lang()];
    box.querySelector('.mc-t').textContent = t.title;
    box.querySelector('.mc-s').textContent = t.sub;
    box.querySelector('.mc-n').textContent = t.note;
    box.querySelector('.mc-new').textContent = t.clear;
    box.querySelector('.mc-x').setAttribute('aria-label', t.close);
    btn.setAttribute('aria-label', t.open);
    btn.title = t.open;
    input.placeholder = t.ph;
    sendBtn.textContent = t.send;
    body.textContent = '';
    bubble('assistant', t.hello);
    history.forEach(function (m) { bubble(m.role, m.content); });
    chips.textContent = '';
    if (!history.length) {
      t.chips.forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = c;
        b.onclick = function () { ask(c); };
        chips.appendChild(b);
      });
    }
  }

  function setBusy(v) { busy = v; sendBtn.disabled = v; input.disabled = v; }

  function ask(q) {
    q = (q || '').trim();
    if (!q || busy) return;
    chips.textContent = '';
    history.push({ role: 'user', content: q.slice(0, 800) });
    save();
    bubble('user', q);
    input.value = '';
    setBusy(true);
    var out = bubble('assistant', T[lang()].typing);
    var text = '';

    function fallback() { var a = faqAnswer(q); finish(a, a !== T[lang()].fail); }
    function finish(answer, keep) {
      fill(out, answer);
      if (keep) { history.push({ role: 'assistant', content: answer }); }
      else { history.pop(); }
      save();
      setBusy(false);
      body.scrollTop = body.scrollHeight;
      input.focus();
    }

    fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: history, lang: lang() })
    }).then(function (res) {
      if (res.status === 429) { finish(T[lang()].busy, false); return; }
      if (!res.ok || !res.body) { fallback(); return; }
      var reader = res.body.getReader();
      var dec = new TextDecoder();
      var buf = '';
      var ended = false;
      function pump() {
        return reader.read().then(function (r) {
          if (r.value) buf += dec.decode(r.value, { stream: true });
          var lines = buf.split('\n');
          buf = lines.pop();
          lines.forEach(function (line) {
            if (!line.trim() || ended) return;
            var ev;
            try { ev = JSON.parse(line); } catch (e) { return; }
            if (ev.t) { text += ev.t; fill(out, text); body.scrollTop = body.scrollHeight; }
            if (ev.error) { ended = true; if (text) finish(text, true); else fallback(); }
            if (ev.done) {
              ended = true;
              if (ev.refused) finish(T[lang()].refused, false);
              else finish(text || T[lang()].fail, !!text);
            }
          });
          if (r.done) { if (!ended) { if (text) finish(text, true); else fallback(); } return; }
          return pump();
        });
      }
      return pump();
    }).catch(function () {
      if (text) finish(text, true); else fallback();
    });
  }

  btn.onclick = function () {
    var open = box.classList.toggle('open');
    if (open) { body.scrollTop = body.scrollHeight; setTimeout(function () { input.focus(); }, 50); }
  };
  box.querySelector('.mc-x').onclick = function () { box.classList.remove('open'); };
  box.querySelector('.mc-new').onclick = function () { if (busy) return; history = []; save(); render(); };
  form.onsubmit = function (e) { e.preventDefault(); ask(input.value); };

  var shownLang = lang();
  render();
  new MutationObserver(function () {
    if (busy || lang() === shownLang) return;
    shownLang = lang();
    render();
  })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
