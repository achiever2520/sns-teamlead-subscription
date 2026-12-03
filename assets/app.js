(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var supportsIO = 'IntersectionObserver' in window;

  /* ---------- scroll progress ---------- */
  var bar = document.querySelector('.progress');
  function paintProgress() {
    if (!bar) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
    bar.style.width = (p * 100).toFixed(2) + '%';
  }
  var atBottom = false;
  function revealRest() {
    if (atBottom) return;
    atBottom = true;
    document.querySelectorAll('.rv:not(.in)').forEach(function (el, i) {
      el.style.setProperty('--d', Math.min(i, 5) * 0.04 + 's');
      el.classList.add('in');
    });
  }

  function onScroll() {
    paintProgress();
    var doc = document.documentElement;
    if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) revealRest();
  }

  paintProgress();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ---------- reveal on scroll ---------- */
  function stagger(el) {
    var parent = el.parentElement;
    if (!parent) return;
    var sibs = Array.prototype.filter.call(parent.children, function (c) {
      return c.classList && c.classList.contains('rv');
    });
    var i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--d', (Math.min(i, 6) * 0.075).toFixed(3) + 's');
  }

  if (!reduced && supportsIO) {
    document.documentElement.classList.add('anim');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    document.querySelectorAll('.rv').forEach(function (el) {
      stagger(el);
      io.observe(el);
    });

    // hero copy enters as a sequence, not a block
    document.querySelectorAll('[data-hero]').forEach(function (el, i) {
      el.style.setProperty('--d', (0.06 + i * 0.09).toFixed(3) + 's');
      window.requestAnimationFrame(function () { el.classList.add('in'); });
    });

    // anything still hidden in the first screen (slow fonts, etc.) shows up
    window.setTimeout(function () {
      document.querySelectorAll('.rv:not(.in)').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight) el.classList.add('in');
      });
      if (window.location.hash) revealRest();
    }, 700);
  }

  /* ---------- count-up ---------- */
  function formatNum(v, dec) {
    var s = v.toFixed(dec);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function runCount(el) {
    if (el.getAttribute('data-counted') === '1') return;
    var target = parseFloat(el.getAttribute('data-count'));
    if (isNaN(target)) return;
    var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    var dur = parseInt(el.getAttribute('data-duration') || '1700', 10);
    var t0 = null;

    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 4);
      el.textContent = prefix + formatNum(target * eased, dec) + suffix;
      if (p < 1) window.requestAnimationFrame(frame);
      else { el.textContent = prefix + formatNum(target, dec) + suffix; el.setAttribute('data-counted', '1'); }
    }
    window.requestAnimationFrame(frame);
  }

  var counters = document.querySelectorAll('[data-count]');
  if (!reduced && supportsIO) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { runCount(e.target); cio.unobserve(e.target); }
      });
    }, { threshold: 0.55, rootMargin: '0px 0px -8% 0px' });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ---------- tabs ---------- */
  document.querySelectorAll('[data-tabs]').forEach(function (box) {
    var tabs = Array.prototype.slice.call(box.querySelectorAll('.tab'));
    var panels = Array.prototype.slice.call(box.querySelectorAll('.tpanel'));
    if (!tabs.length || !panels.length) return;

    function select(i) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.classList.toggle('on', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
      });
      panels.forEach(function (p, j) { p.classList.toggle('on', i === j); });
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i); });
      t.addEventListener('keydown', function (ev) {
        var k = ev.key;
        if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'Home' && k !== 'End') return;
        ev.preventDefault();
        var n = i;
        if (k === 'ArrowRight') n = (i + 1) % tabs.length;
        if (k === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
        if (k === 'Home') n = 0;
        if (k === 'End') n = tabs.length - 1;
        tabs[n].focus();
        select(n);
      });
    });
    select(0);
  });

  /* ---------- track preselect ---------- */
  document.querySelectorAll('[data-track]').forEach(function (a) {
    a.addEventListener('click', function () {
      var sel = document.getElementById('track');
      if (!sel) return;
      var want = a.getAttribute('data-track');
      Array.prototype.forEach.call(sel.options, function (o) {
        if (o.text === want || o.text.indexOf(want.split(' (')[0]) === 0) sel.value = o.value || o.text;
      });
    });
  });

  /* ---------- forms (Formspree) ---------- */
  function fieldsToText(data) {
    var lines = [];
    data.forEach(function (v, k) {
      if (k.charAt(0) === '_' || k === '개인정보 동의') return;
      lines.push(k + ': ' + (v || '-'));
    });
    return lines.join('\n');
  }

  document.querySelectorAll('form[data-formspree]').forEach(function (form) {
    var endpoint = form.getAttribute('data-formspree');
    var btn = form.querySelector('button[type=submit]');
    var err = form.querySelector('.err');
    var out = form.querySelector('.out');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (err) err.textContent = '';

      var required = form.querySelectorAll('[required]');
      for (var i = 0; i < required.length; i++) {
        var el = required[i];
        if (el.type === 'checkbox' ? !el.checked : !String(el.value).trim()) {
          if (err) err.textContent = el.type === 'checkbox'
            ? '개인정보 수집·이용에 동의해 주세요.'
            : (el.labels && el.labels[0] ? el.labels[0].textContent.replace('*', '').trim() : '필수 항목') + '을(를) 적어주세요.';
          el.focus({ preventScroll: false });
          return;
        }
      }

      var fd = new FormData(form);
      var payload = {};
      fd.forEach(function (v, k) { payload[k] = v; });

      var original = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }

      fetch(endpoint, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (!res.ok) throw new Error('send failed');
        form.querySelectorAll('.fld').forEach(function (f) { f.style.display = 'none'; });
        form.querySelectorAll('.consent').forEach(function (f) { f.style.display = 'none'; });
        if (out) {
          out.classList.add('show');
          var pre = out.querySelector('[data-preview]');
          if (pre) { pre.hidden = false; pre.textContent = fieldsToText(fd); }
        }
        if (err) err.textContent = '';
      }).catch(function () {
        if (btn) { btn.disabled = false; btn.textContent = original; }
        if (err) err.textContent = '전송이 되지 않았습니다. 잠시 후 다시 시도하시거나, 카카오톡으로 보내주세요.';
        if (out) {
          out.classList.add('show');
          var pre = out.querySelector('[data-preview]');
          if (pre) { pre.hidden = false; pre.textContent = fieldsToText(fd); }
        }
      });
    });
  });

  /* ---------- copy fallback ---------- */
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var box = b.closest('.out');
      var pre = box ? box.querySelector('[data-preview]') : null;
      if (!pre) return;
      navigator.clipboard.writeText(pre.textContent).then(function () {
        var t = b.textContent; b.textContent = '복사됐습니다';
        window.setTimeout(function () { b.textContent = t; }, 2000);
      }).catch(function () {
        b.textContent = '길게 눌러 복사해 주세요';
      });
    });
  });
})();
