/* Shared code for the home page design options (Marian Adventure Tours).
   Language switch, booking widget with price, FAQ, reviews, partners, gallery, lightbox.
   Booking sends the request to WhatsApp / Telegram / email, the same way as the live site,
   and calls trackBookingConversion() so Google Ads tracking keeps working. */
(function () {
  var PHONE = '18259891322';
  var EMAIL = 'marianadventuretours@gmail.com';

  // Prices per pickup city, CAD per person (same as the tour pages)
  var TOURS = [
    { id: 'banff', name: 'Moraine Lake & Lake Louise Day Tour', img: 'img/hero.jpg', page: 'banff-brilliance.html',
      dur: { en: 'Full day · 06:00 pickup in Calgary', ua: 'Цілий день · забір у Калгарі о 06:00' },
      from_: { en: 'Calgary · Canmore · Banff', ua: 'Калгарі · Канмор · Банф' },
      badges: [{ en: 'Book online', ua: 'Онлайн-бронювання' }, { en: 'Park pass included', ua: 'Вхід у парк включено' }],
      stops: { en: ['Moraine Lake, 2 hours free time', 'Lake Louise', 'Banff Town', 'Lake Minnewanka'], ua: ['Озеро Морейн, 2 години вільного часу', 'Лейк Луїз', 'Містечко Банф', 'Озеро Мінневанка'] },
      prices: { 'Banff': 129, 'Canmore': 149, 'Calgary': 159 },
      days: { en: 'Daily, Jun 1 – Oct 11', ua: 'Щодня, 1 червня – 11 жовтня' },
      pass: true,
      tag: { en: 'Moraine Lake · Lake Louise · Banff Town · Lake Minnewanka', ua: 'Морейн · Лейк Луїз · Банф · Мінневанка' },
      line: { en: 'The classic Rockies day: turquoise lakes and the town of Banff.', ua: 'Класичний день у горах: бірюзові озера і містечко Банф.' } },
    { id: 'jasper', name: 'Jasper Wilderness', img: 'img/pyramid.jpg', page: 'jasper-wilderness.html',
      dur: { en: 'Full day, private', ua: 'Цілий день, приватно' },
      from_: { en: 'Calgary', ua: 'Калгарі' },
      badges: [{ en: 'Private only', ua: 'Тільки приватно' }],
      stops: { en: ['Maligne Lake', 'Medicine Lake', 'Athabasca Falls', 'Pyramid Lake'], ua: ['Озеро Малайн', 'Озеро Медісін', 'Водоспад Атабаска', 'Озеро Пірамід'] },
      prices: null, private: true, cities: ['Calgary'],
      days: { en: 'Private tour, any day', ua: 'Приватний тур, будь-який день' },
      pass: false,
      tag: { en: 'Maligne Lake · Medicine Lake · Athabasca Falls · Pyramid Lake', ua: 'Малайн · Медісін · водоспад Атабаска · Пірамід' },
      line: { en: "Wild mountains, waterfalls and wildlife in Alberta's largest park.", ua: 'Дикі гори, водоспади й тварини в найбільшому парку Альберти.' } },
    { id: 'waterton', name: 'Waterton Lakes Day Tour', img: 'img/waterton-prince-of-wales.jpg', page: 'southern-treasures.html',
      dur: { en: 'Full day', ua: 'Цілий день' },
      from_: { en: 'Calgary', ua: 'Калгарі' },
      badges: [{ en: 'Weekends', ua: 'Вихідні' }],
      stops: { en: ['Prince of Wales Hotel', 'Red Rock Canyon', 'Cameron Falls', 'Waterton Village'], ua: ['Готель Принц Уельський', 'Каньйон Ред Рок', 'Водоспад Камерон', 'Селище Вотертон'] },
      prices: { 'Calgary': 159 },
      days: { en: 'Saturdays & Sundays', ua: 'Субота й неділя' },
      pass: false,
      tag: { en: 'Prince of Wales Hotel · Red Rock Canyon · Cameron Falls', ua: 'Готель Принц Уельський · Ред Рок Каньйон · Камерон' },
      line: { en: 'Waterton Lakes, the quiet gem of southern Alberta.', ua: 'Вотертон, тиха перлина півдня Альберти.' } },
    { id: 'private', name: 'Private Family Tour', img: 'img/peyto.jpg', page: 'private-tours.html',
      dur: { en: 'Your dates, your pace', ua: 'Ваші дати, ваш темп' },
      from_: { en: 'Calgary · Canmore · Banff', ua: 'Калгарі · Канмор · Банф' },
      badges: [{ en: 'Whole van, up to 14', ua: 'Весь ван, до 14 гостей' }],
      stops: { en: ['Moraine Lake · Lake Louise', 'Peyto · Emerald Lake', 'Jasper or Waterton', 'Any route you like'], ua: ['Морейн · Лейк Луїз', 'Пейто · Емералд', 'Джаспер чи Вотертон', 'Будь-який ваш маршрут'] },
      prices: null, from: 999,
      days: { en: 'Any day', ua: 'Будь-який день' },
      tag: { en: 'Moraine · Lake Louise · Peyto · Emerald Lake · Jasper · Waterton', ua: 'Морейн · Лейк Луїз · Пейто · Емералд · Джаспер · Вотертон' },
      line: { en: 'The whole van for your family or group. Your dates, your route.', ua: 'Весь ван для вашої родини чи групи. Ваші дати, ваш маршрут.' } }
  ];
  window.MAT_TOURS = TOURS;

  function both(en, ua) { return '<span class="en">' + en + '</span><span class="ua">' + ua + '</span>'; }
  window.both = both;
  function minPrice(t) { if (!t.prices) return t.from; var m = 1e9; for (var c in t.prices) m = Math.min(m, t.prices[c]); return m; }
  window.minPrice = minPrice;

  // ── Language ──
  window.setLang = function (l) {
    document.body.classList.toggle('ua-mode', l === 'ua');
    document.documentElement.lang = l === 'ua' ? 'uk' : 'en';
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.classList.toggle('active', b.dataset.lang === l); });
    try { localStorage.setItem('mat_lang', l); } catch (e) {}
    document.querySelectorAll('.bk').forEach(function (w) { if (w._update) w._update(); });
  };

  // ── Google Ads conversion (same id as the live site) ──
  window.trackBookingConversion = function () {
    if (typeof gtag === 'function') {
      gtag('event', 'conversion', { 'send_to': 'AW-18276715495/6ibpCMTNvMYcEOeXgotE', 'value': 1.0, 'currency': 'CAD' });
    }
  };

  // ── Booking widget ──
  // <div class="bk" data-compact></div>  → rendered here
  function renderBooking(el) {
    var compact = el.hasAttribute('data-compact');
    var tourOpts = TOURS.map(function (t) { return '<option value="' + t.id + '">' + t.name + '</option>'; }).join('');
    el.innerHTML =
      '<div class="bk-grid">' +
      '<label class="bk-f bk-wide"><span class="bk-l">' + both('Tour', 'Тур') + '</span><select data-f="tour">' + tourOpts + '</select></label>' +
      '<label class="bk-f"><span class="bk-l">' + both('Pickup city', 'Місто забору') + '</span><select data-f="city"></select></label>' +
      '<label class="bk-f"><span class="bk-l">' + both('Guests', 'Гостей') + '</span><select data-f="guests">' +
        [1,2,3,4,5,6,7,8,9,10,11,12,13,14].map(function (n) { return '<option>' + n + '</option>'; }).join('') + '</select></label>' +
      '<label class="bk-f"><span class="bk-l">' + both('Date', 'Дата') + '</span><input type="date" data-f="date"></label>' +
      '<label class="bk-f"><span class="bk-l">' + both('Your name', "Ваше ім'я") + '</span><input type="text" data-f="name" autocomplete="name" placeholder="Maria"></label>' +
      (compact ? '' : '<label class="bk-f bk-wide"><span class="bk-l">' + both('Email (optional)', 'Email (необовʼязково)') + '</span><input type="email" data-f="email" autocomplete="email" placeholder="you@email.com"></label>') +
      '</div>' +
      '<div class="bk-sum" data-out="sum"></div>' +
      '<div class="bk-err" data-out="err" role="alert"></div>' +
      '<div class="bk-btns">' +
        '<a class="bk-send bk-wa" data-ch="wa" href="https://wa.me/' + PHONE + '" target="_blank" rel="noopener">WhatsApp</a>' +
        '<a class="bk-send bk-tg" data-ch="tg" href="https://t.me/+' + PHONE + '" target="_blank" rel="noopener">Telegram</a>' +
        '<a class="bk-send bk-em" data-ch="em" href="mailto:' + EMAIL + '">Email</a>' +
      '</div>' +
      '<a class="bk-pay" data-out="pay" href="book.html">' + both('Book & pay online by card →', 'Забронювати й оплатити карткою онлайн →') + '</a>';
    var f = function (k) { return el.querySelector('[data-f="' + k + '"]'); };
    var ids = el.dataset.id || ('bk' + Math.random().toString(36).slice(2, 6));
    el.querySelectorAll('[data-f]').forEach(function (i) { i.id = ids + '-' + i.dataset.f; });
    var today = new Date(); var iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    f('date').min = iso;

    function tour() { var id = f('tour').value; return TOURS.filter(function (t) { return t.id === id; })[0]; }
    function fillCities() {
      var t = tour(), cur = f('city').value;
      var cities = t.prices ? Object.keys(t.prices) : (t.cities || ['Calgary', 'Canmore', 'Banff', 'Other / Інше']);
      if (cities.indexOf(cur) < 0) cur = cities.indexOf('Calgary') >= 0 ? 'Calgary' : cities[0];
      f('city').innerHTML = cities.map(function (c) { return '<option' + (c === cur ? ' selected' : '') + '>' + c + '</option>'; }).join('');
    }
    function update() {
      var t = tour(), c = f('city').value, g = +f('guests').value, ua = document.body.classList.contains('ua-mode');
      var s;
      if (t.prices) {
        var p = t.prices[c];
        s = '<b>$' + (p * g) + ' CAD</b> ' + (ua ? 'разом' : 'total') + ' <span class="bk-dim">· $' + p + ' × ' + g + '</span>' +
          '<span class="bk-note">' + (ua ? t.days.ua : t.days.en) + ' · ' +
          (t.pass ? (ua ? 'вхід у парк включено' : 'park pass included') : (ua ? 'вхід у парк окремо' : 'park pass not included')) + '</span>';
      } else if (t.private) {
        s = '<b>' + (ua ? 'Приватний тур' : 'Private tour') + '</b> <span class="bk-dim">' + (ua ? 'ціна за запитом, весь ван для вашої групи' : 'price on request, the whole van for your group') + '</span>' +
          '<span class="bk-note">' + (ua ? 'Будь-який день, з Калгарі' : 'Any day, from Calgary') + '</span>';
      } else {
        s = '<b>' + (ua ? 'від' : 'from') + ' $' + t.from + ' CAD</b> <span class="bk-dim">' + (ua ? 'за весь ван, до 14 гостей' : 'for the whole van, up to 14 guests') + '</span>' +
          '<span class="bk-note">' + (ua ? 'Будь-який день, ваш маршрут' : 'Any day, your own route') + '</span>';
      }
      el.querySelector('[data-out="sum"]').innerHTML = s;
      // online booking page link, prefilled with this choice (group tours only)
      var pay = el.querySelector('[data-out="pay"]');
      pay.hidden = t.id !== 'banff'; // online booking is open for Moraine Lake & Lake Louise Day Tour only
      var q = 'tour=' + t.id + '&city=' + encodeURIComponent(c) + '&guests=' + g + (f('date').value ? '&date=' + f('date').value : '');
      pay.href = 'book.html?' + q;
    }
    el._update = update;
    f('tour').addEventListener('change', function () { fillCities(); update(); });
    f('city').addEventListener('change', update);
    f('guests').addEventListener('change', update);
    f('date').addEventListener('change', update);
    fillCities(); update();

    el.querySelectorAll('.bk-send').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var ua = document.body.classList.contains('ua-mode');
        var err = el.querySelector('[data-out="err"]');
        var name = f('name').value.trim(), date = f('date').value;
        if (!name || !date) {
          e.preventDefault();
          err.textContent = ua ? "Будь ласка, вкажіть ім'я та дату." : 'Please add your name and date.';
          (name ? f('date') : f('name')).focus();
          return;
        }
        err.textContent = '';
        var t = tour(), c = f('city').value, g = f('guests').value, em = f('email') ? f('email').value.trim() : '';
        var price = t.prices ? ('$' + t.prices[c] * g + ' CAD') : (t.private ? 'private tour, price on request' : 'from $' + t.from + ' CAD');
        var msg = "Hello! I'd like to book a tour:\nName: " + name + '\nTour: ' + t.name + '\nPickup: ' + c +
          '\nDate: ' + date + '\nGuests: ' + g + (em ? '\nEmail: ' + em : '') + '\nPrice shown: ' + price;
        var enc = encodeURIComponent(msg);
        if (a.dataset.ch === 'wa') a.href = 'https://wa.me/' + PHONE + '?text=' + enc;
        else if (a.dataset.ch === 'tg') a.href = 'https://t.me/+' + PHONE + '?text=' + enc;
        else a.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Tour Booking — ' + t.name) + '&body=' + enc;
        trackBookingConversion();
      });
    });
  }
  // let tour cards preselect a tour in the booking widget
  window.pickTour = function (id) {
    document.querySelectorAll('.bk [data-f="tour"]').forEach(function (s) { s.value = id; s.dispatchEvent(new Event('change')); });
  };

  // ── Content blocks ──
  var FAQ = [
    ['Where do you pick up guests?', 'Звідки ви забираєте гостей?', 'We pick up in Calgary, Canmore and Banff, including hotel pickup. Moraine Lake & Lake Louise Day Tour leaves from all three. Waterton Lakes Day Tour and the private Jasper tour leave from Calgary.', 'Ми забираємо в Калгарі, Канморі й Банфі, зокрема з готелю. Moraine Lake & Lake Louise Day Tour їде з усіх трьох міст. Waterton Lakes Day Tour і приватний тур у Джаспер їдуть з Калгарі.'],
    ['How much does a tour cost?', 'Скільки коштує тур?', 'Moraine Lake & Lake Louise Day Tour: from $129 CAD per person (Banff) to $159 (Calgary). Waterton Lakes Day Tour: $159 per person from Calgary. Jasper Wilderness is a private tour, price on request. Private tours start at $999 for the whole van.', 'Moraine Lake & Lake Louise Day Tour: від $129 CAD з особи (з Банфа) до $159 (з Калгарі). Waterton Lakes Day Tour: $159 з особи з Калгарі. Jasper Wilderness — приватний тур, ціна за запитом. Приватні тури від $999 за весь ван.'],
    ['On which days do group tours run?', 'У які дні їдуть групові тури?', 'Moraine Lake & Lake Louise Day Tour runs every day from June 1 to October 11, 2027, and you can book it online. Waterton Lakes Day Tour runs on Saturdays and Sundays. Jasper Wilderness runs only as a private tour, on any day. Private tours can be booked for any day.', 'Moraine Lake & Lake Louise Day Tour їде щодня з 1 червня до 11 жовтня 2027 року, його можна забронювати онлайн. Waterton Lakes Day Tour їде в суботу й неділю. Jasper Wilderness — тільки приватний тур, у будь-який день. Приватний тур можна замовити на будь-який день.'],
    ['What is included?', 'Що входить у вартість?', 'Transport in a Mercedes-Benz Sprinter, a local guide, water, Starlink WiFi and hotel pickup. The national park pass is included on Moraine Lake & Lake Louise Day Tour. Meals and personal expenses are not included.', 'Поїздка в Mercedes-Benz Sprinter, місцевий гід, вода, Starlink WiFi і забір з готелю. На турі Moraine Lake & Lake Louise Day Tour квиток у національний парк включено. Харчування та особисті витрати не входять.'],
    ['How big are the groups?', 'Наскільки великі групи?', 'Small groups only, up to 14 guests per van.', 'Лише малі групи, до 14 гостей в одному вані.'],
    ['Can I visit Moraine Lake?', 'Чи можна поїхати на озеро Морейн?', 'Moraine Lake Road is closed for the season and reopens on June 1, 2027. We are a licensed operator with road access, so Moraine Lake returns to our tours once the road opens.', 'Дорога до озера Морейн закрита на сезон і відкриється 1 червня 2027 року. Ми ліцензований оператор із доступом до цієї дороги, тож Морейн повернеться в наші тури, щойно дорогу відкриють.'],
    ['What languages does the guide speak?', 'Якими мовами говорить гід?', 'English, Ukrainian and Polish.', 'Англійською, українською та польською.'],
    ['What is your cancellation policy?', 'Які умови скасування?', 'You can cancel for free up to 72 hours (3 days) before the tour and get a full refund. Cancellations later than 72 hours before the tour and no-shows are not refunded. If we cancel because of weather or a road closure, you get a full refund or a new date. Full details are in our <a href="terms.html">booking terms</a>.', 'Скасувати можна безкоштовно не пізніше ніж за 72 години (3 дні) до туру, і ви отримаєте всі гроші назад. Якщо ви скасовуєте пізніше ніж за 72 години до туру або не приходите, гроші не повертаються. Якщо тур скасовуємо ми через погоду чи закриту дорогу, ви отримуєте повне повернення коштів або нову дату. Усі деталі в <a href="terms.html">умовах бронювання</a>.'],
    ['Do children pay less?', 'Чи є знижка для дітей?', 'Yes, children under 14 get 10% off on group tours. Children under 12 need their own car seat or booster, because we do not provide them.', 'Так, діти до 14 років мають знижку 10% на групових турах. Дітям до 12 років потрібне власне автокрісло чи бустер, бо ми їх не надаємо.'],
    ['How do I book?', 'Як забронювати?', 'Fill in the booking form, or message us on WhatsApp or Telegram at +1 825 989 1322, or email marianadventuretours@gmail.com.', 'Заповніть форму бронювання або напишіть нам у WhatsApp чи Telegram на +1 825 989 1322, або на marianadventuretours@gmail.com.']
  ];
  // Real reviews from the Google Business Profile (verbatim excerpts, Jan 2027)
  var REVIEWS = [
    ['"We had an amazing time on the lakes tour! The nature was absolutely incredible, and the whole trip was very well organized. I really appreciated the comfortable vehicle, as well as the complimentary snacks and water."', 'Inna M.', 'Moraine Lake & Lake Louise', 'Морейн і Лейк Луїз'],
    ['"It was a wonderful weekend with my kids. We visited very beautiful locations in Banff National Park, even saw bears🐻 Thank you Marian Adventure Tours for our great experience!"', 'Kateryna S.', 'Banff National Park, with kids', 'Банф, з дітьми'],
    ['"I took a Jasper tour with Marian Adventure Tours, and everything went very well! We visited Maligne Lake, Pyramid Lake, Athabasca Glacier, and Sunwapta Falls. The whole trip was well organized, comfortable, and enjoyable."', 'Anna V.', 'Jasper tour', 'Тур у Джаспер']
  ];
  var PARTNERS = [
    ['partners/ramada-plaza-calgary.png', 'Ramada Plaza by Wyndham Calgary Downtown', 'https://www.wyndhamhotels.com/en-ca/ramada/calgary-alberta/ramada-plaza-calgary-downtown/overview'],
    ['partners/getyourguide.png', 'GetYourGuide', 'https://www.getyourguide.com/'],
    ['partners/four-points-calgary-airport.png', 'Four Points by Sheraton Calgary Airport', 'https://www.marriott.com/en-us/hotels/yyccf-four-points-calgary-airport/overview/'],
    ['partners/element-calgary-airport.png', 'Element Calgary Airport', 'https://www.marriott.com/en-us/hotels/yycel-element-calgary-airport/overview/'],
    ['partners/lake-louise.png', 'Lake Louise Ski Resort & Summer Gondola', 'https://www.skilouise.com/']
  ];
  var GALLERY = [
    ['img/moraine1.jpg', 'Moraine Lake'], ['img/p0945.jpg', 'Lake Louise'], ['img/van2.jpg', 'Mercedes Sprinter by the lake'],
    ['img/lakelouise3.jpg', 'Lake Louise at sunrise'], ['img/jasper-maligne-canyon.jpg', 'Maligne Canyon'], ['img/p0909.jpg', 'Icefields Parkway'],
    ['img/waterton-lake.jpg', 'Upper Waterton Lake'], ['img/p0707.jpg', 'Guests on tour'], ['img/lakelouise1.jpg', 'Lake Louise shore'],
    ['img/moraine3.jpg', 'Moraine Lake through the trees']
  ];

  function render(sel, html) { document.querySelectorAll(sel).forEach(function (el) { el.innerHTML = html; }); }
  function buildBlocks() {
    render('[data-block="faq"]', FAQ.map(function (q) {
      return '<details class="faq-item"><summary>' + both(q[0], q[1]) + '</summary><div class="faq-a">' + both(q[2], q[3]) + '</div></details>';
    }).join(''));
    render('[data-block="reviews"]', REVIEWS.map(function (r) {
      return '<figure class="rev"><div class="rev-top"><span class="rev-stars" aria-label="5 stars">★★★★★</span><span class="rev-src">Google</span></div><blockquote>' + r[0] +
        '</blockquote><figcaption><b>' + r[1] + '</b> ' + both(r[2], r[3]) + '</figcaption></figure>';
    }).join(''));
    render('[data-block="partners"]', PARTNERS.map(function (p) {
      return '<a class="ptn" href="' + p[2] + '" target="_blank" rel="noopener"><img src="' + p[0] + '" alt="' + p[1] + '" loading="lazy"></a>';
    }).join(''));
    render('[data-block="gallery"]', GALLERY.map(function (g) {
      return '<img src="' + g[0] + '" alt="' + g[1] + '" loading="lazy" class="zoom">';
    }).join(''));
    render('[data-block="faq-count"]', String(FAQ.length));
  }

  // Guest photos: guests/1.jpg … guests/40.jpg (section stays hidden until a photo exists)
  function loadTravelers() {
    var grid = document.getElementById('travelersGrid'), sec = document.getElementById('travelers');
    if (!grid || !sec) return;
    // Lazy images inside a hidden section never load, so check the first photo separately
    var probe = new Image();
    probe.onload = function () { sec.hidden = false; };
    probe.onerror = function () { var p2 = new Image(); p2.onload = probe.onload; p2.src = 'guests/1.JPG'; };
    probe.src = 'guests/1.jpg';
    for (var i = 1; i <= 20; i++) (function (n) {
      var img = document.createElement('img');
      img.loading = 'lazy'; img.alt = 'Marian Adventure Tours guests'; img.className = 'zoom';
      img.onload = function () { sec.hidden = false; };
      img.onerror = function () { if (!img.dataset.up) { img.dataset.up = '1'; img.src = 'guests/' + n + '.JPG'; } else img.remove(); };
      img.src = 'guests/' + n + '.jpg';
      grid.appendChild(img);
    })(i);
  }

  // ── Lightbox ──
  function lightbox() {
    var lb = document.createElement('div');
    lb.className = 'lb'; lb.hidden = true;
    lb.innerHTML = '<button class="lb-x" aria-label="Close">✕</button><img alt="">';
    document.body.appendChild(lb);
    var im = lb.querySelector('img');
    function close() { lb.hidden = true; document.body.style.overflow = ''; }
    lb.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t.tagName === 'IMG' && t.classList.contains('zoom')) { im.src = t.src; im.alt = t.alt; lb.hidden = false; document.body.style.overflow = 'hidden'; }
    });
  }

  // ── Mobile menu + nav state ──
  window.toggleMenu = function (force) {
    var open = typeof force === 'boolean' ? force : !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
  };

  function boot() {
    buildBlocks();
    document.querySelectorAll('.bk').forEach(renderBooking);
    loadTravelers();
    lightbox();
    var nav = document.querySelector('.nav');
    var onScroll = function () { if (nav) nav.classList.toggle('scrolled', window.scrollY > 40); document.body.classList.toggle('past-hero', window.scrollY > 500); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    document.querySelectorAll('.menu a').forEach(function (a) { a.addEventListener('click', function () { toggleMenu(false); }); });
    var l = 'en'; try { l = localStorage.getItem('mat_lang') || 'en'; } catch (e) {}
    setLang(l);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
