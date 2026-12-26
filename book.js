/* Online booking page (book.html): tour → pickup city → date → guests → Stripe payment.
   Tours, prices, dates and free seats come from /api/booking/availability
   (settings in netlify/lib/booking.mjs). The server re-checks the price and seats. */
(function () {
  var LOOK = {
    banff: { img: 'img/hero.jpg', en: 'Moraine Lake · Lake Louise · Banff', ua: 'Морейн · Лейк Луїз · Банф', days: { en: 'Daily', ua: 'Щодня' } },
    jasper: { img: 'img/pyramid.jpg', en: 'Maligne · Athabasca Falls · Pyramid', ua: 'Малайн · Атабаска · Пірамід', days: { en: 'Sundays', ua: 'Щонеділі' } },
    waterton: { img: 'img/waterton-prince-of-wales.jpg', en: 'Waterton Lakes · Red Rock Canyon', ua: 'Вотертон · Ред Рок Каньйон', days: { en: 'Selected dates', ua: 'Окремі дати' } }
  };
  var MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MONTHS_UA = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  var MONTHS_UA_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  var DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DOW_UA = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  var WA = 'https://wa.me/18259891322';

  var data = null, preview = false;
  var st = { tour: null, city: null, point: null, date: null, guests: 2, children: 0, month: null };
  var $ = function (id) { return document.getElementById(id); };
  function both(en, ua) { return '<span class="en">' + en + '</span><span class="ua">' + ua + '</span>'; }
  function ua() { return document.body.classList.contains('ua-mode'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function d(iso) { return new Date(iso + 'T12:00:00'); }
  function niceDate(iso) {
    var x = d(iso);
    return both(DOW_EN[x.getDay()] + ', ' + MONTHS_EN[x.getMonth()].slice(0, 3) + ' ' + x.getDate() + ', ' + x.getFullYear(),
      DOW_UA[x.getDay()] + ', ' + x.getDate() + ' ' + MONTHS_UA_GEN[x.getMonth()] + ' ' + x.getFullYear());
  }

  window.setLang = function (l) {
    document.body.classList.toggle('ua-mode', l === 'ua');
    document.documentElement.lang = l === 'ua' ? 'uk' : 'en';
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.classList.toggle('active', b.dataset.lang === l); });
    try { localStorage.setItem('mat_lang', l); } catch (e) {}
  };

  function message(html) { var m = $('msg'); if (html) { m.innerHTML = html; m.hidden = false; } else m.hidden = true; }

  function tour() { return data && st.tour ? data.tours[st.tour] : null; }
  function left(date) { return (data.left[st.tour] || {})[date] || 0; }

  // ── Step 1: tours ──
  function renderTours() {
    $('tours').innerHTML = Object.keys(data.tours).map(function (id) {
      var t = data.tours[id], l = LOOK[id] || { img: 'img/hero.jpg', en: '', ua: '', days: { en: '', ua: '' } };
      var min = Math.min.apply(null, Object.keys(t.prices).map(function (c) { return t.prices[c]; }));
      return '<button type="button" class="tcard" data-tour="' + id + '" aria-pressed="' + (st.tour === id) + '">' +
        '<span class="ph" style="background-image:url(' + l.img + ')"></span><span class="tx"><b>' + esc(t.name) + '</b>' +
        '<small>' + both(l.en, l.ua) + '</small><br><small>' + both(l.days.en + ' · from $' + min, l.days.ua + ' · від $' + min) + '</small></span></button>';
    }).join('') +
      '<a class="tcard" href="private-tours.html"><span class="ph" style="background-image:url(img/peyto.jpg)"></span><span class="tx"><b>' +
      both('Private tour', 'Приватний тур') + '</b><small>' + both('Whole van, any day · from $999', 'Весь ван, будь-який день · від $999') + '</small><br><small>' +
      both('Booked by message →', 'Бронювання через повідомлення →') + '</small></span></a>';
    $('tours').querySelectorAll('[data-tour]').forEach(function (b) {
      b.addEventListener('click', function () { selectTour(b.dataset.tour); });
    });
  }
  function selectTour(id) {
    if (!data.tours[id]) return;
    st.tour = id;
    var t = tour();
    if (!t.prices[st.city]) st.city = t.prices.Calgary ? 'Calgary' : Object.keys(t.prices)[0];
    if (st.date && left(st.date) < 1) st.date = null;
    if (st.date && t.dates.indexOf(st.date) < 0) st.date = null;
    st.month = null;
    renderAll();
  }

  // ── Step 2: cities ──
  function renderCities() {
    var t = tour();
    if (!t) { $('cities').innerHTML = '<p class="hint">' + both('Pick a tour first.', 'Спершу виберіть тур.') + '</p>'; return; }
    $('cities').innerHTML = Object.keys(t.prices).map(function (c) {
      return '<button type="button" class="chip" data-city="' + esc(c) + '" aria-pressed="' + (st.city === c) + '">' + esc(c) +
        '<span class="p">$' + t.prices[c] + '</span></button>';
    }).join('');
    $('cities').querySelectorAll('[data-city]').forEach(function (b) {
      b.addEventListener('click', function () { st.city = b.dataset.city; st.point = null; renderAll(); });
    });
    renderPoints();
  }

  // Pickup and drop-off points of the chosen city
  function points() { return (data && data.pickupPoints && data.pickupPoints[st.city]) || []; }
  function point() {
    var list = points();
    for (var i = 0; i < list.length; i++) if (list[i].id === st.point) return list[i];
    return null;
  }
  function timeText(p) { return p.time ? esc(p.time) : both('time by email', 'час на пошту'); }
  function renderPoints() {
    var list = points(), box = $('points');
    if (!list.length) { box.innerHTML = ''; st.point = null; return; }
    if (!point()) st.point = list[0].id;
    box.innerHTML = list.map(function (p) {
      return '<div class="point" role="button" tabindex="0" data-point="' + esc(p.id) + '" aria-pressed="' + (st.point === p.id) + '">' +
        '<span class="tm">' + (p.time ? esc(p.time) : '—') + '</span><span class="nm">' + esc(p.name) +
        (p.time ? '' : '<small>' + both('We email the exact time before the tour', 'Точний час надішлемо на пошту перед туром') + '</small>') + '</span>' +
        '<a href="' + esc(p.map) + '" target="_blank" rel="noopener">' + both('Google Maps', 'Google Maps') + ' ↗</a></div>';
    }).join('');
    box.querySelectorAll('[data-point]').forEach(function (b) {
      var pick = function (e) { if (e.target.closest('a')) return; st.point = b.dataset.point; renderAll(); };
      b.addEventListener('click', pick);
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
    });
  }

  // ── Step 3: calendar ──
  function monthKey(iso) { return iso.slice(0, 7); }
  function renderCalendar() {
    var box = $('calendar'), t = tour();
    if (!t) { box.innerHTML = '<p class="hint">' + both('Pick a tour first.', 'Спершу виберіть тур.') + '</p>'; return; }
    if (!t.dates.length) {
      box.innerHTML = '<div class="empty">' + both(
        'Online dates for ' + esc(t.name) + ' are not open yet. Write to us on <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a> and we will find a date for you.',
        'Онлайн-дати для ' + esc(t.name) + ' ще не відкриті. Напишіть нам у <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a>, і ми підберемо дату.') + '</div>';
      return;
    }
    var months = [];
    t.dates.forEach(function (x) { var k = monthKey(x); if (months.indexOf(k) < 0) months.push(k); });
    if (!st.month || months.indexOf(st.month) < 0) {
      st.month = st.date ? monthKey(st.date) : null;
      if (months.indexOf(st.month) < 0) {
        st.month = months[0];
        for (var i = 0; i < months.length; i++) {
          if (t.dates.some(function (x) { return monthKey(x) === months[i] && left(x) > 0; })) { st.month = months[i]; break; }
        }
      }
    }
    var mi = months.indexOf(st.month);
    var y = +st.month.slice(0, 4), m = +st.month.slice(5, 7) - 1;
    var first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
    var set = {}; t.dates.forEach(function (x) { set[x] = true; });
    var html = '<div class="cal-top"><button type="button" class="cal-nav" id="calPrev" aria-label="Previous month"' + (mi <= 0 ? ' disabled' : '') + '>‹</button>' +
      '<h3>' + both(MONTHS_EN[m] + ' ' + y, MONTHS_UA[m] + ' ' + y) + '</h3>' +
      '<button type="button" class="cal-nav" id="calNext" aria-label="Next month"' + (mi >= months.length - 1 ? ' disabled' : '') + '>›</button></div><div class="cal">';
    for (var w = 0; w < 7; w++) html += '<div class="dow">' + both(DOW_EN[w], DOW_UA[w]) + '</div>';
    for (var b = 0; b < first.getDay(); b++) html += '<div></div>';
    for (var day = 1; day <= days; day++) {
      var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      if (!set[iso]) { html += '<div class="day">' + day + '</div>'; continue; }
      var n = left(iso);
      if (n < 1) { html += '<div class="day full" title="Sold out">' + day + '<small>' + both('Full', 'Немає') + '</small></div>'; continue; }
      var cls = 'day on' + (n <= 4 ? ' low' : '') + (st.date === iso ? ' sel' : '');
      html += '<button type="button" class="' + cls + '" data-date="' + iso + '" aria-pressed="' + (st.date === iso) + '" aria-label="' + iso + ', ' + n + ' seats left">' + day +
        '<small>' + both(n + (n === 1 ? ' seat' : ' seats'), n + ' місць') + '</small></button>';
    }
    html += '</div><div class="legend"><span><i style="border:1px solid var(--gold);background:rgba(201,168,76,.1)"></i>' + both('Free seats', 'Є місця') + '</span>' +
      '<span><i style="background:var(--warn)"></i>' + both('Last seats', 'Останні місця') + '</span>' +
      '<span><i style="background:rgba(244,239,230,.15)"></i>' + both('No tour or full', 'Тур не їде або місць немає') + '</span></div>';
    box.innerHTML = html;
    box.querySelectorAll('[data-date]').forEach(function (b) {
      b.addEventListener('click', function () { st.date = b.dataset.date; renderAll(); });
    });
    var p = $('calPrev'), nx = $('calNext');
    if (p) p.addEventListener('click', function () { st.month = months[mi - 1]; renderCalendar(); });
    if (nx) nx.addEventListener('click', function () { st.month = months[mi + 1]; renderCalendar(); });
  }

  // ── Step 4: guests ──
  function maxGuests() { return st.date ? left(st.date) : data.vanSeats; }
  function renderGuests() {
    var max = Math.max(1, maxGuests());
    if (st.guests > max) st.guests = max;
    $('guests').textContent = st.guests;
    $('gMinus').disabled = st.guests <= 1;
    $('gPlus').disabled = st.guests >= max;
    if (st.children > st.guests) st.children = st.guests;
    $('children').textContent = st.children;
    $('cMinus').disabled = st.children <= 0;
    $('cPlus').disabled = st.children >= st.guests;
    $('gHint').innerHTML = st.date
      ? both(left(st.date) + ' seats left on this date. For more than 13 guests, write to us.', 'На цю дату лишилось місць: ' + left(st.date) + '. Якщо вас більше 13, напишіть нам.')
      : both('Up to 13 guests per van.', 'До 13 гостей в одному вані.');
  }

  // ── Summary + pay ──
  function renderSummary() {
    var t = tour(), price = t && st.city ? t.prices[st.city] : 0;
    var pct = (data && data.childDiscountPercent) || 0;
    var kidPrice = Math.round(price * (100 - pct)) / 100;
    var adults = st.guests - st.children;
    var total = Math.round((adults * price + st.children * kidPrice) * 100) / 100;
    var money = function (v) { return '$' + (v % 1 ? v.toFixed(2) : v); };
    var pt = point();
    var row = function (en, ua, v) { return '<dt>' + both(en, ua) + '</dt><dd>' + v + '</dd>'; };
    var dash = '<span style="color:var(--mute)">—</span>';
    $('sumList').innerHTML =
      row('Tour', 'Тур', t ? esc(t.name) : dash) +
      row('Pickup', 'Забір', pt ? esc(pt.name) + ' · ' + timeText(pt) : (st.city ? esc(st.city) : dash)) +
      row('Date', 'Дата', st.date ? niceDate(st.date) : dash) +
      row('Guests', 'Гості', price ? adults + ' × ' + money(price) : adults) +
      (st.children ? row('Children', 'Діти', st.children + ' × ' + money(kidPrice)) : '');
    var ready = t && price && st.date && (point() || !points().length);
    $('sumTotal').textContent = price ? money(total) + ' CAD' : '—';
    $('sumNote').innerHTML = t ? (t.parkPass ? both('National park pass included. Meals not included.', 'Вхід у національний парк включено. Харчування не входить.')
      : both('National park pass and meals are not included.', 'Вхід у національний парк і харчування не входять.')) : '';
    var btn = $('payBtn');
    btn.disabled = !ready || !data.payments || !$('agree').checked;
    btn.innerHTML = ready ? both('Pay ' + money(total) + ' CAD by card', 'Оплатити ' + money(total) + ' CAD карткою')
      : both('Choose a date to continue', 'Виберіть дату, щоб продовжити');
  }

  function renderAll() {
    renderTours(); renderCities(); renderCalendar(); renderGuests(); renderSummary();
    try {
      var q = new URLSearchParams();
      if (st.tour) q.set('tour', st.tour); if (st.city) q.set('city', st.city);
      if (st.point) q.set('point', st.point);
      if (st.date) q.set('date', st.date); q.set('guests', st.guests);
      if (st.children) q.set('children', st.children);
      history.replaceState(null, '', location.pathname + '?' + q.toString());
    } catch (e) {}
  }

  function pay() {
    var err = $('payErr'), btn = $('payBtn');
    err.textContent = '';
    if (btn.disabled) return;
    if (preview) {
      err.innerHTML = both('Preview: here the customer goes to the secure Stripe card page, then to the thank-you page.',
        'Макет: тут клієнт переходить на захищену сторінку оплати Stripe, а потім на сторінку подяки.') +
        ' <a href="booking-success.html?demo=1&tour=' + st.tour + '&date=' + st.date + '&city=' + encodeURIComponent(st.city) + '&guests=' + st.guests + '" style="color:var(--gold-lt)">' +
        both('See the thank-you page →', 'Подивитись сторінку подяки →') + '</a>';
      return;
    }
    btn.disabled = true;
    var keep = btn.innerHTML;
    btn.innerHTML = both('Opening secure payment…', 'Відкриваємо оплату…');
    fetch('/api/booking/checkout', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tour: st.tour, city: st.city, point: st.point, date: st.date, guests: st.guests, children: st.children, agree: $('agree').checked, photos: $('photos').checked, lang: ua() ? 'ua' : 'en' })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.ok && res.j.url) { location.href = res.j.url; return; }
        btn.disabled = false; btn.innerHTML = keep;
        if (res.j.error === 'sold_out') {
          data.left[st.tour][st.date] = res.j.left || 0;
          err.innerHTML = both('Sorry, someone just booked these seats. Seats left: ' + (res.j.left || 0) + '.', 'Вибачте, ці місця щойно забронювали. Лишилось: ' + (res.j.left || 0) + '.');
          if (!res.j.left) st.date = null;
          renderAll();
        } else {
          err.innerHTML = both('Payment could not start. Please try again or write to us on <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a>.',
            'Не вдалося відкрити оплату. Спробуйте ще раз або напишіть нам у <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a>.');
        }
      })
      .catch(function () {
        btn.disabled = false; btn.innerHTML = keep;
        err.innerHTML = both('No connection. Please try again.', 'Немає зʼєднання. Спробуйте ще раз.');
      });
  }

  function start(json) {
    data = json;
    var q = new URLSearchParams(location.search);
    var t = q.get('tour');
    st.guests = Math.min(13, Math.max(1, parseInt(q.get('guests'), 10) || 2));
    if (q.get('city')) st.city = q.get('city');
    if (q.get('point')) st.point = q.get('point');
    st.children = Math.max(0, parseInt(q.get('children'), 10) || 0);
    selectTour(data.tours[t] ? t : Object.keys(data.tours)[0]);
    var dq = q.get('date');
    if (dq && tour().dates.indexOf(dq) >= 0 && left(dq) > 0) { st.date = dq; st.month = null; renderAll(); }
    if (q.get('canceled')) message(both('Payment was cancelled, nothing was charged. Your choices are saved below.', 'Оплату скасовано, кошти не списано. Ваш вибір збережено нижче.'));
    else if (!data.payments && !preview) message(both('Online payment opens soon. You can see dates now and book on <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a>.',
      'Онлайн-оплата скоро запрацює. Дати вже можна подивитися, а забронювати через <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a>.'));
  }

  function boot() {
    var l = 'en'; try { l = localStorage.getItem('mat_lang') || 'en'; } catch (e) {}
    setLang(l);
    $('gMinus').addEventListener('click', function () { st.guests = Math.max(1, st.guests - 1); renderGuests(); renderSummary(); });
    $('gPlus').addEventListener('click', function () { st.guests = Math.min(maxGuests(), st.guests + 1); renderGuests(); renderSummary(); });
    $('cMinus').addEventListener('click', function () { st.children = Math.max(0, st.children - 1); renderGuests(); renderSummary(); });
    $('cPlus').addEventListener('click', function () { st.children = Math.min(st.guests, st.children + 1); renderGuests(); renderSummary(); });
    $('payBtn').addEventListener('click', pay);
    $('agree').addEventListener('change', function () { if (data) renderSummary(); });
    fetch('/api/booking/availability', { headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(start)
      .catch(function () {
        if (window.MAT_BOOKING_PREVIEW) { preview = true; start(window.MAT_BOOKING_PREVIEW); return; }
        message(both('The booking calendar is not available right now. Please book on <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a>, Telegram or by phone: +1 (825) 989-1322.',
          'Календар бронювання зараз недоступний. Будь ласка, забронюйте через <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a>, Telegram або телефоном: +1 (825) 989-1322.'));
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
